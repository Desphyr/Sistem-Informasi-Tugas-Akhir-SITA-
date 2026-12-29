import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { SupervisorStudentDetailPage } from "../src/pages/SupervisorStudentDetailPage";

const pendingSession = {
  id: "session-1",
  supervisionId: "supervision-1",
  scheduleRequestId: "schedule-1",
  scheduledAt: "2026-12-28T08:00:00.000Z",
  modality: "ONLINE",
  topic: "Review proposal",
  discussionSummary: "Reviewed the research question.",
  supervisorGuidance: "Narrow the research scope.",
  followUp: "Revise chapter one.",
  status: "COMPLETED",
  verificationStatus: "MENUNGGU_VERIFIKASI",
  logbookNotes: "Review complete.",
  isVerified: false,
  submittedById: "student-1",
  submittedAt: "2026-12-28T09:00:00.000Z",
  supervisorFeedback: null,
  verifiedById: null,
  verifiedAt: null,
  createdAt: "2026-12-28T09:00:00.000Z",
};

type Session = Omit<
  typeof pendingSession,
  "verificationStatus" | "supervisorFeedback" | "verifiedById" | "verifiedAt"
> & {
  verificationStatus: string;
  supervisorFeedback: string | null;
  verifiedById: string | null;
  verifiedAt: string | null;
};

const timeline = {
  supervisionId: "supervision-1",
  student: { id: "student-1", fullName: "Ayu Mahasiswa", identifierNumber: null },
  supervisor: { id: "supervisor-1", fullName: "Dosen Pembimbing", identifierNumber: null },
  thesisTitle: "Sistem informasi",
  scope: "TA",
  progressPercent: 0,
  completedCheckpoints: 0,
  totalCheckpoints: 3,
  activeCheckpoint: "Proposal",
  checkpoints: [],
  eligibility: {
    minVerifiedSessions: 2,
    requireLogbookNotes: true,
    totalSessions: 1,
    completedSessions: 1,
    verifiedSessions: 0,
    logbookFilledSessions: 1,
    remainingSessions: 2,
    isQuotaMet: false,
    isLogbookComplete: true,
    eligible: false,
    status: "BELUM_MEMENUHI",
    reasons: ["Kuota sesi belum terpenuhi."],
  },
  revisions: [],
  latestDocuments: [],
  targets: [],
  timeline: [],
};

let currentSession: Session;
let patchPayloads: Record<string, unknown>[];

function jsonResponse(data: unknown, message = "OK"): Response {
  return new Response(JSON.stringify({ statusCode: 200, message, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={["/dashboard/lecturer/students/student-1"]}>
      <Routes>
        <Route
          path="/dashboard/lecturer/students/:studentId"
          element={<SupervisorStudentDetailPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  currentSession = { ...pendingSession };
  patchPayloads = [];
  vi.stubGlobal("fetch", vi.fn().mockImplementation(
    (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      if (init?.method === "PATCH" && path === "/api/lecturer/sessions/session-1/verify") {
        const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
        patchPayloads.push(payload);
        currentSession = {
          ...pendingSession,
          verificationStatus: String(payload.decision),
          supervisorFeedback: String(payload.supervisorFeedback ?? "") || null,
          verifiedById: "supervisor-1",
          verifiedAt: "2026-12-29T05:00:00.000Z",
        };
        return Promise.resolve(jsonResponse(currentSession, "Keputusan verifikasi tersimpan."));
      }
      if (path === "/api/lecturer/students/student-1/timeline") {
        const verified = currentSession.verificationStatus === "TERVERIFIKASI" ? 1 : 0;
        return Promise.resolve(jsonResponse({
          ...timeline,
          eligibility: { ...timeline.eligibility, verifiedSessions: verified },
        }));
      }
      if (path === "/api/lecturer/students/student-1/sessions") {
        return Promise.resolve(jsonResponse([currentSession]));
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

describe("SupervisorStudentDetailPage session review", () => {
  it("requires explanatory feedback before returning a note for correction", async () => {
    renderDetail();
    fireEvent.click(await screen.findByRole("button", { name: "Minta perbaikan" }));

    expect(await screen.findByText(
      "Isi feedback penjelasan saat mengembalikan catatan untuk perbaikan.",
    )).toBeTruthy();
    expect(patchPayloads).toHaveLength(0);

    fireEvent.change(screen.getByLabelText(/Feedback dosen/), {
      target: { value: "  Perjelas metodologi  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Minta perbaikan" }));

    await waitFor(() => {
      expect(patchPayloads).toEqual([{
        decision: "PERLU_PERBAIKAN",
        supervisorFeedback: "Perjelas metodologi",
      }]);
    });
    expect(await screen.findByText("Perjelas metodologi")).toBeTruthy();
    expect(screen.getByText("Keputusan verifikasi tersimpan.")).toBeTruthy();
  });

  it("stores verification and updates the verified-session count", async () => {
    renderDetail();
    fireEvent.click(await screen.findByRole("button", { name: "Verifikasi catatan" }));

    await waitFor(() => {
      expect(patchPayloads).toEqual([{ decision: "TERVERIFIKASI" }]);
    });
    expect(await screen.findByText("Terverifikasi")).toBeTruthy();
    expect(screen.getByText("1 / 2")).toBeTruthy();
  });
});
