import { CreationSession } from "../state/session";
import { OrchestrationResult } from "../orchestrator/types";
import { Stage } from "../state/session";



  export interface StageContext {
    stage: Stage;
    message?: string;
    file?: Express.Multer.File;
    session: CreationSession;
    mappingOverrides?: Record<string, string>;
  }
  
  export interface StageResult {
    nextStage: Stage;
    sessionPatch?: Partial<CreationSession>;
    response: OrchestrationResult;
    requiresInput?: boolean;
  }
