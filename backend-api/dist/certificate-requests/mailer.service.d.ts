export declare class MailerService {
    private readonly logger;
    private enabled;
    constructor();
    send(to: string, subject: string, html: string): Promise<boolean>;
}
