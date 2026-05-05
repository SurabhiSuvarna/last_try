import type { ExtractedFields } from "@/features/certificates/types/certificate";

const SUPPORTED_CERTIFICATE_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
] as const;

export function isSupportedCertificateFile(file: File): boolean {
  return SUPPORTED_CERTIFICATE_TYPES.includes(file.type as (typeof SUPPORTED_CERTIFICATE_TYPES)[number]);
}

export function mapExtractedFields(text: string): ExtractedFields {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

  const title = findTitle(lines, text);
  const date = findDate(text, lines);
  const recipient = findRecipient(lines);
  const issuer = findIssuer(lines);
  const description = findDescription(lines, date);

  return { title, recipient, issuer, date, description };
}

function findTitle(lines: string[], text: string): string {
  const orgNames = [
    "HackerRank",
    "Coursera",
    "Udacity",
    "Edx",
    "Udemy",
    "LinkedIn",
    "Google",
    "IBM",
    "Microsoft",
  ];

  const topText = lines.slice(0, 8).join(" ").toLowerCase();
  for (const org of orgNames) {
    if (topText.includes(org.toLowerCase())) {
      return org;
    }
  }

  for (const line of lines.slice(0, 8)) {
    if (/certificate|diploma/i.test(line)) {
      return line;
    }
  }

  const candidates = lines.slice(0, 4);
  if (!candidates.length) {
    return "Certificate";
  }

  let best = candidates[0];
  let bestScore = 0;
  for (const candidate of candidates) {
    const letters = (candidate.match(/[A-Za-z]/g) || []).length;
    const score = letters / Math.max(1, candidate.length);
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }

  return best;
}

function findDate(text: string, lines: string[]): string {
  const dateRegexes = [
    /\d{1,2}\s[A-Za-z]{3},?\s\d{4}/i,
    /\d{1,2}\/\d{1,2}\/\d{2,4}/,
    /[A-Za-z]+\s\d{1,2},\s\d{4}/i,
  ];

  for (const regex of dateRegexes) {
    const match = text.match(regex);
    if (match) {
      return match[0];
    }
  }

  for (const line of lines.slice(-8)) {
    for (const regex of dateRegexes) {
      const match = line.match(regex);
      if (match) {
        return match[0];
      }
    }
  }

  return new Date().toISOString().split("T")[0];
}

function findRecipient(lines: string[]): string {
  const phraseRegex = /this\s+is\s+to\s+certify\s+that/i;

  for (let i = 0; i < lines.length - 1; i += 1) {
    if (!phraseRegex.test(lines[i])) {
      continue;
    }

    for (let j = i + 1; j < lines.length; j += 1) {
      const candidate = lines[j].replace(/[|()\u00A2"`]/g, " ").trim();
      if (!candidate) {
        continue;
      }
      if (/^(Problem|Basic|Advanced|Intermediate|Certificate|Diploma)\s*/i.test(candidate)) {
        continue;
      }
      if (/^[A-Z][a-z]+\s+[A-Z]/.test(candidate) && candidate.length > 5) {
        return candidate;
      }
    }
  }

  return "Certificate Holder";
}

function findIssuer(lines: string[]): string {
  const bottom = lines.slice(-6);
  const dateRegex = /\d{1,2}\s[A-Za-z]{3}|\d{1,2}\/\d{1,2}\/\d{2,4}/;

  for (let i = bottom.length - 1; i >= 0; i -= 1) {
    let line = bottom[i].trim();
    if (!line || dateRegex.test(line)) {
      continue;
    }

    line = line.replace(/[|()\u00A2"`]/g, " ").trim();

    if (/CTO|CEO|Founder|Director|Manager|HackerRank|Coursera|Date|iid/i.test(line)) {
      const nameMatch = line.match(/^([A-Z][a-z]+\s+[A-Z][a-z]+(?:\s+[A-Z])?)/);
      if (nameMatch) {
        return nameMatch[1].trim();
      }
    }

    if (/^[A-Z][a-z]+\s+[A-Z]/.test(line) && line.length < 50) {
      return line;
    }
  }

  return "Issuer";
}

function findDescription(lines: string[], date: string): string {
  const joined = lines.join("\n");
  const match = joined.match(
    /(has\s+successfully\s+cleared[^\n]*(?:\n(?!.*\d{1,2}\s[A-Za-z]{3})[^\n]*)*)/i,
  );

  if (!match) {
    return "Certificate of Achievement";
  }

  let description = match[1].replace(/[|()\u00A2\u201C\u201D\u2018\u2019\u2013\u2014&`]/g, " ").trim();
  description = description.replace(/\s+/g, " ");

  if (date) {
    description = description.replace(new RegExp(`${date}.*$`, "i"), "").trim();
  }

  return description;
}
