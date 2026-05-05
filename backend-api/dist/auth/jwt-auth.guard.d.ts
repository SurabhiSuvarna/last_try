import { ExecutionContext } from '@nestjs/common';
declare const JwtAuthGuard_base: import("@nestjs/passport").Type<import("@nestjs/passport").IAuthGuard>;
export declare class JwtAuthGuard extends JwtAuthGuard_base {
    canActivate(context: unknown): boolean | Promise<boolean> | import("rxjs/dist/types").Observable<boolean>;
    handleRequest<TUser = unknown>(err: unknown, user: TUser, info: {
        message?: string;
    } | undefined, _context: ExecutionContext, _status?: unknown): TUser;
}
export {};
