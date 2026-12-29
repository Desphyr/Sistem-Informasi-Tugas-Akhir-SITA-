import { useCallback, useEffect, useState } from "react";
import { DocumentsCommentsPanel } from "../components/DocumentsCommentsPanel";
import { EmptyState, ErrorBanner, LoadingState, SuccessBanner } from "../components/Feedback";
import { RevisionsPanel } from "../components/RevisionsPanel";
import { apiDownload, apiRequest, requireData } from "../lib/api";
import type { DocumentVersion, RevisionItem, SessionNote } from "../types";

export function StudentDocumentsPage() {
  const [documents, setDocuments] = useState<DocumentVersion[]>([]);
  const [revisions, setRevisions] = useState<RevisionItem[]>([]);
  const [sessions, setSessions] = useState<SessionNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState("");
  const [activeTab, setActiveTab] = useState<"documents" | "revisions">("documents");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [docsResponse, revisionsResponse, sessionsResponse] = await Promise.all([
        apiRequest<DocumentVersion[]>("/api/student/documents"),
        apiRequest<RevisionItem[]>("/api/student/revisions"),
        apiRequest<SessionNote[]>("/api/student/sessions"),
      ]);
      setDocuments(requireData(docsResponse));
      setRevisions(requireData(revisionsResponse));
      setSessions(requireData(sessionsResponse));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Data dokumen dan revisi gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleExportPdf() {
    setExporting(true);
    setError("");
    setExportMessage("");
    try {
      const filename = await apiDownload(
        "/api/student/supervision/logbook-export",
        "sita-logbook.pdf",
      );
      setExportMessage(`Berkas logbook (${filename}) berhasil diunduh.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Ekspor logbook PDF gagal.");
    } finally {
      setExporting(false);
    }
  }

  const openRevisionsCount = revisions.filter((item) => item.status !== "COMPLETED").length;

  return (
    <section>
      <div className="page-heading">
        <div>
          <span className="eyebrow">PORTAL MAHASISWA · SPRINT 4 (US-13 s.d. US-16)</span>
          <h1>Dokumen &amp; revisi tugas akhir</h1>
          <p>Kelola unggahan draf berversi, komentar dosen, status revisi, serta unduh logbook PDF.</p>
        </div>
        <button
          className="button button-secondary"
          type="button"
          disabled={exporting}
          onClick={() => void handleExportPdf()}
        >
          {exporting ? "Menyiapkan PDF..." : "Ekspor logbook PDF"}
        </button>
      </div>

      {error && <ErrorBanner>{error}</ErrorBanner>}
      {exportMessage && <SuccessBanner>{exportMessage}</SuccessBanner>}

      <div className="notice-banner">
        Dokumen kategori <strong>FINAL</strong> dan berkas <strong>sita-logbook.pdf</strong> berfungsi sebagai dokumen pendukung administrasi proposal dan pendaftaran sidang sesuai data terverifikasi di sistem.
      </div>

      <div className="tabs-bar" role="tablist" aria-label="Navigasi dokumen dan revisi">
        <button
          role="tab"
          type="button"
          aria-selected={activeTab === "documents"}
          className={`tab-button${activeTab === "documents" ? " active" : ""}`}
          onClick={() => setActiveTab("documents")}
        >
          Dokumen &amp; Komentar ({documents.length})
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={activeTab === "revisions"}
          className={`tab-button${activeTab === "revisions" ? " active" : ""}`}
          onClick={() => setActiveTab("revisions")}
        >
          Daftar Revisi ({openRevisionsCount} aktif / {revisions.length} total)
        </button>
      </div>

      {loading ? (
        <LoadingState label="Memuat dokumen dan revisi..." />
      ) : error && !documents.length && !revisions.length ? (
        <EmptyState title="Data dokumen tidak tersedia">
          Pastikan Anda sudah memiliki penetapan pembimbing aktif dan koneksi backend berjalan.
        </EmptyState>
      ) : activeTab === "documents" ? (
        <DocumentsCommentsPanel
          role="STUDENT"
          documents={documents}
          sessions={sessions}
          onRefresh={loadData}
        />
      ) : (
        <RevisionsPanel
          role="STUDENT"
          revisions={revisions}
          sessions={sessions}
          documents={documents}
          onRefresh={loadData}
        />
      )}
    </section>
  );
}
