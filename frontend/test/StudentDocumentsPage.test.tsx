import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StudentDocumentsPage } from "../src/pages/StudentDocumentsPage";

function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify({ statusCode: 200, message: "OK", data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

let exportRequested = false;

beforeEach(() => {
  exportRequested = false;
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn(() => "blob:sita-logbook"),
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  vi.stubGlobal("fetch", vi.fn().mockImplementation(
    (input: RequestInfo | URL) => {
      const path = String(input);
      if (path === "/api/student/supervision/logbook-export") {
        exportRequested = true;
        return Promise.resolve(new Response(new Blob(["pdf"]), {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": 'attachment; filename="sita-logbook.pdf"',
          },
        }));
      }
      if (path === "/api/student/documents") return Promise.resolve(jsonResponse([]));
      if (path === "/api/student/revisions") return Promise.resolve(jsonResponse([]));
      if (path === "/api/student/sessions") return Promise.resolve(jsonResponse([]));
      return Promise.resolve(jsonResponse([]));
    },
  ));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("StudentDocumentsPage US-16", () => {
  it("requests and downloads the student logbook PDF", async () => {
    render(<StudentDocumentsPage />);

    fireEvent.click(await screen.findByRole("button", { name: "Ekspor logbook PDF" }));

    await waitFor(() => {
      expect(exportRequested).toBe(true);
    });
  });
});
