// ─── DTOs for the Document Request Flow ──────────────────────────────────────

export class CreateTemplateDto {
    template_name: string;
}

export class AddItemsDto {
    required_docs: string[];   // ["Government ID", "Degree Certificate", ...]
}

export class CreateInvitesDto {
    emails: string[];          // flat list of recipient emails
    appUrl?: string;           // dynamic frontend url
}

export class SubmitDocumentDto {
    item_id: string;
    /** Case 1 — share an existing vault asset */
    asset_id?: string;
    /** Case 2 — free-text note when user has no existing asset */
    upload_note?: string;
}

export class ShareSessionSelectionDto {
    item_id: string;
    asset_id: string;
}

export class CreateShareSessionDto {
    selections: ShareSessionSelectionDto[];
    /** Defaults to 72 hours if omitted. */
    expires_in_minutes?: number;
}

export class RecordShareProofDto {
    proof_commitment_hash: string;
    proof_tx_hash: string;
    proof_certificate_id?: string;
    proof_chain_id?: number;
}

export class AccessShareSessionDto {
    access_key: string;
}

export class CreateDirectShareSessionDto {
    asset_ids: string[];
    /** Defaults to 72 hours if omitted. */
    expires_in_minutes?: number;
    /** Optional recipients to email the temporary share link to. */
    recipient_emails?: string[];
}
