import type { IncomingMessage, ServerResponse } from "node:http";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { documentController } from "./document.controller.js";
import { documentCommentController } from "./comment.controller.js";

function normalizePath(url: string | undefined): string {
  if (!url) return "";
  const [pathname] = url.split("?");
  return (pathname || "").replace(/\/+$/, "");
}

export async function handleDocumentRoutes(
  request: IncomingMessage,
  response: ServerResponse
): Promise<boolean> {
  const method = request.method?.toUpperCase();
  const path = normalizePath(request.url);
  const authRequest = request as AuthenticatedRequest;

  if (path === "/api/student/documents") {
    if (method === "GET") {
      await documentController.listStudentDocuments(authRequest, response);
      return true;
    }
    if (method === "POST") {
      await documentController.uploadStudentDocument(authRequest, response);
      return true;
    }
  }

  const supervisionMatch = path.match(/^\/api\/supervisions\/([^/]+)\/documents$/);
  if (method === "GET" && supervisionMatch) {
    await documentController.listSupervisionDocuments(
      authRequest,
      response,
      supervisionMatch[1] as string
    );
    return true;
  }

  const studentDocumentsMatch = path.match(/^\/api\/lecturer\/students\/([^/]+)\/documents$/);
  if (method === "GET" && studentDocumentsMatch) {
    await documentController.listSupervisorStudentDocuments(
      authRequest,
      response,
      studentDocumentsMatch[1] as string
    );
    return true;
  }

  const downloadMatch = path.match(/^\/api\/documents\/([^/]+)\/download$/);
  if (method === "GET" && downloadMatch) {
    await documentController.downloadDocument(
      authRequest,
      response,
      downloadMatch[1] as string
    );
    return true;
  }

  const commentsMatch = path.match(/^\/api\/documents\/([^/]+)\/comments$/);
  if (commentsMatch && method === "GET") {
    await documentCommentController.list(authRequest, response, commentsMatch[1] as string);
    return true;
  }
  if (commentsMatch && method === "POST") {
    await documentCommentController.create(authRequest, response, commentsMatch[1] as string);
    return true;
  }

  return false;
}
