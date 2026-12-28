import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { config } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { handleAuthRoutes } from "./modules/auth/auth.routes.js";
import { handleAuthorizationRoutes } from "./modules/authorization/authorization.routes.js";
import { handleAuditRoutes } from "./modules/audit/audit.routes.js";
import { handleUserRoutes } from "./modules/user/user.routes.js";
import { handleSupervisionRoutes } from "./modules/supervision/supervision.routes.js";
import { handleSchedulingRoutes } from "./modules/scheduling/scheduling.routes.js";
import { logError, logInfo } from "./utils/logger.js";
import { handleSessionRoutes } from "./modules/session/session.routes.js";
import { handleDocumentRoutes } from "./modules/document/document.routes.js";
import { handleRevisionRoutes } from "./modules/revision/revision.routes.js";
import { handleProgressRoutes } from "./modules/progress/progress.routes.js";
import { sendJson } from "./utils/response.js";

function applyCorsHeaders(request: IncomingMessage, response: ServerResponse): void {
  const origin = request.headers.origin;
  if (!origin) {
    return;
  }

  if (config.corsOrigins.includes("*")) {
    response.setHeader("Access-Control-Allow-Origin", "*");
  } else if (config.corsOrigins.includes(origin)) {
    response.setHeader("Access-Control-Allow-Origin", origin);
    response.setHeader("Vary", "Origin");
  } else {
    return;
  }

  response.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

export function createApplicationServer() {
  return createServer(async (request, response) => {
    try {
      applyCorsHeaders(request, response);

      if (request.method === "OPTIONS") {
        response.writeHead(204);
        response.end();
        return;
      }

      // 1. Dispatch Auth Routes (/auth/*, /api/auth/*)
      const handledByAuth = await handleAuthRoutes(request, response);
      if (handledByAuth) {
        return;
      }

      // 2. Dispatch Sprint 2 scheduling, target-date, and notification routes
      const handledByScheduling = await handleSchedulingRoutes(request, response);
      if (handledByScheduling) {
        return;
      }

      // 3. Dispatch Sprint 3 supervision-session routes
      const handledBySessions = await handleSessionRoutes(request, response);
      if (handledBySessions) {
        return;
      }

      // 4. Dispatch versioned documents and document feedback
      const handledByDocuments = await handleDocumentRoutes(request, response);
      if (handledByDocuments) {
        return;
      }

      // 5. Dispatch revision state transitions
      const handledByRevisions = await handleRevisionRoutes(request, response);
      if (handledByRevisions) {
        return;
      }

      // 6. Dispatch progress dashboards and timelines
      const handledByProgress = await handleProgressRoutes(request, response);
      if (handledByProgress) {
        return;
      }

      // 7. Dispatch Supervision & Thesis Title Routes
      const handledBySupervision = await handleSupervisionRoutes(request, response);
      if (handledBySupervision) {
        return;
      }

      // 8. Dispatch Authorization / RBAC Routes
      const handledByRbac = await handleAuthorizationRoutes(request, response);
      if (handledByRbac) {
        return;
      }

      // 9. Dispatch Audit Routes (/api/audit/*)
      const handledByAudit = await handleAuditRoutes(request, response);
      if (handledByAudit) {
        return;
      }

      // 10. Dispatch User Management Routes (/api/admin/users/*)
      const handledByUser = await handleUserRoutes(request, response);
      if (handledByUser) {
        return;
      }

      // 11. Health check endpoint
      if (request.method === "GET" && request.url === "/health") {
        try {
          await prisma.$queryRaw`SELECT 1`;
          sendJson(response, 200, {
            statusCode: 200,
            message: "SITA backend health check ok.",
            data: { status: "ok", database: "connected" },
          });
        } catch (error: unknown) {
          logError("Health check database query failed", error, { path: "/health" });
          sendJson(response, 503, {
            statusCode: 503,
            error: "Service Unavailable",
            message: "Database connection failed.",
            data: { status: "error", database: "disconnected" },
          });
        }
        return;
      }

      // 12. Fallback 404 Not Found
      sendJson(response, 404, {
        statusCode: 404,
        error: "Not Found",
        message: `Endpoint ${request.method} ${request.url} tidak ditemukan.`,
      });
    } catch (unexpectedError: unknown) {
      logError("Unexpected server error", unexpectedError, {
        method: request.method,
        url: request.url,
      });
      sendJson(response, 500, {
        statusCode: 500,
        error: "Internal Server Error",
        message: "Terjadi kesalahan internal pada server.",
      });
    }
  });
}

const server = createApplicationServer();

const isMainModule = Boolean(
  process.argv[1] &&
    (fileURLToPath(import.meta.url) === process.argv[1] ||
      process.argv[1].endsWith("src/index.ts") ||
      process.argv[1].endsWith("dist/src/index.js"))
);

if (isMainModule && process.env.NODE_ENV !== "test") {
  server.listen(config.port, "0.0.0.0", () => {
    logInfo("SITA backend listening", { port: config.port });
  });
}

async function shutdown(): Promise<void> {
  server.close(async (error) => {
    if (error) {
      logError("HTTP server shutdown failed", error);
      process.exitCode = 1;
    }

    await prisma.$disconnect();
  });
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
