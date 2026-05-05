import { Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';
declare const JwtStrategy_base: new (...args: any[]) => Strategy;
export declare class JwtStrategy extends JwtStrategy_base {
    private readonly userRepo;
    constructor(userRepo: Repository<User>);
    validate(payload: {
        user_id: string;
        wallet?: string;
        role?: string;
        email?: string;
        auth_method?: 'embedded' | 'external';
        session_version?: number;
        sub?: string;
    }): Promise<{
        user_id: string;
        role: import("../users/user.entity").UserRole;
        email: string;
        wallet: string | undefined;
        auth_method: "embedded" | "external" | undefined;
        sub: string | undefined;
    }>;
}
export {};
