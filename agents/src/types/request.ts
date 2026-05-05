import { Request } from "express";
import { CreationSession } from "../state/session";

export interface CreationRequest extends Request {
  session: Request["session"] & {
    creation?: CreationSession;
  };
}
