import { OsintProxyService } from './osint-proxy.service';
export declare class OsintController {
    private readonly osintProxy;
    constructor(osintProxy: OsintProxyService);
    health(): Promise<any>;
    ready(): Promise<any>;
    resolveIdentity(query: Record<string, unknown>): Promise<any>;
    resolveIdentityIntake(resume: Express.Multer.File | undefined, body: Record<string, unknown>): Promise<any>;
    searchUsernameFiltered(query: Record<string, unknown>): Promise<any>;
    searchGithub(query: Record<string, unknown>): Promise<any>;
    searchAcademic(query: Record<string, unknown>): Promise<any>;
}
