import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StudentSessionsPage } from "../src/pages/StudentSessionsPage";

const createdSession = {
  id: "session-1",
  supervisionId: "supervision-1",
  scheduleRequestId: null,
  scheduledAt: "2026-12-29T05:00:00.000Z",
  modality: "OFFLINE" as const,
  topic: "Review proposal",
  discussionSummary: "We reviewed the research question.",
  supervisorGuidance: "Narrow the research scope.",
  followUp: "Revise chapter one.",
  status: "COMPLETED" as const,
  verificationStatus: "MENUNGGU_VERIFIKASI" as const,
  logbookNotes: "Review complete.",
  isVerified: false,
  submittedById: "student-1",
  submittedAt: "2026-12-29T05:10:00.000Z",
  supervisorFeedback: null,
  verifiedById: null,
  verifiedAt: null,
  createdAt: "2026-12-29T05:10:00.000Z",
};

function jsonResponse(data: unknown, message = "OK"): Response {
  return new Response(JSON.stringify({ statusCode: 200, message, data }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function toLocalDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fillSessionForm() {
  const date = new Date(Date.now() - 60 * 60 * 1000);
  date.setSeconds(0, 0);
  fireEvent.change(screen.getByLabelText("Waktu pelaksanaan bimbingan"), {
    target: { value: toLocalDateTime(date) },
  });
  fireEvent.change(screen.getByLabelText(/Topik bimbingan/), {
    target: { value: "Review proposal" },
  });
  fireEvent.change(screen.getByLabelText("Hasil diskusi"), {
    target: { value: "We reviewed the research question." },
  });
  fireEvent.change(screen.getByLabelText("Catatan arahan dosen"), {
    target: { value: "Narrow the research scope." },
  });
  fireEvent.change(screen.getByLabelText("Rencana tindak lanjut"), {
    target: { value: "Revise chapter one." },
  });
  return date;
}

beforeEach(() => {
  let submitted = false;
  vi.stubGlobal("fetch", vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input);
    if (path === "/api/student/sessions" && init?.method === "POST") {
      submitted = true;
      return Promise.resolve(jsonResponse(createdSession, "Catatan bimbingan menunggu verifikasi."));
    }
    if (path === "/api/student/sessions") {
      return Promise.resolve(jsonResponse(submitted ? [createdSession] : []));
    }
    if (path === "/api/student/schedule-requests") {
      return Promise.resolve(jsonResponse([{
        id: "schedule-1",
        startsAt: "2026-12-28T08:00:00.000Z",
        endsAt: "2026-12-28T09:00:00.000Z",
        topic: "Bimbingan proposal",
        status: "APPROVED",
      }]));
    }
    return Promise.resolve(jsonResponse([]));
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("StudentSessionsPage", () => {
  it("submits a completed ad-hoc session with all required logbook fields", async () => {
    render(<StudentSessionsPage />);

    expect(await screen.findByRole("option", {
      name: "Sesi langsung / tanpa jadwal pengajuan (ad-hoc)",
    })).toBeTruthy();
    expect(screen.getByRole("option", { name: /Bimbingan proposal/ })).toBeTruthy();

    const sessionDate = fillSessionForm();
    fireEvent.click(screen.getByRole("button", { name: "Kirim catatan bimbingan" }));

    await waitFor(() => {
      const postCall = vi.mocked(fetch).mock.calls.find(
        ([path, init]) => String(path) === "/api/student/sessions" && init?.method === "POST",
      );
      expect(postCall).toBeTruthy();
      const payload = JSON.parse(String(postCall?.[1]?.body)) as Record<string, unknown>;
      expect(payload).toEqual({
        scheduledAt: sessionDate.toISOString(),
        modality: "OFFLINE",
        topic: "Review proposal",
        discussionSummary: "We reviewed the research question.",
        supervisorGuidance: "Narrow the research scope.",
        followUp: "Revise chapter one.",
      });
    });
    expect(await screen.findByText("Catatan bimbingan menunggu verifikasi.")).toBeTruthy();
    expect(await screen.findByText("Menunggu verifikasi")).toBeTruthy();
  });

  it("rejects a future session date before calling the API", async () => {
    render(<StudentSessionsPage />);
    fillSessionForm();
    fireEvent.change(screen.getByLabelText("Waktu pelaksanaan bimbingan"), {
      target: { value: toLocalDateTime(new Date(Date.now() + 60 * 60 * 1000)) },
    });
    fireEvent.click(screen.getByRole("button", { name: "Kirim catatan bimbingan" }));

    expect(await screen.findByText("Waktu pelaksanaan bimbingan tidak boleh di masa depan.")).toBeTruthy();
    expect(fetch).not.toHaveBeenCalledWith(
      "/api/student/sessions",
      expect.objectContaining({ method: "POST" }),
    );
  });
});
