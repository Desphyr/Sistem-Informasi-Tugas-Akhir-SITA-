import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "../src/components/AppShell";
import type { User } from "../src/types";

const { mockUseSession } = vi.hoisted(() => ({
  mockUseSession: vi.fn(),
}));

vi.mock("../src/auth/SessionContext", () => ({
  useSession: mockUseSession,
}));

const student: User = {
  id: "student-1",
  fullName: "Ayu Mahasiswa",
  email: "ayu@example.test",
  role: "STUDENT",
  createdAt: "2025-01-01T00:00:00.000Z",
};

const admin: User = { ...student, role: "ADMIN" };

const notification = {
  id: "notice-1",
  userId: student.id,
  targetDateId: "target-1",
  type: "TARGET_REMINDER",
  title: "Pengingat target",
  message: "Target proposal mendekat.",
  relatedId: "target-1",
  availableAt: "2025-02-01T12:00:00.000Z",
  readAt: null,
  createdAt: "2025-02-01T11:00:00.000Z",
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify({ statusCode: status, data }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderShell(path: string) {
  const dashboardPath = path;
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={dashboardPath} element={<AppShell />}>
          <Route index element={<div>Dashboard</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockUseSession.mockReturnValue({
    user: student,
    signOut: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("AppShell notifications", () => {
  it("loads an active reminder and marks it as read", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      if (String(input) === "/api/notifications") {
        return Promise.resolve(jsonResponse([notification]));
      }
      return Promise.resolve(jsonResponse(null));
    });
    vi.stubGlobal("fetch", fetchMock);

    renderShell("/dashboard/student");
    fireEvent.click(screen.getByRole("button", { name: /notifikasi/i }));

    expect(await screen.findByText("Pengingat target")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sudah dibaca" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/notifications/notice-1/read",
        expect.objectContaining({ method: "PATCH" }),
      );
      expect(screen.queryByText("Pengingat target")).toBeNull();
    });
    expect(screen.getByText("Belum ada pengingat aktif")).toBeTruthy();
  });

  it("shows a clear error and retry action when loading fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() =>
      Promise.resolve(new Response(JSON.stringify({ message: "Backend tidak tersedia." }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      })),
    ));

    renderShell("/dashboard/student");
    fireEvent.click(screen.getByRole("button", { name: /notifikasi/i }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText("Backend tidak tersedia.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeTruthy();
  });

  it("shows a loading state before rendering an empty result", async () => {
    let resolveFetch: (response: Response) => void = () => {};
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    })));

    renderShell("/dashboard/student");
    fireEvent.click(screen.getByRole("button", { name: /notifikasi/i }));

    expect(screen.getByRole("status").textContent).toContain("Memuat notifikasi");
    resolveFetch(jsonResponse([]));
    expect(await screen.findByText("Belum ada pengingat aktif")).toBeTruthy();
  });

  it("does not show notifications to administrators", () => {
    mockUseSession.mockReturnValue({ user: admin, signOut: vi.fn() });
    vi.stubGlobal("fetch", vi.fn());

    renderShell("/dashboard/admin");

    expect(screen.queryByRole("button", { name: /notifikasi/i })).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
