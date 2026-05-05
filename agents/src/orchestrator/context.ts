import { CreationRequest } from "../types/request";
import { OrchestrationContext } from "./types";
import { CreationSession, Stage } from "../state/session";

function getWalletAddress(req: CreationRequest): string | undefined {
  const walletFromBody =
    typeof req.body?.wallet_address === "string"
      ? req.body.wallet_address
      : typeof req.body?.walletAddress === "string"
        ? req.body.walletAddress
        : undefined;

  const walletFromHeader =
    typeof req.headers["x-wallet-address"] === "string"
      ? req.headers["x-wallet-address"]
      : undefined;

  const candidate = (walletFromBody ?? walletFromHeader)?.trim();
  if (!candidate) return undefined;

  return /^0x[a-fA-F0-9]{40}$/.test(candidate) ? candidate : undefined;
}

export function buildContext(req: CreationRequest): OrchestrationContext {
  // Initialize session properly
  const session: CreationSession =
    req.session.creation ?? {
      version: 0,
      stage: "init"
    };

  const message =
    typeof req.body?.message === "string"
      ? req.body.message.trim()
      : undefined;

  let resolvedMessage = message;

  if (
    !resolvedMessage &&
    typeof req.body?.intent_description === "string"
  ) {
    resolvedMessage = req.body.intent_description.trim();
  }

  const mappingOverrides =
    typeof req.body?._mapping_overrides === "object"
      ? req.body._mapping_overrides
      : undefined;

  const walletAddress = getWalletAddress(req);
  if (walletAddress) {
    session.wallet_address = walletAddress;
  }

  const autoCreate = toBoolean(req.body?.auto_create) || toBoolean(req.body?.autoCreate);
  if (autoCreate) {
    session.autoCreate = true;
  }

  return {
    stage: session.stage,
    message: resolvedMessage,
    file: req.file,
    session,
    walletAddress,
    autoCreate: session.autoCreate,
    mappingOverrides,
  };
}

function toBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    return ["true", "1", "yes"].includes(value.trim().toLowerCase());
  }
  return false;
}
