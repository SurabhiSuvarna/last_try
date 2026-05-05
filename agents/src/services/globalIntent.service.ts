import { callLLM } from "./llm.service";

const SYSTEM_PROMPT = `
You are a global orchestration intent detector.

Extract control instructions if present.

Return JSON:

{
  "restart": boolean,
  "go_back": boolean,
  "override_category": string | null,
  "override_issuer": string | null,
  "undo_mapping": boolean,
  "cancel": boolean
}

Rules:
- Only extract if explicitly requested.
- If not mentioned, return false/null.
- Do not explain.
`;

export async function detectGlobalIntent(message: string) {
  if (!message) {
    return {
      restart: false,
      go_back: false,
      override_category: null,
      override_issuer: null,
      undo_mapping: false,
      cancel: false
    };
  }

  const result = await callLLM(SYSTEM_PROMPT, message);

  return result;
}
