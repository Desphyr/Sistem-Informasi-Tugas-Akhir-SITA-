import type { IncomingMessage, ServerResponse } from "node:http";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { revisionController } from "./revision.controller.js";

function normalizePath(url: string | undefined): string {
  if (!url) return "";
  const [pathname] = url.split("?");
  return (pathname || "").replace(/\/+$/, "");
}

export async function handleRevisionRoutes(
  request: IncomingMessage,
  response: ServerResponse
): Promise<boolean> {
  const method = request.method?.toUpperCase();
  const path = normalizePath(request.url);
  const authRequest = request as AuthenticatedRequest;

  if (method === "GET" && path === "/api/student/revisions") {
    await revisionController.listStudent(authRequest, response);
    return true;
  }

  const studentRevisionsMatch = path.match(/^\/api\/lecturer\/students\/([^/]+)\/revisions$/);
  if (studentRevisionsMatch) {
    if (method === "GET") {
      await revisionController.listForSupervisor(
        authRequest,
        response,
        studentRevisionsMatch[1] as string
      );
      return true;
    }
    if (method === "POST") {
      await revisionController.createForStudent(
        authRequest,
        response,
        studentRevisionsMatch[1] as string
      );
      return true;
    }
  }

  const revisionStatusMatch = path.match(/^\/api\/revisions\/([^/]+)\/status$/);
  if (method === "PATCH" && revisionStatusMatch) {
    await revisionController.updateStatus(
      authRequest,
      response,
      revisionStatusMatch[1] as string
    );
    return true;
  }
  return false;
}
