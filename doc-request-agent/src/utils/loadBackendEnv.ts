import path from 'node:path';
import dotenv from 'dotenv';

export function loadBackendEnv(): void {
    const envPath = process.env.BACKEND_API_ENV_PATH ?? path.resolve(process.cwd(), '../backend-api/.env');
    dotenv.config({ path: envPath });
}