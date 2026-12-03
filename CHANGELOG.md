# Zunme AI — Changelog

## 2026-12-03 — Combined Batch 1–3 Integration Audit & Security Fixes

### Security & Defect Fixes Applied
- **Folder Ownership (`libraryController.js`):** Enforced `library_folders` ownership (`WHERE id = ? AND user_id = ?`) on both `POST /api/library` and `PATCH /api/library/:id` (`404` on cross-user `folderId`).
- **Plain-Text Library Update Fix (`libraryController.js`):** Scoped chart JSON validation in `PATCH /api/library/:id` strictly to `content_type === 'CHART'` so plain `TEXT` items update cleanly.
- **Generated Image Sidecar Ownership (`imageController.js`, `libraryController.js`):** Wrote server-only `.meta.json` sidecars on `POST /api/images/generate`, checked `.meta.json` first in `serveFile` (falling back to exact `JSON_EXTRACT` without `LIKE` wildcards), and stripped client-supplied `filename`/`promptId` on `POST`/`PATCH /api/library` for `IMAGE` items.
- **Image Object URL Cleanup (`ImageStudio.tsx`):** Added `URL.revokeObjectURL` cleanup on unmount.
- **Saved Spreadsheets Reopen (`DataSpreadsheetsPage.tsx`):** Added a `Saved Spreadsheets` selector strip to reload persisted `SPREADSHEET` CSVs from `library_items`.
- **Combined Verification:** `tsc && vite build` passed (`0` errors); `10/10` security/ownership/CRM/Charts audit checks passed; leftover test DB records cleaned (`0` remaining).

---

## 2026-12-03 — Batch 3: AI Creation Tools Connectivity

### Completed & Verified
- **Custom AI Agents (`CustomAgentsPage.tsx`):** Persisted custom agents in MySQL `library_items` (`contentType: 'AGENT'`) with delete support; replaced `setTimeout` playground mock with `aiService.generateCompletion` (`/api/ai/generate`) and honest unavailable errors.
- **Coding Studio (`CodingDevStudioPage.tsx`):** Replaced `setTimeout` Codex & Debugger mocks with `aiService.generateCompletion`; wired tab-aware Save to Library (`library_items`) with no backend code execution.
- **MVP Builder (`MVPPlatformsWorkspacePage.tsx`):** Replaced `setTimeout` preset-copy mock across all 8 platforms with `aiService.generateCompletion` and real `saveToLibrary` persistence.
- **Multi-Modal Studio & Image Security (`apiRouter.js`, `imageController.js`, `apiClient.ts`, `ImageStudio.tsx`, `VideoScriptStudio.tsx`, `AnimationCharacterStudio.tsx`):** Protected `GET /api/images/file/:filename` with `requireAuth` + `library_items` (`IMAGE`) ownership check (`404` cross-user); wired `ImageStudio` to `/images/health`, `/images/generate`, and authenticated blob fetch; wired `VideoScriptStudio` and `AnimationCharacterStudio` to `aiService.generateCompletion` and honest rendering/Store notices.
- **Data & Spreadsheets (`DataSpreadsheetsPage.tsx`, `SpreadsheetStudio.tsx`):** Implemented real CSV parsing in `SpreadsheetStudio`, deterministic data cleaning in `DataSpreadsheetsPage`, `Save Dataset` (`contentType: 'SPREADSHEET'`), and real `aiService.generateCompletion` analysis.
- **Verification:** `tsc && vite build` passed (`0` errors); `14/14` Batch 3 API/DB checks passed (including `/api/images/file/:filename` `401` unauth, `200` owner, `404` cross-user); `9/9` headless browser checks passed across Custom Agents persistence, Coding Studio, all 8 MVP tabs, Multi-Modal tabs, Spreadsheets cleaning, and Batch 1/2 regressions.

---

## 2026-12-03 — Batch 2: Core AI Workspace Connectivity

