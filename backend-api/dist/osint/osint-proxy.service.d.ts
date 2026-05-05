export declare class OsintProxyService {
    private readonly baseUrl;
    get(path: string, query?: Record<string, unknown>): Promise<any>;
    resolveIdentityIntake(params: {
        resume?: Express.Multer.File;
        body: Record<string, unknown>;
    }): Promise<any>;
    private throwProxyError;
}
