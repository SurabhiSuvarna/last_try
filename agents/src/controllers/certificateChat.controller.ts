import { Request, Response } from "express";
import { runCertificateChat, ChatMessage } from "../services/certificateChat.service";

export async function handleCertificateChat(req: Request, res: Response) {
    try {
        const messages: ChatMessage[] = Array.isArray(req.body?.messages)
            ? req.body.messages
            : [];

        if (messages.length === 0) {
            return res.status(400).json({
                error: "Missing messages",
                message: "messages array is required",
            });
        }

        const result = await runCertificateChat(messages);
        return res.json(result);
    } catch (err: any) {
        return res.status(500).json({
            error: "Certificate chat failed",
            message: err?.message || "Unknown error",
        });
    }
}
