export type LogicalStep =
  | "resolve_issuer"
  | "resolve_intent"
  | "resolve_upload"
  | "resolve_missing_fields"
  | "resolve_confirmation"
  | "resolve_creation"
  | "completed"

  