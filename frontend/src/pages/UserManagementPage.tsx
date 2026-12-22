import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useSession } from "../auth/SessionContext";
import { ErrorBanner, EmptyState, LoadingState, SuccessBanner } from "../components/Feedback";
import { apiRequest, jsonBody, requireData } from "../lib/api";
import type { Pagination, User, UserListResponse, UserRole } from "../types";

function isProtectedDefaultAdmin(user: User): boolean {
  return (
    user.role === "ADMIN" &&
    (user.email.trim().toLowerCase() === "admin@sita.example" ||
      user.identifierNumber?.trim().toUpperCase() === "ADM-001")
  );
}

const PAGE_SIZE = 20;
const roleLabels: Record<UserRole, string> = {
  ADMIN: "Admin",
  SUPERVISOR: "Dosen",
  STUDENT: "Mahasiswa",
};

interface UserDraft {
  fullName: string;
  email: string;
  role: UserRole;
  identifierNumber: string;
  password: string;
  isActive: boolean;
}

const emptyDraft: UserDraft = {
  fullName: "",
  email: "",
  role: "STUDENT",
  identifierNumber: "",
  password: "",
  isActive: true,
};

export function UserManagementPage() {
  const { user: currentUser } = useSession();
  const [searchParams, setSearchParams] = useSearchParams();
  const querySearch = searchParams.get("search") || "";
  const [users, setUsers] = useState<User[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, limit: PAGE_SIZE, offset: 0 });
  const [search, setSearch] = useState(querySearch);
  const [appliedSearch, setAppliedSearch] = useState(querySearch);
  const [role, setRole] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [dialog, setDialog] = useState<User | "new" | null>(null);

  useEffect(() => {
    setSearch(querySearch);
    setAppliedSearch(querySearch);
    setOffset(0);
  }, [querySearch]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
      if (appliedSearch.trim()) params.set("search", appliedSearch.trim());
      if (role) params.set("role", role);
      if (activeFilter) params.set("isActive", activeFilter);
      const response = await apiRequest<UserListResponse>(`/api/admin/users?${params.toString()}`);
      const data = requireData(response);
      setUsers(data.users);
      setPagination(data.pagination);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Daftar pengguna gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }, [activeFilter, appliedSearch, offset, role]);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  function applySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOffset(0);
    setAppliedSearch(search);
    if (search.trim()) setSearchParams({ search: search.trim() });
    else setSearchParams({});
  }

  async function deactivate(user: User) {
    if (!window.confirm(`Nonaktifkan akun ${user.fullName}? Pengguna tidak dapat login setelah akun dinonaktifkan.`)) return;
    setError("");
    setSuccess("");
    try {
      const response = await apiRequest<{ user: User }>(`/api/admin/users/${user.id}`, { method: "DELETE" });
      const data = requireData(response);
      setSuccess(response.message || `Akun ${data.user.fullName} berhasil dinonaktifkan.`);
      await loadUsers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Akun gagal dinonaktifkan.");
    }
  }

  async function saveUser(draft: UserDraft) {
    if (dialog === null) throw new Error("Form pengguna sudah ditutup.");
    setError("");
    setSuccess("");
    const isNew = dialog === "new";
    const body = isNew
      ? {
          fullName: draft.fullName,
          email: draft.email,
          role: draft.role,
          identifierNumber: draft.identifierNumber,
          ...(draft.password ? { password: draft.password } : {}),
        }
      : {
          fullName: draft.fullName,
          email: draft.email,
          role: draft.role,
          identifierNumber: draft.identifierNumber,
          isActive: draft.isActive,
        };
    const path = dialog === "new" ? "/api/admin/users" : `/api/admin/users/${dialog.id}`;
    try {
      const response = await apiRequest<{ user: User }>(path, {
        method: isNew ? "POST" : "PATCH",
        body: jsonBody(body),
      });
      const data = requireData(response);
      setDialog(null);
      setSuccess(response.message || `Akun ${data.user.fullName} berhasil disimpan.`);
      await loadUsers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Data pengguna gagal disimpan.");
    }
  }

  return (
    <section>
      <div className="page-heading">
        <div>
          <span className="eyebrow">ADMINISTRASI</span>
          <h1>Manajemen pengguna</h1>
          <p>Daftar akun admin, dosen pembimbing, dan mahasiswa yang terdaftar.</p>
        </div>
        <button className="button button-primary" onClick={() => { setError(""); setDialog("new"); }} type="button">
          <span aria-hidden="true">＋</span> Tambah pengguna
        </button>
      </div>
      {success && <SuccessBanner>{success}</SuccessBanner>}
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <div className="table-card">
        <div className="table-toolbar">
          <form className="search-form" onSubmit={applySearch}>
            <label className="search-box">
              <span className="search-icon" aria-hidden="true">⌕</span>
              <input aria-label="Cari pengguna" placeholder="Cari nama, email, atau nomor identitas" value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <button className="button button-secondary" type="submit">Cari</button>
          </form>
          <div className="filter-group">
            <label className="sr-only" htmlFor="role-filter">Filter role</label>
            <select id="role-filter" value={role} onChange={(event) => { setRole(event.target.value); setOffset(0); }}>
              <option value="">Semua role</option>
              <option value="ADMIN">Admin</option>
              <option value="SUPERVISOR">Dosen</option>
              <option value="STUDENT">Mahasiswa</option>
            </select>
            <label className="sr-only" htmlFor="status-filter">Filter status akun</label>
            <select id="status-filter" value={activeFilter} onChange={(event) => { setActiveFilter(event.target.value); setOffset(0); }}>
              <option value="">Semua status</option>
              <option value="true">Aktif</option>
              <option value="false">Nonaktif</option>
            </select>
          </div>
        </div>
        {loading ? <LoadingState label="Memuat daftar pengguna..." /> : (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>Pengguna</th><th>Nomor identitas</th><th>Role</th><th>Status</th><th>Dibuat</th><th><span className="sr-only">Aksi</span></th></tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <div className="table-person">
                          <span className="avatar avatar-table">{user.fullName.slice(0, 1).toUpperCase()}</span>
                          <span><strong>{user.fullName}</strong><small>{user.email}</small></span>
                        </div>
                      </td>
                      <td>{user.identifierNumber || <span className="muted">—</span>}</td>
                      <td><span className={`role-pill role-${user.role.toLowerCase()}`}>{roleLabels[user.role]}</span></td>
                      <td><span className={`status-pill ${user.isActive === false ? "status-inactive" : "status-active"}`}><i />{user.isActive === false ? "Nonaktif" : "Aktif"}</span></td>
                      <td>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(user.createdAt))}</td>
                      <td>
                        <div className="row-actions">
                          <button className="text-button" type="button" onClick={() => { setError(""); setDialog(user); }}>Edit</button>
                          {user.isActive !== false && !isProtectedDefaultAdmin(user) && user.id !== currentUser?.id && (
                            <button className="text-button text-danger" type="button" onClick={() => void deactivate(user)}>Nonaktifkan</button>
                          )}
                          {(isProtectedDefaultAdmin(user) || user.id === currentUser?.id) && (
                            <span className="muted">{isProtectedDefaultAdmin(user) ? "Admin utama" : "Akun Anda"}</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!users.length && <EmptyState title="Pengguna tidak ditemukan">Ubah pencarian atau filter untuk melihat hasil lain.</EmptyState>}
            <div className="table-pagination">
              <span>Menampilkan {users.length ? offset + 1 : 0}–{Math.min(offset + users.length, pagination.total)} dari {pagination.total} pengguna</span>
              <div>
                <button className="button button-quiet" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))} type="button">Sebelumnya</button>
                <button className="button button-quiet" disabled={offset + PAGE_SIZE >= pagination.total || loading} onClick={() => setOffset(offset + PAGE_SIZE)} type="button">Berikutnya</button>
              </div>
            </div>
          </>
        )}
      </div>
      {dialog && (
        <UserDialog
          user={dialog === "new" ? null : dialog}
          currentUserId={currentUser?.id}
          error={error}
          onClose={() => setDialog(null)}
          onSave={saveUser}
        />
      )}
    </section>
  );
}

