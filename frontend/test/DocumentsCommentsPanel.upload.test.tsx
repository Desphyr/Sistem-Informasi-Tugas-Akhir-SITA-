import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DocumentsCommentsPanel } from "../src/components/DocumentsCommentsPanel";

const documentVersion = {
  id: "document-1",
  supervisionId: "supervision-1",
  sessionId: "session-1",
  uploadedById: "student-1",
  fileName: "proposal-v1.pdf",
  mimeType: "application/pdf",
  versionNumber: 1,
  documentType: "DRAFT_TA" as const,
  fileSize: 1024,
  checksum: null,
  createdAt: "2026-12-28T08:00:00.000Z",
};

function jsonResponse(data: unknown, message = "OK"): Response {
  return new Response(JSON.stringify({ statusCode: 200, message, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

let uploadBody: FormData | null;
let refreshCount: number;

beforeEach(() => {
  uploadBody = null;
  refreshCount = 0;
  vi.stubGlobal("fetch", vi.fn().mockImplementation(
    (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      if (init?.method === "POST" && path === "/api/student/documents") {
        uploadBody = init.body as FormData;
        return Promise.resolve(jsonResponse({
          ...documentVersion,
          id: "document-2",
          versionNumber: 2,
          fileName: "proposal-v2.pdf",
        }, "Dokumen berhasil diunggah."));
      }
      if (path === "/api/documents/document-1/comments") {
        return Promise.resolve(jsonResponse([]));
      }
      return Promise.resolve(jsonResponse([]));
    },
  ));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("DocumentsCommentsPanel US-14", () => {
  it("uploads a PDF with document type and optional session", async () => {
    const onRefresh = vi.fn().mockImplementation(async () => {
      refreshCount += 1;
    });
    render(
      <DocumentsCommentsPanel
        role="STUDENT"
        documents={[documentVersion]}
        sessions={[]}
        onRefresh={onRefresh}
      />,
    );

    const file = new File(["pdf-content"], "proposal-v2.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText(/Berkas dokumen/), {
      target: { files: [file] },
    });
    fireEvent.change(screen.getByLabelText(/Kategori dokumen/), {
      target: { value: "FINAL" },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Unggah versi baru" }).closest("form")!);

    await waitFor(() => {
      expect(uploadBody).not.toBeNull();
    });
    expect(uploadBody?.get("documentType")).toBe("FINAL");
    expect(uploadBody?.get("file")).toBe(file);
    expect(await screen.findByText("Dokumen berhasil diunggah.")).toBeTruthy();
    expect(refreshCount).toBe(1);
  });
});
