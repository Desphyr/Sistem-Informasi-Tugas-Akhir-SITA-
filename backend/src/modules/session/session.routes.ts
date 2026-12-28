import type { IncomingMessage, ServerResponse } from "node:http";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { sessionController } from "./session.controller.js";

function normalizePath(url: string | undefined): string {
  if (!url) return "";
  const [pathname] = url.split("?");
  return (pathname || "").replace(/\/+$/, "");
}

export async function handleSessionRoutes(
  request: IncomingMessage,
  response: ServerResponse
): Promise<boolean> {
  const method = request.method?.toUpperCase();
  const path = normalizePath(request.url);
  const authRequest = request as AuthenticatedRequest;

  if (path === "/api/student/supervision/logbook-export" && method === "GET") {
    await sessionController.exportStudentLogbook(authRequest, response);
    return true;
  }

  if (path === "/api/student/sessions") {
    if (method === "GET") {
      await sessionController.listStudentSessions(authRequest, response);
      return true;
    }
    if (method === "POST") {
      await sessionController.createStudentSession(authRequest, response);
      return true;
    }
  }

  const studentSessionMatch = path.match(/^\/api\/student\/sessions\/([^/]+)$/);
  if (studentSessionMatch && method === "PATCH") {
    await sessionController.updateStudentSession(
      authRequest,
      response,
      studentSessionMatch[1] as string
    );
    return true;
  }

  const lecturerReviewMatch = path.match(/^\/api\/lecturer\/sessions\/([^/]+)\/verify$/);
  if (lecturerReviewMatch && method === "PATCH") {
    await sessionController.reviewSession(
      authRequest,
      response,
      lecturerReviewMatch[1] as string
    );
    return true;
  }

  const lecturerSessionsMatch = path.match(/^\/api\/lecturer\/students\/([^/]+)\/sessions$/);
  if (lecturerSessionsMatch && method === "GET") {
    await sessionController.listStudentSessionsForSupervisor(
      authRequest,
      response,
      lecturerSessionsMatch[1] as string
    );
    return true;
  }

  return false;
}
