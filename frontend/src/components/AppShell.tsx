import { NavLink, Outlet, useNavigate } from "react-router-dom";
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

  if (!user) return null;

  const links = user.role === "ADMIN"
    ? [
        { to: "/dashboard/admin", label: "Ringkasan", end: true },
        { to: "/dashboard/admin/users", label: "Manajemen pengguna" },
        { to: "/dashboard/admin/supervisions", label: "Dosen pembimbing" },
        { to: "/dashboard/admin/audit", label: "Audit log" },
      ]
    : [{ to: dashboardPaths[user.role], label: "Beranda", end: true }];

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
      <aside className="sidebar">
        <NavLink className="brand" to={dashboardPaths[user.role]}>
          <span className="brand-mark">S</span>
          <span><strong>SITA</strong><small>Portal Tugas Akhir</small></span>
        </NavLink>
        <div className="nav-caption">MENU UTAMA</div>
        <nav className="side-nav" aria-label="Navigasi utama">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={"end" in link ? link.end : false}
              className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
            >
              <span className="nav-dot" aria-hidden="true" />
              {link.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="profile-mini">
            <span className="avatar">{user.fullName.slice(0, 1).toUpperCase()}</span>
            <span className="profile-copy">
              <strong>{user.fullName}</strong>
              <small>{roleTitles[user.role]}</small>
            </span>
          </div>
          <button className="signout-button" onClick={handleSignOut} type="button">
            <span aria-hidden="true">↪</span> Keluar
          </button>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div>
            <span className="topbar-eyebrow">SISTEM INFORMASI TUGAS AKHIR</span>
            <span className="topbar-role">{roleTitles[user.role]}</span>
          </div>
          <div className="topbar-user">
            <span className="status-dot" /> Sesi aktif
            <span className="avatar avatar-small">{user.fullName.slice(0, 1).toUpperCase()}</span>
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
