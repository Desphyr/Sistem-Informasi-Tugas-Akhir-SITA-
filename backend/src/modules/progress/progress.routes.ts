import type { IncomingMessage, ServerResponse } from "node:http";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { progressController } from "./progress.controller.js";

function normalizePath(url: string | undefined): string {
  if (!url) return "";
  const [pathname] = url.split("?");
  return (pathname || "").replace(/\/+$/, "");
}

export async function handleProgressRoutes(
  request: IncomingMessage,
  response: ServerResponse
): Promise<boolean> {
  const method = request.method?.toUpperCase();
  const path = normalizePath(request.url);
  const authRequest = request as AuthenticatedRequest;

  if (method === "GET" && path === "/api/student/supervision/timeline") {
    await progressController.studentTimeline(authRequest, response);
    return true;
  }
  if (method === "GET" && path === "/api/admin/supervisions/timeline") {
    await progressController.adminTimelines(authRequest, response);
    return true;
  }
  const supervisorMatch = path.match(/^\/api\/lecturer\/students\/([^/]+)\/timeline$/);
  if (method === "GET" && supervisorMatch) {
    await progressController.supervisorTimeline(
      authRequest,
      response,
      supervisorMatch[1] as string
    );
    return true;
  }
  return false;
}
