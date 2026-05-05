import express from 'express';
import cors from 'cors';
import chatRoute from './routes/chat.route';
import { loadBackendEnv } from './utils/loadBackendEnv';

loadBackendEnv();

const app = express();
const PORT = Number(process.env.DOC_REQUEST_AGENT_PORT ?? 3004);
const MAX_PORT_ATTEMPTS = Number(process.env.DOC_REQUEST_AGENT_PORT_ATTEMPTS ?? 10);
let activePort = PORT;
let server: ReturnType<typeof app.listen> | null = null;

app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '10mb' }));

app.use('/chat', chatRoute);

app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'doc-request-agent' }));

function listenOnPort(port: number): Promise<ReturnType<typeof app.listen>> {
    return new Promise((resolve, reject) => {
        const nextServer = app.listen(port);
        nextServer.once('listening', () => resolve(nextServer));
        nextServer.once('error', (error: NodeJS.ErrnoException) => reject(error));
    });
}

async function startServerWithFallback() {
    for (let attempt = 0; attempt < MAX_PORT_ATTEMPTS; attempt += 1) {
        const candidatePort = PORT + attempt;
        try {
            server = await listenOnPort(candidatePort);
            activePort = candidatePort;
            console.log(`[DocRequestAgent] Server running on http://localhost:${activePort}`);
            return;
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code === 'EADDRINUSE' && attempt < MAX_PORT_ATTEMPTS - 1) {
                console.warn(`[DocRequestAgent] Port ${candidatePort} is in use, trying ${candidatePort + 1}...`);
                continue;
            }

            throw error;
        }
    }
}

function shutdown(signal: string) {
    if (!server) {
        process.exit(0);
    }

    server.close(() => {
        console.log(`[DocRequestAgent] Received ${signal}; closed listener on ${activePort}`);
        process.exit(0);
    });
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGUSR2', () => shutdown('SIGUSR2'));

startServerWithFallback().catch((error) => {
    console.error('[DocRequestAgent] Failed to start server:', error);
    process.exit(1);
});

export default app;
