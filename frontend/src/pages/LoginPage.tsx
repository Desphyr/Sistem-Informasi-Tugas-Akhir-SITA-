import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { useSession } from "../auth/SessionContext";
import { ApiError } from "../lib/api";
import { ErrorBanner } from "../components/Feedback";

export function LoginPage() {
  const { user, targetDashboard, signIn, loading } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const state: unknown = location.state;
    if (state && typeof state === "object" && "notice" in state && typeof state.notice === "string") {
      setNotice(state.notice);
    }
  }, [location.state]);

  if (loading) return <div className="center-screen"><span className="spinner" /></div>;
  if (user && targetDashboard) return <Navigate to={targetDashboard} replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const destination = await signIn(email, password);
      navigate(destination, { replace: true });
    } catch (cause) {
      setError(cause instanceof ApiError
        ? cause.message
        : cause instanceof Error
          ? cause.message
          : "Login gagal. Periksa kembali kredensial Anda.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-story">
        <div className="login-brand"><span className="brand-mark">S</span><strong>SITA</strong></div>
        <div className="story-content">
          <span className="eyebrow eyebrow-light">SISTEM INFORMASI TUGAS AKHIR</span>
          <h1>Langkah besar<br />dimulai dari<br /><em>bimbingan yang baik.</em></h1>
          <p>Ruang kerja terpadu untuk mengelola perjalanan tugas akhir, dari penetapan pembimbing hingga proses bimbingan.</p>
        </div>
        <div className="story-footer">Portal akademik · Universitas</div>
      </section>
      <section className="login-panel">
        <div className="login-form-wrap">
          <div className="mobile-login-brand"><span className="brand-mark">S</span><strong>SITA</strong></div>
          <span className="eyebrow">SELAMAT DATANG KEMBALI</span>
          <h2>Masuk ke akun Anda</h2>
          <p className="muted login-intro">Gunakan email atau NIM/NIP dan kata sandi yang terdaftar untuk melanjutkan.</p>
          {(error || notice) && <ErrorBanner>{error || notice}</ErrorBanner>}
          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="field">
              <span>Email atau NIM/NIP</span>
              <input
                autoComplete="username"
                autoFocus
                type="text"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="nama@universitas.ac.id atau NIM/NIP"
                required
              />
            </label>
            <label className="field">
              <span>Kata sandi</span>
              <input
                autoComplete="current-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Masukkan kata sandi"
                required
              />
            </label>
            <button className="button button-primary button-wide login-submit" disabled={submitting} type="submit">
              {submitting ? "Memverifikasi..." : "Masuk ke SITA"}
              {!submitting && <span aria-hidden="true">→</span>}
            </button>
          </form>
          <div className="login-footnote">
            <span className="lock-symbol" aria-hidden="true">◆</span>
            Sesi Anda dilindungi dengan autentikasi aman.
          </div>
        </div>
      </section>
    </main>
  );
}
