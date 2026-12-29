# Frontend Audit Evidence - US-11 to US-17

## Audit scope

- Repository: `Desphyr/Sistem-Informasi-Tugas-Akhir-SITA-`
- Base audited: `main` at `089b9645b86ca7c9c97d690931cbf8342bdd1d86`
- Frontend batch implementation: commit `1fb30272556b85ef992454739df73c6f9d855622`
- GitHub Project: `@Desphyr's Sistem Informasi Tugas Akhir (SITA)`, project `#1`
- Project state observed: US-11 to US-16 are in `In Progress`; US-17 and US-18 are in `Backlog`.

## Classification

| US | Classification | Basis |
|---|---|---|
| US-11 | Existing, not fully integrated | Frontend exists in batch commit; PR #43 is test/documentation-only against `main`; CI latest failed |
| US-12 | Existing, not fully integrated | Frontend exists in batch commit; PR #42 test/documentation-only; latest CI success |
| US-13 | Existing, not fully integrated | Frontend exists in batch commit; PR #45 test/documentation-only; latest CI failed |
| US-14 | Existing, not fully integrated | Frontend exists in batch commit; PR #46 test/documentation-only; latest CI failed |
| US-15 | Existing, not fully integrated | Frontend exists in batch commit; PR #47 test/documentation-only; latest CI failed |
| US-16 | Existing, not fully integrated | Frontend exists in batch commit; PR #48 test/documentation-only; latest CI failed |
| US-17 | Existing, not fully integrated | Frontend exists in batch commit; individual PR #49 exists and CI is pending |

The individual PR branches do not contain application-code changes relative to `main`; the application code was included in the earlier batch merge commit `1fb3027`. The PR branches add tests, CI/dependency configuration, README changes, and frontend evidence documents.

## CI evidence

GitHub Actions runs for the individual PR heads were verified:

| PR | Latest observed CI |
|---|---|
| #42 US-12 | Success |
| #43 US-11 | Success after `227f4d4` CI compatibility fix |
| #45 US-13 | Success after `de0c491` CI compatibility fix |
| #46 US-14 | Success after `68d10bc` CI compatibility fix |
| #47 US-15 | Success after `de9f967` CI compatibility fix |
| #48 US-16 | Success after `dad7601` CI compatibility fix |

The earlier US-11 CI failure was caused by `jsdom`/`undici` incompatibility with Node 20. The PR head was updated to Node 22-compatible `jsdom` and CI now passes.

Local repaired validation on 2026-12-29:

- `npm test`: 1 file / 2 tests passed.
- `npm run typecheck`: passed.
- `npm run build`: passed.
- Frontend test dependency aligned to `jsdom` 26.1.0 for Node 20/22 compatibility.

## Remaining Stage A actions requiring GitHub write access

- Add `Frontend Implementation Evidence` comments to Issues #8, #9, #24, #10, #11, #25, and #12.
- Review the project item states after evidence comments are published.
- Update project items only after PR review/merge, not before.

The issue comments have been published. Project write access remains blocked because the Git credential in use lacks `read:project`/`project` scope.
