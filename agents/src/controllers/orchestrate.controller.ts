import { Request, Response } from "express";
import { CreationRequest } from "../types/request";
import { runAgentKernel } from "../kernel/agent.kernel";
import { assistCertificateForm } from "../services/formAssistant.service";

export async function handleOrchestration(req: CreationRequest, res: Response) {
  try {
    const result = await runAgentKernel(req);
    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({
      error: "Orchestration failed",
      message: err?.message || "Unknown error",
    });
  }
}

export async function handleFormAssist(req: Request, res: Response) {
  try {
    const prompt =
      typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";

    if (!prompt) {
      return res.status(400).json({
        error: "Missing prompt",
        message: "prompt is required",
      });
    }

    const current = typeof req.body?.current === "object" && req.body.current
      ? req.body.current
      : undefined;

    const result = await assistCertificateForm({ prompt, current });
    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({
      error: "Form assist failed",
      message: err?.message || "Unknown error",
    });
  }
}
