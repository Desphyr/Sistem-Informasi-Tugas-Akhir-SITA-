import type { IncomingMessage, ServerResponse } from "node:http";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { userController } from "./user.controller.js";

function normalizePath(url: string | undefined): string {
  if (!url) return "";
  const [pathname] = url.split("?");
  return (pathname || "").replace(/\/+$/, "");
}

export async function handleUserRoutes(
  request: IncomingMessage,
  response: ServerResponse
): Promise<boolean> {
  const method = request.method?.toUpperCase();
  const path = normalizePath(request.url);
  const authReq = request as AuthenticatedRequest;

  // 1. POST /api/admin/users
  if (method === "POST" && (path === "/api/admin/users" || path === "/admin/users")) {
    await userController.createUser(authReq, response);
    return true;
  }

  // 2. GET /api/admin/users
  if (method === "GET" && (path === "/api/admin/users" || path === "/admin/users")) {
    await userController.listUsers(authReq, response);
    return true;
  }

  // Match /api/admin/users/:id or /admin/users/:id
  const userDetailMatch = path.match(/^(?:\/api)?\/admin\/users\/([a-zA-Z0-9_-]+)$/);
  if (userDetailMatch) {
    const userId = userDetailMatch[1] as string;

    // 3. GET /api/admin/users/:id
    if (method === "GET") {
      await userController.getUserById(authReq, response, userId);
      return true;
    }

    // 4. PATCH /api/admin/users/:id
    if (method === "PATCH") {
      await userController.updateUser(authReq, response, userId);
      return true;
    }

    // 5. DELETE /api/admin/users/:id (soft delete / deactivate)
    if (method === "DELETE") {
      await userController.deactivateUser(authReq, response, userId);
      return true;
    }
  }

  return false;
}
