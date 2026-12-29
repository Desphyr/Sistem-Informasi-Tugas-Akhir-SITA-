import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSession } from "../auth/SessionContext";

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

  if (!user) return null;
  const currentUser = user;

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
  }, [location.pathname]);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setNavigationOpen(false);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInput.current?.focus();
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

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

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}
