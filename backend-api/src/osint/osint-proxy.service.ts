import { HttpException, Injectable } from '@nestjs/common';
import axios from 'axios';
import * as FormData from 'form-data';

@Injectable()
export class OsintProxyService {
    private readonly baseUrl = (
        process.env.OSHINT_API_URL ||
        process.env.OSINT_API_URL ||
        'http://127.0.0.1:8000'
    ).replace(/\/+$/, '');

    async get(path: string, query?: Record<string, unknown>) {
        try {
            const response = await axios.get(`${this.baseUrl}${path}`, {
                params: query,
                timeout: Number(process.env.OSHINT_TIMEOUT_MS || 45_000),
            });
            return response.data;
        } catch (err: any) {
            this.throwProxyError(err);
        }
    }

    async resolveIdentityIntake(params: {
        resume?: Express.Multer.File;
        body: Record<string, unknown>;
    }) {
        const form = new FormData();

        for (const [key, value] of Object.entries(params.body ?? {})) {
            if (value === undefined || value === null || String(value).trim() === '') continue;
            form.append(key, String(value));
        }

        if (params.resume) {
            form.append('resume', params.resume.buffer, {
                filename: params.resume.originalname || 'resume.pdf',
                contentType: params.resume.mimetype || 'application/octet-stream',
            });
        }

        try {
            const response = await axios.post(`${this.baseUrl}/resolve_identity_intake`, form, {
                headers: form.getHeaders(),
                maxBodyLength: Infinity,
                timeout: Number(process.env.OSHINT_TIMEOUT_MS || 45_000),
            });
            return response.data;
        } catch (err: any) {
            this.throwProxyError(err);
        }
    }

    private throwProxyError(err: any): never {
        const status = Number(err?.response?.status || 502);
        const payload = err?.response?.data;
        const message =
            payload?.detail ||
            payload?.message ||
            payload?.error ||
            err?.message ||
            'OSINT service unavailable';

        throw new HttpException(
            {
                message,
                upstream_status: err?.response?.status ?? null,
                service: 'oshint',
            },
            status >= 400 && status < 600 ? status : 502,
        );
    }
}
