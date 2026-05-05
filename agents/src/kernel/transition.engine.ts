import { Stage } from "../state/session";

export function assertValidTransition(from: Stage, to: Stage) {
  if (from === to) return;

  const order: Stage[] = [
    "init",
    "awaiting_issuer_identity",
    "awaiting_intent",
    "intent_classified",
    "mapping_review",
    "ready_for_creation",
    "completed"
  ];

  const fromIndex = order.indexOf(from);
  const toIndex = order.indexOf(to);

  if (toIndex === -1) {
    throw new Error(`Unknown stage: ${to}`);
  }

  if (fromIndex === -1) {
    throw new Error(`Unknown stage: ${from}`);
  }

  if (toIndex < fromIndex) {
    throw new Error(`Illegal backward transition: ${from} → ${to}`);
  }
}