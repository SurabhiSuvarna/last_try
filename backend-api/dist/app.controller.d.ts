import { Repository } from 'typeorm';
import { User } from './users/user.entity';
export declare class AppController {
    private readonly userRepo;
    constructor(userRepo: Repository<User>);
    root(): {
        status: string;
        message: string;
        health: string;
    };
    health(): Promise<{
        status: string;
    }>;
}
