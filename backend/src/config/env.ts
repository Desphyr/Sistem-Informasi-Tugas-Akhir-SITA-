export interface AppConfig {
  port: number;
  jwtSecret: string;
  jwtExpiresIn: string;
  corsOrigins: string[];
  storageDriver: "local" | "supabase";
  storageLocalDir: string;
  uploadMaxSizeBytes: number;
  supabaseUrl?: string;
  supabaseServiceRoleKey?: string;
  supabaseStorageBucket: string;
}

const defaultPort = 3000;
const defaultDevJwtSecret = "sita_dev_jwt_secret_key_change_in_production";
const parsedPort = Number(process.env.PORT ?? defaultPort);

if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535.");
}

const jwtSecret = process.env.JWT_SECRET || defaultDevJwtSecret;
if (process.env.NODE_ENV === "production" && jwtSecret === defaultDevJwtSecret) {
  throw new Error("JWT_SECRET must be set to a strong secret in production.");
}

const jwtExpiresIn = process.env.JWT_EXPIRES_IN || "24h";
const rawCorsOrigin = process.env.CORS_ORIGIN ?? "http://localhost:5173,http://127.0.0.1:5173";
const corsOrigins = rawCorsOrigin
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const storageDriver = process.env.STORAGE_DRIVER ?? "local";
if (storageDriver !== "local" && storageDriver !== "supabase") {
  throw new Error("STORAGE_DRIVER must be either 'local' or 'supabase'.");
}

const uploadMaxSizeMb = Number(process.env.UPLOAD_MAX_SIZE_MB ?? 20);
if (!Number.isInteger(uploadMaxSizeMb) || uploadMaxSizeMb < 1 || uploadMaxSizeMb > 100) {
  throw new Error("UPLOAD_MAX_SIZE_MB must be an integer between 1 and 100.");
}

const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (
  storageDriver === "supabase" &&
  (!supabaseUrl || !supabaseServiceRoleKey)
) {
  throw new Error(
    "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required when STORAGE_DRIVER=supabase."
  );
}

export const config: AppConfig = {
  port: parsedPort,
  jwtSecret,
  jwtExpiresIn,
  corsOrigins,
  storageDriver,
  storageLocalDir: process.env.STORAGE_LOCAL_DIR ?? "./uploads",
  uploadMaxSizeBytes: uploadMaxSizeMb * 1024 * 1024,
  ...(supabaseUrl ? { supabaseUrl } : {}),
  ...(supabaseServiceRoleKey ? { supabaseServiceRoleKey } : {}),
  supabaseStorageBucket: process.env.SUPABASE_STORAGE_BUCKET ?? "sita-drafts",
};
