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

const supervisorComment = {
  id: "comment-1",
  documentId: "document-1",
  authorId: "supervisor-1",
  parentId: null,
  reference: "Bab 3, halaman 24",
  body: "Perjelas batasan penelitian.",
  createdAt: "2026-12-28T09:00:00.000Z",
  author: {
    id: "supervisor-1",
    fullName: "Dosen Pembimbing",
    role: "SUPERVISOR" as const,
  },
};

let postPayload: Record<string, unknown> | null;

function jsonResponse(data: unknown, message = "OK"): Response {
  return new Response(JSON.stringify({ statusCode: 200, message, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  postPayload = null;
  vi.stubGlobal("fetch", vi.fn().mockImplementation(
    (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      if (init?.method === "POST" && path === "/api/documents/document-1/comments") {
        postPayload = JSON.parse(String(init.body)) as Record<string, unknown>;
        return Promise.resolve(jsonResponse({
          ...supervisorComment,
          id: "comment-2",
          parentId: postPayload.parentId ?? null,
          body: String(postPayload.body),
          reference: postPayload.reference ?? null,
          author: {
            id: "student-1",
            fullName: "Mahasiswa",
            role: "STUDENT",
          },
        }, "Komentar berhasil ditambahkan."));
      }
      if (path === "/api/documents/document-1/comments") {
        return Promise.resolve(jsonResponse([supervisorComment]));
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

describe("DocumentsCommentsPanel US-13", () => {
  it("loads document comments and posts a referenced comment", async () => {
    render(
      <DocumentsCommentsPanel
        role="SUPERVISOR"
        documents={[documentVersion]}
        sessions={[]}
        onRefresh={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(await screen.findByText("Perjelas batasan penelitian.")).toBeTruthy();
    expect(screen.getByText("Rujukan: Bab 3, halaman 24")).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Referensi bagian \/ halaman/), {
      target: { value: "Bab 3, halaman 25" },
    });
    fireEvent.change(screen.getByLabelText(/Komentar \/ catatan tinjauan/), {
      target: { value: "  Tambahkan indikator keberhasilan  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Kirim komentar" }));

    await waitFor(() => {
      expect(postPayload).toEqual({
        body: "Tambahkan indikator keberhasilan",
        reference: "Bab 3, halaman 25",
      });
    });
  });

  it("posts a reply with the selected parent comment", async () => {
    render(
      <DocumentsCommentsPanel
        role="STUDENT"
        documents={[documentVersion]}
        sessions={[]}
        onRefresh={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Balas" }));
    fireEvent.change(screen.getByLabelText(/Balasan komentar/), {
      target: { value: "Sudah saya revisi." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Kirim balasan" }));

    await waitFor(() => {
      expect(postPayload).toEqual({
        body: "Sudah saya revisi.",
        parentId: "comment-1",
      });
    });
  });
});