function UserDialog({
  user,
  currentUserId,
  error,
  onClose,
  onSave,
}: {
  user: User | null;
  currentUserId?: string;
  error: string;
  onClose: () => void;
  onSave: (draft: UserDraft) => Promise<void>;
}) {
  const isProtected = Boolean(user && (isProtectedDefaultAdmin(user) || user.id === currentUserId));
  const [draft, setDraft] = useState<UserDraft>(user ? {
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    identifierNumber: user.identifierNumber || "",
    password: "",
    isActive: user.isActive !== false,
  } : emptyDraft);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(draft);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="user-dialog-title">
        <div className="modal-heading">
          <div><span className="eyebrow">{user ? "PERBARUI DATA" : "AKUN BARU"}</span><h2 id="user-dialog-title">{user ? "Edit pengguna" : "Tambah pengguna"}</h2></div>
          <button className="close-button" onClick={onClose} type="button" aria-label="Tutup">×</button>
        </div>
        {error && <ErrorBanner>{error}</ErrorBanner>}
        <form className="form-stack" onSubmit={submit}>
          <label className="field"><span>Nama lengkap</span><input minLength={3} maxLength={120} required value={draft.fullName} onChange={(event) => setDraft({ ...draft, fullName: event.target.value })} /></label>
          <label className="field"><span>Email</span><input type="email" required value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} /></label>
          <div className="form-row">
            <label className="field"><span>Role</span>
              <select disabled={isProtected} value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value as UserRole })}>
                <option value="ADMIN">Admin</option><option value="SUPERVISOR">Dosen</option><option value="STUDENT">Mahasiswa</option>
              </select>
            </label>
            <label className="field"><span>NIM / NIP</span><input minLength={3} required value={draft.identifierNumber} onChange={(event) => setDraft({ ...draft, identifierNumber: event.target.value })} /></label>
          </div>
          {!user && (
            <label className="field"><span>Kata sandi awal <small className="optional">(opsional)</small></span>
              <input minLength={8} type="password" autoComplete="new-password" value={draft.password} onChange={(event) => setDraft({ ...draft, password: event.target.value })} placeholder="Minimal 8 karakter" />
              <small>Kosongkan untuk menggunakan kata sandi awal yang ditetapkan backend.</small>
            </label>
          )}
          {user && (
            <label className="checkbox-field">
              <input
                type="checkbox"
                checked={draft.isActive}
                disabled={isProtected}
                onChange={(event) => setDraft({ ...draft, isActive: event.target.checked })}
              />
              <span>
                Akun aktif
                {isProtected && (
                  <small className="muted"> (Admin utama / akun aktif saat ini tidak dapat dinonaktifkan)</small>
                )}
              </span>
            </label>
          )}
          <div className="modal-actions">
            <button className="button button-secondary" type="button" onClick={onClose}>Batal</button>
            <button className="button button-primary" disabled={saving} type="submit">{saving ? "Menyimpan..." : user ? "Simpan perubahan" : "Buat akun"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
