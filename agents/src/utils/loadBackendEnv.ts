import dotenv from "dotenv";
import path from "path";

let loaded = false;

export function loadBackendEnv() {
  if (loaded) {
    return;
  }

  const envPath = path.resolve(process.cwd(), "../backend-api/.env");
  dotenv.config({ path: envPath });
  loaded = true;
}
