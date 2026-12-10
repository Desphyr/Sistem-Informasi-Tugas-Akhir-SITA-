import type { IncomingMessage, ServerResponse } from "node:http";
import type { AuthenticatedRequest } from "../../middleware/auth.middleware.js";
import { schedulingController } from "./scheduling.controller.js";

function normalizePath(url: string | undefined): string {
  if (!url) return "";
  const [pathname] = url.split("?");
  return (pathname || "").replace(/\/+$/, "");
}

export async function handleSchedulingRoutes(
  request: IncomingMessage,
  response: ServerResponse
): Promise<boolean> {
  const method = request.method?.toUpperCase();
  const path = normalizePath(request.url);
  const authReq = request as AuthenticatedRequest;

  if (path === "/api/supervisor/availability") {
    if (method === "GET") {
      await schedulingController.listSupervisorAvailability(authReq, response);
      return true;
    }
    if (method === "POST") {
      await schedulingController.createAvailability(authReq, response);
      return true;
    }
  }

  const availabilityMatch = path.match(/^\/api\/supervisor\/availability\/([^/]+)$/);
  if (availabilityMatch && method === "PATCH") {
    await schedulingController.updateAvailability(authReq, response, availabilityMatch[1] as string);
    return true;
  }
  if (availabilityMatch && method === "DELETE") {
    await schedulingController.deleteAvailability(authReq, response, availabilityMatch[1] as string);
    return true;
  }

  if (method === "GET" && path === "/api/student/availability") {
    await schedulingController.listStudentAvailability(authReq, response);
    return true;
  }

  if (path === "/api/student/schedule-requests") {
    if (method === "GET") {
      await schedulingController.listStudentScheduleRequests(authReq, response);
      return true;
    }
    if (method === "POST") {
      await schedulingController.createScheduleRequest(authReq, response);
      return true;
    }
  }
  if (method === "GET" && path === "/api/supervisor/schedule-requests") {
    await schedulingController.listSupervisorScheduleRequests(authReq, response);
    return true;
  }

  const acceptRescheduleMatch = path.match(
    /^\/api\/student\/schedule-requests\/([^/]+)\/accept-reschedule$/
  );
  if (method === "POST" && acceptRescheduleMatch) {
    await schedulingController.acceptReschedule(authReq, response, acceptRescheduleMatch[1] as string);
    return true;
  }
  const declineRescheduleMatch = path.match(
    /^\/api\/student\/schedule-requests\/([^/]+)\/decline-reschedule$/
  );
  if (method === "POST" && declineRescheduleMatch) {
    await schedulingController.declineReschedule(
      authReq,
      response,
      declineRescheduleMatch[1] as string
    );
    return true;
  }
  const supervisorRequestMatch = path.match(/^\/api\/supervisor\/schedule-requests\/([^/]+)$/);
  if (method === "PATCH" && supervisorRequestMatch) {
    await schedulingController.respondScheduleRequest(
      authReq,
      response,
      supervisorRequestMatch[1] as string
    );
    return true;
  }

  if (path === "/api/supervision/targets") {
    if (method === "GET") {
      await schedulingController.listTargetDates(authReq, response);
      return true;
    }
    if (method === "POST") {
      await schedulingController.createTargetDate(authReq, response);
      return true;
    }
  }
  const targetMatch = path.match(/^\/api\/supervision\/targets\/([^/]+)$/);
  const completeTargetMatch = path.match(/^\/api\/supervision\/targets\/([^/]+)\/complete$/);
  if (method === "PATCH" && completeTargetMatch) {
    await schedulingController.completeTargetDate(authReq, response, completeTargetMatch[1] as string);
    return true;
  }
  if (targetMatch && method === "PATCH") {
    await schedulingController.updateTargetDate(authReq, response, targetMatch[1] as string);
    return true;
  }
  if (targetMatch && method === "DELETE") {
    await schedulingController.deleteTargetDate(authReq, response, targetMatch[1] as string);
    return true;
  }

  if (method === "GET" && path === "/api/notifications") {
    await schedulingController.listNotifications(authReq, response);
    return true;
  }
  const notificationMatch = path.match(/^\/api\/notifications\/([^/]+)\/read$/);
  if (method === "PATCH" && notificationMatch) {
    await schedulingController.markNotificationRead(authReq, response, notificationMatch[1] as string);
    return true;
  }

  return false;
}