### Completed & Verified
- **AI Chat & Conversation History (`AppContext.tsx`, `apiClient.ts`, `UserHistoryPage.tsx`):** Removed dummy `INITIAL_CONVERSATIONS` / `INITIAL_MESSAGES` seed data for guests and sign-out; added `apiClient.renameConversation` (`PATCH /api/conversations/:id`) and wired `UserHistoryPage` rename/delete/search persistence across reload.
- **AI Search (`apiClient.ts`, `types/index.ts`, `AppContext.tsx`, `SearchPage.tsx`):** Replaced `setTimeout` mock search and fabricated citations with `GET /api/search`; added `getSearchHistory`, `deleteSearchHistoryItem`, and `clearSearchHistory` client methods; rendered real workspace conversation/message matches, error states, and honest empty-sources notice when Tavily is unconfigured.
- **AI Content Builders (`AppContext.tsx`, `UserContentBuildersPage.tsx`):** Replaced `setTimeout` + `generateSimulatedStudioCopy` with `aiService.generateCompletion` (`POST /api/ai/generate`); added `Regenerate`, `Export (.md)`, and error state alongside `Copy`, `Save` (to Batch 1 MySQL Library), and `Canvas`.
- **AI Memory, AI Gateway & Knowledge Base Audit/Verification:** Verified `/api/memory` CRUD + cross-user isolation (`user_memories`) and `AdvancedMemoryService` integration in `MessageController`; verified `/api/models` and `/api/gateway/*` (`products`, `tools`, `queue/status`); verified `/api/knowledge/*` (`softwares`, `documents` CRUD).
- **Verification:** `tsc && vite build` passed (`0` errors); `27/27` Batch 2 API/DB checks passed; headless browser checks passed for guest dummy-history removal, `UserHistoryPage` rename/reload/delete, `SearchPage` real API rendering without fake citations, `UserContentBuildersPage` render, and Batch 1 CRM/Library regressions.
- **External Service Blockers:** Remote Ollama (`OLLAMA_BASE_URL`) timed out / unreachable locally (`available: false`), Tavily web search is unconfigured, and Redis/Qdrant are disabled/not running locally.

---

## 2026-12-03 — Batch 1: Foundation Connectivity Implementation

### Completed & Verified
- **Auth Loading Race (`AppShell.tsx`):** Added `isAuthLoading` guard before protected-route redirects; verified direct full-page load and refresh of `/business/crm` while authenticated.
- **Forgot Password Audit (`ForgotPasswordPage.tsx`):** Replaced fake `setTimeout` inbox-success simulation with an honest unavailable notice (blocked on missing `/api/auth/forgot-password` and SMTP infrastructure).
- **User Profile & Password (`authService.js`, `authController.js`, `apiRouter.js`, `apiClient.ts`, `AppContext.tsx`, `SettingsPage.tsx`):** Added `PATCH /api/auth/profile` (`users.name`) and `POST /api/auth/change-password` (`users.password_hash`); wired `SettingsPage` forms with reload persistence.
- **Notifications (`NotificationBell.tsx`, `apiClient.ts`):** Removed hardcoded notification arrays; wired `/api/notifications/*` (`notifications` table) with unread count, mark read, mark all read, delete, clear all, loading, empty, error, and guest states.
- **Library & Folders (`LibraryPage.tsx`, `AppContext.tsx`, `apiClient.ts`, `libraryController.js`):** Removed `INITIAL_LIBRARY_ITEMS` mock fallback; wired `library_items` and `library_folders` (`list`, `create`, `update`/rename/move, `delete`), search/sort/folder filters, `folderId: null` unfiling, `affectedRows` fix, and `CHART`/`OFFICE` deletion warning.
- **Attachments (`apiClient.ts`, Backend):** Added `fetchAttachmentBlob` helper; verified upload, owner download, `404` cross-user isolation, and delete.
- **Verification:** `tsc && vite build` passed (`0` errors); `21/21` Batch 1 API/DB checks passed; headless browser verification passed across all 6 one-click demo logins + reload, `/business/crm` direct URL + refresh, `SettingsPage` persistence, `NotificationBell` real API state, `LibraryPage` CRUD/search/`CHART` warning, `ForgotPasswordPage` notice, and `/user/charts` smoke check.

---

## 2026-12-03 — Security Hardening Baseline (`429385c` / `048abc8`) & Master Connectivity Documentation

