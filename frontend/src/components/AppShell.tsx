import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSession } from "../auth/SessionContext";
import { EmptyState } from "./Feedback";
import { apiRequest, requireData } from "../lib/api";
import type { SchedulingNotification } from "../types";

const roleTitles = {
  ADMIN: "Administrator",
  SUPERVISOR: "Dosen Pembimbing",
  STUDENT: "Mahasiswa",
} as const;

const dashboardPaths = {
  ADMIN: "/dashboard/admin",
  SUPERVISOR: "/dashboard/lecturer",
  STUDENT: "/dashboard/student",
} as const;

export function AppShell() {
  const { user, signOut } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [search, setSearch] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const [notifications, setNotifications] = useState<SchedulingNotification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState("");
  const [busyNotificationId, setBusyNotificationId] = useState("");
  const [notificationRefresh, setNotificationRefresh] = useState(0);

  if (!user) return null;
  const currentUser = user;
  const canReceiveNotifications =
    currentUser.role === "STUDENT" || currentUser.role === "SUPERVISOR";

  const links = currentUser.role === "ADMIN"
    ? [
        { to: "/dashboard/admin", label: "Ringkasan", icon: "▦", end: true },
        { to: "/dashboard/admin/users", label: "Pengguna", icon: "♙" },
        { to: "/dashboard/admin/supervisions", label: "Penetapan pembimbing", icon: "⌂" },
        { to: "/dashboard/admin/audit", label: "Log aktivitas", icon: "◷" },
      ]
    : currentUser.role === "SUPERVISOR"
      ? [
          { to: dashboardPaths.SUPERVISOR, label: "Beranda", icon: "▦", end: true },
          { to: "/dashboard/lecturer/schedules", label: "Jadwal & target", icon: "◷" },
        ]
      : [
          { to: dashboardPaths.STUDENT, label: "Beranda", icon: "▦", end: true },
          { to: "/dashboard/student/sessions", label: "Bimbingan", icon: "✎" },
          { to: "/dashboard/student/documents", label: "Dokumen & revisi", icon: "▣" },
          { to: "/dashboard/student/schedules", label: "Jadwal & target", icon: "◷" },
        ];

  useEffect(() => {
    setNavigationOpen(false);
    setNotificationsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setNavigationOpen(false);
        setNotificationsOpen(false);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInput.current?.focus();
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  useEffect(() => {
    if (!canReceiveNotifications) return;
    let active = true;
    setNotificationsLoading(true);
    setNotificationsError("");
    apiRequest<SchedulingNotification[]>("/api/notifications")
      .then(requireData)
      .then((items) => {
        if (active) setNotifications(items);
      })
      .catch((cause: unknown) => {
        if (active) {
          setNotificationsError(
            cause instanceof Error ? cause.message : "Notifikasi gagal dimuat.",
          );
        }
      })
      .finally(() => {
        if (active) setNotificationsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canReceiveNotifications, notificationRefresh]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = search.trim();
    if (currentUser.role === "ADMIN" && term) {
      navigate(`/dashboard/admin/users?search=${encodeURIComponent(term)}`);
    }
  }

  async function handleSignOut() {
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Logout gagal.";
      navigate("/login", {
        replace: true,
        state: { notice: `Token lokal telah dihapus, tetapi server logout merespons error: ${message}` },
      });
    }
  }

  async function handleMarkNotificationRead(id: string) {
    setBusyNotificationId(id);
    setNotificationsError("");
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: "PATCH" });
      setNotifications((current) => current.filter((item) => item.id !== id));
    } catch (cause) {
      setNotificationsError(
        cause instanceof Error ? cause.message : "Notifikasi gagal ditandai dibaca.",
      );
    } finally {
      setBusyNotificationId("");
    }
  }

  return (
    <div className="app-shell">
      <button
        className={`drawer-backdrop${navigationOpen ? " visible" : ""}`}
        type="button"
        aria-label="Tutup menu navigasi"
        tabIndex={navigationOpen ? 0 : -1}
        onClick={() => setNavigationOpen(false)}
      />
      <aside className={`sidebar${navigationOpen ? " open" : ""}`} id="main-navigation">
        <div className="drawer-heading">
          <NavLink className="brand" to={dashboardPaths[currentUser.role]}>
            <span className="brand-mark">S</span>
            <span><strong>SITA</strong><small>Sistem Informasi Tugas Akhir</small></span>
          </NavLink>
          <button className="close-button drawer-close" onClick={() => setNavigationOpen(false)} type="button" aria-label="Tutup menu">×</button>
        </div>
        <div className="nav-caption">MENU UTAMA</div>
        <nav className="side-nav" aria-label="Navigasi utama">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={"end" in link ? link.end : false}
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              <span className="nav-icon" aria-hidden="true">{link.icon}</span>
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="profile-mini">
            <span className="avatar">{getInitials(currentUser.fullName)}</span>
            <span className="profile-copy">
              <strong>{currentUser.fullName}</strong>
              <small>{roleTitles[currentUser.role]}</small>
            </span>
          </div>
          <button className="signout-button" onClick={handleSignOut} type="button">
            <span aria-hidden="true">↪</span> Keluar
          </button>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <button
            className="menu-toggle"
            type="button"
            aria-label={navigationOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={navigationOpen}
            aria-controls="main-navigation"
            onClick={() => setNavigationOpen(!navigationOpen)}
          >
            <span aria-hidden="true">☰</span>
          </button>
          {currentUser.role === "ADMIN" ? (
            <form className="global-search" onSubmit={submitSearch} role="search">
              <span aria-hidden="true">⌕</span>
              <input
                ref={searchInput}
                aria-label="Cari pengguna"
                placeholder="Cari nama, email, atau nomor identitas..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <kbd>⌘ K</kbd>
            </form>
          ) : <div className="topbar-spacer" />}
          <div className="topbar-actions">
            {canReceiveNotifications && (
              <div className="notification-menu">
                <button
                  className="notification-trigger"
                  type="button"
                  aria-label={`Notifikasi, ${notifications.length} belum dibaca`}
                  aria-expanded={notificationsOpen}
                  aria-controls="active-notifications"
                  onClick={() => {
                    setNotificationsOpen((open) => !open);
                    if (!notificationsOpen) {
                      setNotificationRefresh((current) => current + 1);
                    }
                  }}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                    <path d="M10 21h4" />
                  </svg>
                  {notifications.length > 0 && (
                    <span className="notification-badge">{notifications.length}</span>
                  )}
                </button>
                {notificationsOpen && (
                  <section
                    className="notification-panel"
                    id="active-notifications"
                    aria-label="Notifikasi aktif"
                  >
                    <div className="notification-panel-heading">
                      <h2>Notifikasi aktif</h2>
                      <button
                        type="button"
                        className="notification-close"
                        aria-label="Tutup notifikasi"
                        onClick={() => setNotificationsOpen(false)}
                      >
                        ×
                      </button>
                    </div>
                    {notificationsError ? (
                      <div className="notification-error" role="alert">
                        <p>{notificationsError}</p>
                        <button
                          type="button"
                          className="button button-quiet"
                          onClick={() => setNotificationRefresh((current) => current + 1)}
                        >
                          Coba lagi
                        </button>
                      </div>
                    ) : notificationsLoading ? (
                      <p className="notification-message" role="status">Memuat notifikasi...</p>
                    ) : notifications.length === 0 ? (
                      <EmptyState title="Belum ada pengingat aktif">
                        Pengingat jadwal dan target akan tampil di sini.
                      </EmptyState>
                    ) : (
                      <div className="notification-list">
                        {notifications.map((item) => (
                          <article className="notification-item" key={item.id}>
                            <strong>{item.title}</strong>
                            <p>{item.message}</p>
                            <small>{formatNotificationDate(item.availableAt)}</small>
                            <button
                              className="button button-quiet"
                              type="button"
                              disabled={Boolean(busyNotificationId)}
                              onClick={() => void handleMarkNotificationRead(item.id)}
                            >
                              {busyNotificationId === item.id ? "Menyimpan..." : "Sudah dibaca"}
                            </button>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>
                )}
              </div>
            )}
            <span className="role-indicator">{roleTitles[currentUser.role]}</span>
            <span className="avatar header-avatar" aria-label={currentUser.fullName}>{getInitials(currentUser.fullName)}</span>
          </div>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
        <footer className="site-footer">SITA · Sistem Informasi Tugas Akhir</footer>
      </div>
    </div>
  );
}

function formatNotificationDate(value: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}
