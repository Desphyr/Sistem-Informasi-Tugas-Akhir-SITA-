import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RevisionsPanel } from "../src/components/RevisionsPanel";

const session = {
  id: "session-1",
  supervisionId: "supervision-1",
  scheduleRequestId: null,
  scheduledAt: "2026-12-28T08:00:00.000Z",
  modality: "ONLINE" as const,
  topic: "Review bab 3",
  discussionSummary: null,
  supervisorGuidance: null,
  followUp: null,
  status: "COMPLETED" as const,
  verificationStatus: "TERVERIFIKASI" as const,
  logbookNotes: "Lengkap",
  isVerified: true,
  submittedById: "student-1",
  submittedAt: "2026-12-28T09:00:00.000Z",
  supervisorFeedback: null,
  verifiedById: "supervisor-1",
  verifiedAt: "2026-12-28T10:00:00.000Z",
  createdAt: "2026-12-28T09:00:00.000Z",
};

const revision = {
  id: "revision-1",
  sessionId: "session-1",
  documentId: null,
  description: "Perjelas metodologi.",
  category: "MAYOR" as const,
  status: "AWAITING_REVIEW" as const,
  createdAt: "2026-12-28T10:00:00.000Z",
  history: [],
};

function jsonResponse(data: unknown, message = "OK"): Response {
  return new Response(JSON.stringify({ statusCode: 200, message, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

let patchPayload: Record<string, unknown> | null;

beforeEach(() => {
  patchPayload = null;
  vi.stubGlobal("fetch", vi.fn().mockImplementation(
    (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      if (init?.method === "PATCH" && path === "/api/revisions/revision-1/status") {
        patchPayload = JSON.parse(String(init.body)) as Record<string, unknown>;
        return Promise.resolve(jsonResponse(revision, "Status revisi berhasil diperbarui."));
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

describe("RevisionsPanel US-15", () => {
  it("allows a supervisor to complete an awaiting-review revision", async () => {
    render(
      <RevisionsPanel
        role="SUPERVISOR"
        studentId="student-1"
        revisions={[revision]}
        sessions={[session]}
        documents={[]}
        onRefresh={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Catatan tinjauan dosen/), {
      target: { value: "Metodologi sudah sesuai." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tandai selesai" }));

    await waitFor(() => {
      expect(patchPayload).toEqual({
        status: "COMPLETED",
        note: "Metodologi sudah sesuai.",
      });
    });
  });
});
