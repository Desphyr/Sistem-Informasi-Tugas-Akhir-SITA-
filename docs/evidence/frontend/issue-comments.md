# Draft Frontend Implementation Evidence Comments

The comments below are prepared for publication on the linked issues. They intentionally distinguish the batch implementation commit from the later individual PR branches and do not claim end-to-end completion.

## US-11 - Issue #8

### Frontend Implementation Evidence

- Batch implementation commit: `1fb30272556b85ef992454739df73c6f9d855622`
- Individual PR: `#43`, branch `feat/us-11-session-logbook-frontend`, head `01997322ce27a83b74b05960a15c710909a0fd11`
- Evidence: `docs/evidence/frontend/US-11.md`
- Page: `/dashboard/student/sessions`
- Component/page: `frontend/src/pages/StudentSessionsPage.tsx`
- APIs: `GET /api/student/sessions`, `POST /api/student/sessions`, `PATCH /api/student/sessions/{sessionId}`, `GET /api/student/schedule-requests`
- Test: `frontend/test/StudentSessionsPage.test.tsx`
- Acceptance criteria met in reviewed frontend: required fields, past-date validation, create/resubmit flow, waiting status display, role guard.
- Not yet proven: authenticated live backend E2E, screenshot evidence, and passing latest CI.
- Latest CI: failed before tests ran; build was skipped.

## US-12 - Issue #9

### Frontend Implementation Evidence

- Batch implementation commit: `1fb30272556b85ef992454739df73c6f9d855622`
- Individual PR: `#42`, branch `feat/us-12-session-verification-frontend`, head `ba0302977b03fe8840cb1f1e7f231469c089cf8c`
- Evidence: `docs/evidence/frontend/US-12.md`
- Page: `/dashboard/lecturer/students/:studentId`
- Component/page: `frontend/src/pages/SupervisorStudentDetailPage.tsx`
- APIs: `GET /api/lecturer/students/{studentId}/sessions`, `PATCH /api/lecturer/sessions/{sessionId}/verify`
- Test: `frontend/test/SupervisorStudentDetailPage.test.tsx`
- Acceptance criteria met in reviewed frontend: lecturer decisions, feedback requirement for needs-revision, success/error display.
- Not yet proven: live cross-role authorization and screenshot evidence.
- Latest CI: success.

## US-13 - Issue #24

### Frontend Implementation Evidence

- Batch implementation commit: `1fb30272556b85ef992454739df73c6f9d855622`
- Individual PR: `#45`, branch `feat/us-13-document-comments-frontend`, head `bd356b1fa5b43a2be34e1e3ccc55d7f6599aea75`
- Evidence: `docs/evidence/frontend/US-13.md`
- Pages: student documents and supervisor student detail
- Component: `frontend/src/components/DocumentsCommentsPanel.tsx`
- APIs: `GET /api/documents/{documentId}/comments`, `POST /api/documents/{documentId}/comments`
- Test: `frontend/test/DocumentsCommentsPanel.test.tsx`
- Acceptance criteria met in reviewed frontend: comment/reply payload, parentId/reference support, loading/error/success.
- Not yet proven: live database E2E, cross-role authorization, screenshot evidence.
- Latest CI: failed.

## US-14 - Issue #10

### Frontend Implementation Evidence

- Batch implementation commit: `1fb30272556b85ef992454739df73c6f9d855622`
- Individual PR: `#46`, branch `feat/us-14-document-upload-frontend`, head `fc78cbefcc83795efdb882038ea163add09a43d1`
- Evidence: `docs/evidence/frontend/US-14.md`
- Page: `/dashboard/student/documents`
- Components: `frontend/src/components/DocumentsCommentsPanel.tsx`, `frontend/src/pages/StudentDocumentsPage.tsx`
- APIs: `POST /api/student/documents`, `GET /api/student/documents`, `GET /api/documents/{documentId}/download`
- Test: `frontend/test/DocumentsCommentsPanel.upload.test.tsx`
- Acceptance criteria met in reviewed frontend: PDF/DOCX and 20 MB checks, multipart `documentType`/file/sessionId, download flow.
- Not yet proven: live upload/download/private storage, screenshot evidence.
- Latest CI: failed.

## US-15 - Issue #11

### Frontend Implementation Evidence

- Batch implementation commit: `1fb30272556b85ef992454739df73c6f9d855622`
- Individual PR: `#47`, branch `feat/us-15-revision-state-frontend`, head `d2b9e2379bd2543008a12de5e5583ff58affe999`
- Evidence: `docs/evidence/frontend/US-15.md`
- Pages: student documents and supervisor student detail
- Component: `frontend/src/components/RevisionsPanel.tsx`
- APIs: revision list/create/status endpoints
- Test: `frontend/test/RevisionsPanel.test.tsx`
- Acceptance criteria met in reviewed frontend: category selection, role/status actions, document selection for review, filters and feedback.
- Not yet proven: live state-machine transitions across roles and screenshot evidence.
- Latest CI: failed.

## US-16 - Issue #25

### Frontend Implementation Evidence

- Batch implementation commit: `1fb30272556b85ef992454739df73c6f9d855622`
- Individual PR: `#48`, branch `feat/us-16-logbook-export-frontend`, head `5f7cf5a7372ba201aae7d158ceeb274a90e606ee`
- Evidence: `docs/evidence/frontend/US-16.md`
- Pages: `/dashboard/student` and `/dashboard/student/documents`
- APIs: `GET /api/student/supervision/logbook-export`
- Test: `frontend/test/StudentDocumentsPage.test.tsx`
- Acceptance criteria met in reviewed frontend: export button, busy/error/download flow, filename handling.
- Not yet proven: PDF content/layout inspection, live download, screenshot evidence.
- Latest CI: failed.

## US-17 - Issue #12

### Frontend Implementation Evidence

- Batch implementation commit: `1fb30272556b85ef992454739df73c6f9d855622`
- Individual PR: [#49](https://github.com/Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-/pull/49)
- Evidence: `docs/evidence/frontend/US-17.md`
- Pages: student dashboard and supervisor student detail
- Components: `frontend/src/components/TimelinePanel.tsx`
- APIs: `GET /api/student/supervision/timeline`, `GET /api/lecturer/students/{studentId}/timeline`
- Test: local test file exists, but worktree is corrupt and no individual PR CI run exists.
- Acceptance criteria met in reviewed frontend: progress/checkpoint rendering and chronological activity feed.
- Not yet proven: role-scoped live data, desktop/mobile responsiveness, screenshot evidence, passing CI.
