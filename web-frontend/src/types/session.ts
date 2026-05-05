import type { AppRole } from "@/types/roles";

export interface SessionUser {
  user_id: string;
  email: string;
  full_name: string;
  role: string;
  appRole?: AppRole;
  wallet_address?: string;
  legacy_wallet_address?: string;
  phone_number?: string | null;
}

export interface SessionSnapshot {
  token: string | null;
  user: SessionUser | null;
}