### Completed & Verified
- **Git Security Baseline (`048abc8`, merged via `429385c` into `feature/connectivity-foundation`):**
  - **SEC-01 (JWT Security):** Removed hardcoded JWT secret fallback; added `JWT_SECRET` in `.env` + startup validation; enforced `HS256`/`JWT` header, `crypto.timingSafeEqual`, claim/exp checks, and `401` on invalid Bearer tokens.
  - **SEC-02 (Demo Auth Gating):** Gated `POST /api/auth/persona-login` behind `NODE_ENV !== 'production'` and `ENABLE_DEMO_PERSONA_LOGIN === 'true'`; enforced server-controlled `personaMap` + DB role match; preserved all 6 one-click dashboard logins (`LoginPage.tsx` UI untouched).
  - **SEC-03 (Guest Session Isolation):** Removed `X-User-Id` trust; issued HMAC-signed `guest_<24-hex>` sessions (`zunme_guest_sid` cookie + `X-Guest-Session` header).
  - **SEC-04 & SEC-05 (Private APIs & Admin RBAC):** Enforced `requireAuth` across private workspace routes, added ownership check on `PATCH /api/warehouse/templates/:id`, protected `GET /api/admin/metrics`, `GET /api/admin/settings/:key`, `GET /api/admin/plans`, and `GET /api/health/benchmark`, and restricted role/Super Admin edits to `SUPER_ADMIN`.
  - **SEC-06 (SSRF Protection):** Hardened `POST /api/seo/crawl` with HTTP/HTTPS-only check, credential rejection, IPv4/IPv6 private/loopback/metadata blocking, DNS `all: true` validation, pinned-IP outbound requests, manual redirect limits (`<= 3`), `6500ms` timeout, and `2 MB` body cap.
  - **SEC-07 (Authoritative DB Roles):** Applied migration `009_users_role_column.sql` (`users.role ENUM('USER','ADMIN','SUPER_ADMIN')`) with safe backfill for `usr_admin` and `usr_superadmin`; enforced `Suspended` (`403`) and `role='USER'` on registration.
  - **SEC-08 & SEC-09 (Env & Repo Hygiene):** Removed hardcoded `159.198.65.194` Ollama IP from active backend source; preserved `OLLAMA_BASE_URL` in `.env`; updated `.gitignore`; **untracked all `20` obsolete `ai-jonny-backend/backup_step*_checkpoint/` files from Git (`NONE_TRACKED`)**.
- **Documentation:** Created and corrected `PROJECT_ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_CONTRACT.md`, `MODULE_CONNECTIVITY.md`, `DEVELOPMENT_RULES.md`, `AGENTS.md`, and `CHANGELOG.md`.

### Prior Completed Modules (Preserved, Baseline `971f61f`)
- **EgoLytics BFOV Charts (Phases 1–7):** Visual editor, templates, PNG/SVG/PDF/JSON exports, MySQL `library_items` (`CHART`) CRUD, Admin controls (`AdminAIToolsPage`).
- **CRM nErgy (Steps 1–5):** Contacts, Partners, 8-stage Deals Pipeline, Communication History, Projects & Tasks, Bestie AI Copilot, Admin telemetry (`AdminIntegrationsPage`), Super Admin module toggle (`SuperAdminSettingsPage`).

### Excluded / Separately Assigned
- **Word Processor (`DocumentCanvas.tsx`):** Separately assigned to another developer and excluded from our connectivity implementation.

### Pending Work & Unresolved Security / Reliability Limitations
- **Batches 2–7:** Planned in `MODULE_CONNECTIVITY.md` (existing backend controllers/tables alone do not indicate runtime frontend connectivity).
- **Unresolved Limitations:**
  1. **Remote Demo Environment Isolation:** Remote passwordless demo hosting is **not approved** until demo data and privileged demo accounts are isolated from real customer data.
  2. **Role Migration Backfill Safety:** `009_users_role_column.sql` safely backfilled only `usr_admin` and `usr_superadmin`; any future environment must audit `users.plan_badge`/emails before applying.
  3. **Generated Image Access:** `/api/images/file/:filename` is now protected by `requireAuth` and `library_items` (`IMAGE`) ownership verification (resolved in Batch 3).
  4. **Guest Record Growth:** Ephemeral `guest_<hex>` rows in `users` (`plan_badge='Guest'`) accumulate without a scheduled TTL cleanup job.
  5. **Forgot Password Email Recovery:** `/forgot-password` has no backend endpoint or SMTP email reset infrastructure (`BLOCKED`).
  6. **External AI Availability:** `reliabilityAndSecurity.test.js` Flow 5 timed out (`35.5s`) when remote Ollama/RAG was unreachable; live Ollama/Tavily/ComfyUI inference remains unverified locally.
