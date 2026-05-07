export declare class CreateTemplateDto {
    template_name: string;
    job_requirement_text?: string;
}
export declare class AddItemsDto {
    required_docs: string[];
}
export declare class CreateInvitesDto {
    emails: string[];
    appUrl?: string;
}
export declare class SubmitDocumentDto {
    item_id: string;
    asset_id?: string;
    upload_note?: string;
}
export declare class ShareSessionSelectionDto {
    item_id: string;
    asset_id: string;
}
export declare class CreateShareSessionDto {
    selections: ShareSessionSelectionDto[];
    expires_in_minutes?: number;
}
export declare class RecordShareProofDto {
    proof_commitment_hash: string;
    proof_tx_hash: string;
    proof_certificate_id?: string;
    proof_chain_id?: number;
}
export declare class AccessShareSessionDto {
    access_key: string;
}
export declare class CreateDirectShareSessionDto {
    asset_ids: string[];
    expires_in_minutes?: number;
    recipient_emails?: string[];
}
