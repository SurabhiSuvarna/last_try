"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const app_module_1 = require("./app.module");
const common_1 = require("@nestjs/common");
const dotenv = require("dotenv");
async function bootstrap() {
    var _a, _b;
    dotenv.config();
    const app = await core_1.NestFactory.create(app_module_1.AppModule);
    app.setGlobalPrefix('api', {
        exclude: [{ path: '/', method: common_1.RequestMethod.GET }],
    });
    app.enableCors({
        origin: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        credentials: true,
    });
    const basePort = Number((_a = process.env.PORT) !== null && _a !== void 0 ? _a : 4001);
    const maxPortAttempts = Number((_b = process.env.PORT_ATTEMPTS) !== null && _b !== void 0 ? _b : 10);
    let activePort = basePort;
    for (let attempt = 0; attempt < maxPortAttempts; attempt += 1) {
        const candidatePort = basePort + attempt;
        try {
            await app.listen(candidatePort);
            activePort = candidatePort;
            break;
        }
        catch (error) {
            const err = error;
            if (err.code === 'EADDRINUSE' && attempt < maxPortAttempts - 1) {
                console.warn(`[Backend API] Port ${candidatePort} is in use, trying ${candidatePort + 1}...`);
                continue;
            }
            throw error;
        }
    }
    console.log(`Certisure NestJS backend listening on port ${activePort}`);
}
bootstrap();
