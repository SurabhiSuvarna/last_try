"""
orchestrator/holehe_source.py — Holehe email enumeration datasource adapter.

Runs the Holehe CLI for an email and converts positive site hits into
IdentityClaim objects for the orchestrator.
"""

from __future__ import annotations

import asyncio
import csv
import logging
import os
import re
import sys
import tempfile
from pathlib import Path

from maigret.agent.report import IdentityClaim

logger = logging.getLogger(__name__)

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_USED_SITE_RE = re.compile(r"^\[\+\]\s+(.+)$")
_ANSI_ESCAPE_RE = re.compile(r"\x1B\[[0-?]*[ -/]*[@-~]")
_DOMAIN_RE = re.compile(r"^[a-z0-9.-]+\.[a-z]{2,}$")
_HOLEHE_NO_UPDATE_RUNNER = (
    "import sys\n"
    "import trio\n"
    "import holehe.core as core\n"
    "core.check_update = lambda: None\n"
    "sys.argv = ['holehe'] + sys.argv[1:]\n"
    "trio.run(core.maincore)\n"
)


class HoleheSource:
    """Run Holehe for email discovery and convert results to IdentityClaim."""

    def __init__(
        self,
        binary: str | None = None,
        request_timeout: int = 30,
        per_site_timeout: int = 10,
    ) -> None:
        configured_binary = (binary or os.getenv("HOLEHE_BINARY") or "").strip()
        if configured_binary:
            self._binary = configured_binary
        else:
            venv_script = Path(sys.prefix).resolve() / "bin" / "holehe"
            self._binary = str(venv_script) if venv_script.exists() else "holehe"
        self._request_timeout = max(5, int(request_timeout))
        self._per_site_timeout = max(1, int(per_site_timeout))

    async def search(self, email: str, min_confidence: float = 0.45) -> list[IdentityClaim]:
        """Run Holehe and return one claim per site where the email appears used."""
        target = email.strip().lower()
        if not _looks_like_email(target):
            return []

        rows = await self._run_holehe(target)
        if not rows:
            logger.info("HoleheSource: email=%s returned no rows", target)
            return []

        claims: list[IdentityClaim] = []
        default_username = target.split("@", 1)[0]
        for row in rows:
            if not _is_truthy(row.get("exists", "")):
                continue

            domain = (row.get("domain") or "").strip().lower()
            platform = (row.get("name") or domain or "holehe").strip().lower()
            confidence = _score_row(row)
            if confidence < float(min_confidence):
                continue

            claims.append(
                IdentityClaim(
                    platform=platform,
                    url=f"https://{domain}" if domain else None,
                    username=default_username,
                    email=target,
                    confidence=round(confidence, 3),
                    tier=_to_tier(confidence),
                    verified=True,
                    source_tool="holehe",
                    raw_data={
                        "queried_email": target,
                        "domain": domain or None,
                        "method": (row.get("method") or "").strip() or None,
                        "rateLimit": (row.get("rateLimit") or "").strip() or None,
                        "exists": "True",
                    },
                )
            )

        logger.info("HoleheSource: email=%s claims=%d", target, len(claims))
        return claims

    async def _run_holehe(self, email: str) -> list[dict[str, str]]:
        with tempfile.TemporaryDirectory(prefix="holehe_") as tmpdir:
            args = (
                email,
                "--only-used",
                "--no-color",
                "--no-clear",
                "-T",
                str(self._per_site_timeout),
            )
            proc = await self._spawn_holehe_process(args=args, cwd=tmpdir)
            try:
                return await self._collect_rows_from_process(proc=proc, tmpdir=tmpdir)
            except RuntimeError as exc:
                if not _looks_like_holehe_update_check_failure(str(exc)):
                    raise
                logger.warning(
                    "Holehe failed during startup/update-check path; retrying without update check: %s",
                    exc,
                )

            fallback_proc = await self._spawn_holehe_no_update_process(args=args, cwd=tmpdir)
            try:
                return await self._collect_rows_from_process(proc=fallback_proc, tmpdir=tmpdir)
            except RuntimeError as fallback_exc:
                raise RuntimeError(
                    "Holehe fallback run (without update check) failed: "
                    f"{fallback_exc}"
                ) from fallback_exc

    async def _collect_rows_from_process(
        self,
        proc: asyncio.subprocess.Process,
        tmpdir: str,
    ) -> list[dict[str, str]]:
        try:
            stdout, stderr = await asyncio.wait_for(
                proc.communicate(),
                timeout=self._request_timeout,
            )
        except asyncio.TimeoutError as exc:
            proc.kill()
            raise RuntimeError(
                f"Holehe timed out after {self._request_timeout}s"
            ) from exc

        stdout_text = stdout.decode("utf-8", errors="ignore")
        stderr_text = stderr.decode("utf-8", errors="ignore")

        csv_files = sorted(Path(tmpdir).glob("holehe_*_results.csv"))
        rows: list[dict[str, str]] = []
        for csv_file in csv_files:
            with csv_file.open("r", encoding="utf-8", newline="") as handle:
                reader = csv.DictReader(handle)
                rows.extend({k: (v or "") for k, v in row.items()} for row in reader)

        # holehe <email> --only-used may print positives to stdout and/or stderr.
        stdout_rows = _rows_from_only_used_output("\n".join([stdout_text, stderr_text]))
        if not rows:
            rows = stdout_rows
        else:
            rows = _merge_csv_with_stdout_positives(rows, stdout_rows)

        if proc.returncode != 0:
            stderr_text = stderr_text.strip()
            stdout_text = stdout_text.strip()
            if rows:
                logger.warning(
                    "Holehe exited with code %s but produced %d parsed rows; accepting output",
                    proc.returncode,
                    len(rows),
                )
                return rows
            details = stderr_text or stdout_text or "no output"
            raise RuntimeError(f"Holehe failed with exit code {proc.returncode}: {details}")

        return rows

    async def _spawn_holehe_process(
        self,
        args: tuple[str, ...],
        cwd: str,
    ) -> asyncio.subprocess.Process:
        venv_script = str(Path(sys.prefix).resolve() / "bin" / "holehe")
        sibling_script = str(Path(sys.executable).resolve().parent / "holehe")

        try:
            return await asyncio.create_subprocess_exec(
                self._binary,
                *args,
                cwd=cwd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
        except FileNotFoundError as exc:
            logger.warning(
                "Holehe binary '%s' not found; retrying via '%s'",
                self._binary,
                venv_script,
            )
            try:
                return await asyncio.create_subprocess_exec(
                    venv_script,
                    *args,
                    cwd=cwd,
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                )
            except FileNotFoundError:
                try:
                    return await asyncio.create_subprocess_exec(
                        sibling_script,
                        *args,
                        cwd=cwd,
                        stdout=asyncio.subprocess.PIPE,
                        stderr=asyncio.subprocess.PIPE,
                    )
                except FileNotFoundError as fallback_exc:
                    raise RuntimeError(
                        "Holehe executable not found. Tried "
                        f"'{self._binary}', '{venv_script}', and '{sibling_script}'. "
                        "Install holehe in the active environment or set HOLEHE_BINARY."
                    ) from fallback_exc

    async def _spawn_holehe_no_update_process(
        self,
        args: tuple[str, ...],
        cwd: str,
    ) -> asyncio.subprocess.Process:
        return await asyncio.create_subprocess_exec(
            sys.executable,
            "-c",
            _HOLEHE_NO_UPDATE_RUNNER,
            *args,
            cwd=cwd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )


def _rows_from_only_used_output(output: str) -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    seen_domains: set[str] = set()

    for raw_line in output.splitlines():
        clean_line = _ANSI_ESCAPE_RE.sub("", raw_line).strip()
        match = _USED_SITE_RE.match(clean_line)
        if not match:
            continue

        # Holehe may append recovery details to [+] lines; keep only the domain token.
        domain = match.group(1).strip().split(maxsplit=1)[0].lower()
        domain = domain.split("/", 1)[0].split(":", 1)[0]
        if not _DOMAIN_RE.match(domain):
            continue
        if not domain or domain in seen_domains:
            continue
        seen_domains.add(domain)

        rows.append(
            {
                "name": domain,
                "domain": domain,
                "method": "",
                "rateLimit": "",
                "exists": "True",
                "emailrecovery": "",
                "phoneNumber": "",
            }
        )

    return rows


def _merge_csv_with_stdout_positives(
    csv_rows: list[dict[str, str]],
    stdout_rows: list[dict[str, str]],
) -> list[dict[str, str]]:
    """
    Holehe can print valid [+] hits on stdout while CSV still marks exists=False.
    Promote stdout-positive domains to exists=True in CSV rows.
    """
    if not csv_rows or not stdout_rows:
        return csv_rows

    stdout_domains = {
        str(row.get("domain") or "").strip().lower()
        for row in stdout_rows
        if str(row.get("domain") or "").strip()
    }
    if not stdout_domains:
        return csv_rows

    merged = [dict(row) for row in csv_rows]
    touched_domains: set[str] = set()
    for row in merged:
        domain = str(row.get("domain") or "").strip().lower()
        if domain in stdout_domains:
            row["exists"] = "True"
            touched_domains.add(domain)

    for row in stdout_rows:
        domain = str(row.get("domain") or "").strip().lower()
        if not domain or domain in touched_domains:
            continue
        merged.append(dict(row))
        touched_domains.add(domain)

    return merged


def _looks_like_holehe_update_check_failure(message: str) -> bool:
    text = (message or "").lower()
    return (
        "pypi.org/pypi/holehe/json" in text
        or "check_update" in text
        or "holehe.core.py" in text and "connecterror" in text
    )


def _looks_like_email(value: str) -> bool:
    return bool(_EMAIL_RE.match(value or ""))


def _is_truthy(value: str) -> bool:
    return value.strip().lower() in {"1", "true", "yes", "y"}


def _score_row(row: dict[str, str]) -> float:
    score = 0.56

    if row.get("method", "").strip():
        score += 0.08
    if row.get("emailrecovery", "").strip():
        score += 0.06
    if row.get("phoneNumber", "").strip():
        score += 0.06
    if row.get("rateLimit", "").strip().lower() in {"0", "false", "no"}:
        score += 0.10

    return min(score, 0.90)


def _to_tier(confidence: float) -> str:
    if confidence >= 0.75:
        return "high"
    if confidence >= 0.45:
        return "medium"
    return "low"
