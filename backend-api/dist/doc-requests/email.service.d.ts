export interface InviteEmailPayload {
    to: string;
    templateName: string;
    requiredDocs: string[];
    inviteToken: string;
    orgName?: string;
    appUrl?: string;
}
export interface DirectShareEmailPayload {
    to: string;
    sharedByEmail: string;
    documentTitles: string[];
    accessLink: string;
    accessKey: string;
    expiresAt: string;
}
export declare class EmailService {
    private readonly logger;
    private transporter;
    private readonly appUrl;
    private readonly fromAddress;
    private readonly enabled;
    constructor();
    sendInviteEmail(payload: InviteEmailPayload): Promise<boolean>;
    sendDirectShareEmail(payload: DirectShareEmailPayload): Promise<boolean>;
    private resolveFrontendBaseUrl;
    private buildInviteHtml;
    private buildDirectShareHtml;
}
