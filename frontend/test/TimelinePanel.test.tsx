import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TimelinePanel } from "../src/components/TimelinePanel";
import type { SupervisionTimeline } from "../src/types";

const timeline: SupervisionTimeline = {
  supervisionId: "supervision-1",
  scope: "STUDENT",
  student: {
    id: "student-1",
    fullName: "Mahasiswa Test",
    identifierNumber: "3012310003",
  },
  supervisor: {
    id: "supervisor-1",
    fullName: "Dosen Test",
    identifierNumber: "198001012020121001",
  },
  thesisTitle: "Sistem Informasi Tugas Akhir",
  progressPercent: 50,
  completedCheckpoints: 2,
  totalCheckpoints: 4,
  activeCheckpoint: "CP-3",
  checkpoints: [
    {
      id: "CP-2",
      title: "Proposal disetujui",
      status: "TERCAPAI",
      blocker: null,
    },
    {
      id: "CP-3",
      title: "Draft tengah disetujui",
      status: "BELUM",
      blocker: "Menunggu verifikasi",
    },
  ],
  latestDocuments: [],
  eligibility: {
    minVerifiedSessions: 8,
    requireLogbookNotes: true,
    totalSessions: 4,
    completedSessions: 4,
    verifiedSessions: 2,
    logbookFilledSessions: 2,
    remainingSessions: 6,
    isQuotaMet: false,
    isLogbookComplete: false,
    eligible: false,
    status: "BELUM_MEMENUHI",
    reasons: ["Belum memenuhi kuota"],
  },
  revisions: [],
  targets: [],
  timeline: [
    {
      id: "activity-1",
      type: "SESSION_RECORDED",
      title: "Sesi bimbingan dicatat",
      status: "MENUNGGU_VERIFIKASI",
      occurredAt: "2026-12-29T10:00:00.000Z",
    },
  ],
};

describe("TimelinePanel", () => {
  it("renders checkpoint progress and timeline activity", () => {
    render(<TimelinePanel timeline={timeline} />);

    expect(
      screen.getByRole("progressbar", { name: "Progres checkpoint tugas akhir" }).getAttribute("aria-valuenow"),
    ).toBe("50");
    expect(screen.getByText("2 / 4 tahap (50%)")).toBeTruthy();
    expect(screen.getByText("Sesi bimbingan dicatat")).toBeTruthy();
  });

  it("renders the empty timeline state", () => {
    render(<TimelinePanel timeline={{ ...timeline, timeline: [] }} />);

    expect(screen.getByText("Belum ada aktivitas tercatat")).toBeTruthy();
  });
});
