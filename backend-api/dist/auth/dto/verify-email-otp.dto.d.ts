import { UserRole } from '../../users/user.entity';
export declare class VerifyEmailOtpDto {
    email: string;
    otp: string;
    role?: UserRole;
}
