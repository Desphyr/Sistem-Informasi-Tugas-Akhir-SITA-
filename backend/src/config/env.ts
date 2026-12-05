export interface AppConfig {
  port: number;
  jwtSecret: string;
  jwtExpiresIn: string;
  corsOrigins: string[];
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

export const config: AppConfig = {
  port: parsedPort,
  jwtSecret,
  jwtExpiresIn,
  corsOrigins,
};
