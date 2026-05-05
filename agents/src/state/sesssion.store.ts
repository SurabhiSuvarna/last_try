// src/state/session.store.ts

import { CreationSession } from "./session"
import { CreationRequest } from "../types/request"

export interface SessionStore {
  get(sessionId: string): Promise<CreationSession | null>
  set(sessionId: string, session: CreationSession): Promise<void>
}

/**
 * For now, we rely on Express session middleware.
 * This is a thin abstraction so we can swap to Redis later.
 */
export class ExpressSessionStore implements SessionStore {
  async get(): Promise<CreationSession | null> {
    return null
  }

  async set(): Promise<void> {
    return
  }
}

/**
 * Kernel-facing persistence helper.
 * Stores session into Express session object.
 */
 export function persistSession(
   req: CreationRequest,
   session: CreationSession
 ) {
   req.session.creation = session
 }
