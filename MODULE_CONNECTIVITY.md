# Zunme AI — Module Connectivity Matrix & Implementation Batches

**Last Updated:** 2026-12-03  
**Classifications:** `CONNECTED` | `PARTIAL` | `DISCONNECTED` | `BLOCKED` | `UNVERIFIED` | `EXCLUDED (SEPARATELY ASSIGNED)`  
**Verification Standard:** Backend endpoint or DB table existence alone does **not** prove connectivity. Source-verified and runtime-verified statuses are tracked separately.

---

## 1. Complete Module & Submodule Connectivity Matrix

| Dashboard | Module / Submodule | UI Status | API / Client Status | Backend & DB Status | Source-Verified vs. Runtime-Verified | Overall Status | Exact Gap / Notes |
|---|---|---|---|---|---|---|---|
| Auth | Login, Register, Logout, `/auth/me` | Complete | Connected (`apiClient`) | `users` (`role` col) | Runtime-verified (API + Browser) | **CONNECTED** | None |
| Auth | 6-Dashboard One-Click Demo Login | Complete | Connected (`personaLogin`) | `users` (DB role match) | Runtime-verified (6/6 Browser) | **CONNECTED** | Remote demo hosting **BLOCKED** until isolated demo DB is provisioned |
| Auth | Forgot Password (`/forgot-password`) | UI Only | Honest Notice (`BLOCKED`) | No backend reset API / SMTP | Runtime-verified (Browser) | **BLOCKED** | Fake `setTimeout` removed; blocked on `/api/auth/forgot-password` & email flow |
| Shared | Guest Sessions (`guest_*`) | Complete | Cookie + `X-Guest-Session` | `users` (`guest_*`) | Runtime-verified (Browser + API) | **CONNECTED** | `guest_*` rows grow without TTL cleanup |
| Shared | Public Showcase & Legal (`/`, `/advertising`, `/business/solutions`, `/studio`, `/library`, `/make-ai-work`, `/terms`, `/privacy`, `/contact`, `/settings`, `/creator/:creatorId`) | Complete | Static / Public | N/A | Source-verified | **CONNECTED** | Static/public informational routes (`SearchSettingsPage` uses `localStorage`) |
| User | User Home (`/user/home`) | Complete | Partial (links/stats) | `AppContext` | Runtime-verified navigation | **PARTIAL** | Uses `AppContext` state |
| User | AI Chat & Conversations (`/user/chat`) | Complete | Connected (`apiClient`) | `conversations`, `messages` | UI/DB runtime-verified; live Ollama **UNVERIFIED** | **PARTIAL** | Live Ollama inference unverified locally |
| User | Conversation History (`/user/history`) | Complete | Connected (`apiClient`, `AppContext`) | `conversations` | Runtime-verified (API + Browser) | **CONNECTED** | Dummy `INITIAL_CONVERSATIONS` removed; `renameConversation` wired to `PATCH /api/conversations/:id`; delete & search verified |
| User | File Attachments | Complete | Connected (`apiClient`) | `attachments` + disk | Runtime-verified (`401` guest, owner JOIN) | **CONNECTED** | None |
| User | Saved Library (`/user/library`) | Complete | Connected (`apiClient`, `AppContext`) | `library_items`, `library_folders` | Runtime-verified (API + Browser) | **CONNECTED** | Mock `INITIAL_LIBRARY_ITEMS` removed; folders, search/sort, CRUD & `CHART`/`OFFICE` warning wired |
| User | EgoLytics BFOV Charts (`/user/charts/*`) | Complete | Connected (`storageService`) | `library_items` (`CHART`), `platform_settings` | Runtime-verified (Browser + API); AI gen **UNVERIFIED** | **CONNECTED** | Live AI diagram generation depends on Ollama |
| User | CRM nErgy (`/business/crm`) | Complete | Connected (`25` calls) | `crm_*` (`5` tables) | Runtime-verified (Browser + API) | **CONNECTED** | `AppShell` `isAuthLoading` direct-URL refresh race fixed & verified |
| User | Notifications (`NotificationBell`) | Complete | Connected (`apiClient`) | `notifications` | Runtime-verified (API + Browser) | **CONNECTED** | Hardcoded arrays removed; unread counts, mark read/all, delete & clear all wired |
| User | User Profile & Settings (`/user/settings`) | Complete | Connected (`apiClient`, `AppContext`) | `users` (`name`, `password_hash`) | Runtime-verified (API + Browser) | **CONNECTED** | `PATCH /api/auth/profile` & `POST /api/auth/change-password` wired; no DB cols for bio/prefs |
| User | AI Search (`/user/search`, `/search`) | Complete | Connected (`apiClient`) | `conversations`, `messages`, `search_history` | Runtime-verified (API + Browser); live Tavily **BLOCKED** | **PARTIAL** | `executeSearch` wired to `GET /api/search`; fake citations removed; Tavily web search unconfigured locally |
| User | Content Builders (`/user/builders`) | Complete | Connected (`aiService` -> `/api/ai/generate`) | `platform_settings`, `library_items` | API/UI runtime-verified; live Ollama **UNVERIFIED** | **PARTIAL** | Simulated `setTimeout` removed; Copy/Save/Export/Regenerate wired; live AI depends on Ollama |
| Backend/AI | AI Memory (`/api/memory*`) | No UI (by rule) | Backend + Chat (`AdvancedMemoryService`) | `user_memories` | Runtime-verified API/DB (`401`, CRUD, isolation) | **PARTIAL** | Chat injection & API verified; no dedicated frontend UI (intentionally omitted per rules) |
| Backend/AI | AI Gateway (`/api/gateway/*`, `/api/models`) | Model selector in Chat | Backend + `/models` | In-memory queue + tool registry | Runtime-verified API (`401`, products, tools, queue) | **PARTIAL** | Ollama unreachable locally (`available: false`); Redis/BullMQ disabled (in-memory queue active) |
| Backend/AI | Knowledge Base (`/api/knowledge/*`) | No UI (by rule) | Backend-only | `knowledge_*` (`4` tables) | Runtime-verified API (`401`, softwares, doc CRUD) | **PARTIAL** | Document CRUD verified; Qdrant/Ollama embeddings unavailable locally; no frontend UI |
| User | Custom Agents (`/user/agents`) | Complete | Connected (`aiService`, `library_items`) | `library_items` (`AGENT`), `/api/ai/generate` | Runtime-verified CRUD/Browser; live AI **UNVERIFIED** | **PARTIAL** | Saved agents persist in `library_items` with delete; playground wired to `/api/ai/generate`; live AI depends on Ollama |
| User | Coding Studio (`/user/coding`) | Complete | Connected (`aiService`, `library_items`) | `library_items`, `/api/ai/generate` | Runtime-verified UI/Save; live AI **UNVERIFIED** | **PARTIAL** | Codex & Debugger wired to `/api/ai/generate`; no host code execution; live AI depends on Ollama |
| User | MVP Builder (`/user/mvp` — 8 platforms) | Complete | Connected (`aiService`, `library_items`) | `library_items` (`MARKETING`), `/api/ai/generate` | Runtime-verified 8 tabs/UI; live AI **UNVERIFIED** | **PARTIAL** | All 8 platform tabs wired to `/api/ai/generate` & Library save; outputs are AI copy/specs, not deployed apps |
| User | Multi-Modal Studio (Image, Video Script, Animation) | Complete | Connected (`apiClient`, `aiService`) | `library_items` (`IMAGE`, `RESEARCH`), `/api/images/*` | Runtime-verified Image auth/404 & UI; ComfyUI/Ollama **BLOCKED** | **PARTIAL** | `/api/images/file/:filename` secured (`requireAuth` + owner check); ComfyUI offline (`503`); 3D/video rendering unsupported |
| User | Data & Spreadsheets (`/user/spreadsheets`) | Complete | Connected (`aiService`, `library_items`) | `library_items` (`SPREADSHEET`, `RESEARCH`), `/api/ai/generate` | Runtime-verified CSV/cleaning/DB; live AI **UNVERIFIED** | **PARTIAL** | Real CSV parsing, deterministic cleaning, & Library save; AI analysis wired to `/api/ai/generate` |
| User | Word Processor (`DocumentCanvas` / `/studio/document`) | Partial | **Disconnected** | `OfficeChartsService` unused | Source-verified | **EXCLUDED (SEPARATELY ASSIGNED)** | Assigned to another developer; **excluded** from our connectivity batches |
| Business | Branding (`BrandProfileData`), Business Dashboard & Calendar (`/business/*` non-CRM) | Complete | **Disconnected** | No DB tables | Source-verified | **DISCONNECTED** | Uses `AppContext` `INITIAL_*` arrays |
| User | AI Warehouse (`/warehouse`) | Complete | **Disconnected** | Backend + `warehouse_*` ready | Source-verified (`GET` public verified) | **DISCONNECTED** | Uses `AppContext.warehouseAssets` |
| User | Creator Studio (`/creator`) | Complete | **Disconnected** | Backend + `creator_*` ready | Source-verified | **DISCONNECTED** | Uses `AppContext.creatorSubmissions` |
| User | SEO Workspace & Marketing (`/seo`) | Complete | **Disconnected** | Backend + `seo_*`, `/seo/crawl` | Source-verified (`crawl` SSRF verified) | **DISCONNECTED** | Uses `AppContext.seoKeywords` |
| User | Zunme Ads (`/ads`) | Complete | **Disconnected** | Backend + `ad_*` ready | Source-verified | **DISCONNECTED** | Local state only |
| User | Social Scheduler (`/social`) | Complete | **Disconnected** | Backend + `social_*` ready | Source-verified | **DISCONNECTED** | Local state only |
| User | Zunme Store (`/store`) & Merchant Zone (`/merchant-zone`) | Complete | **Disconnected** | Backend + `store_*`, `merchant_*` ready | Source-verified (`GET` public verified) | **DISCONNECTED** | Local state only |
| User | zBox Webmail (`/zbox`) | Complete | **Disconnected** | Backend + `email_*` ready | Source-verified | **DISCONNECTED** | Local state only |
| Backend/AI | External Software Integrations (`/api/integration/*`) | No UI | Backend-only | `software_*` (`3` tables) | Runtime-verified `SoftwareIdentityAuth` (`400`) | **DISCONNECTED** | Backend APIs complete; no frontend management UI |
| User | Usage, Plans & Support (`/user/usage`, `/user/support`) | Complete | **Disconnected** | Backend + `usage_*`, `pricing_plans`, `support_*` | Source-verified | **DISCONNECTED** | Static / `AppContext` state |
| Admin | Admin Operations (`9` pages: Charts & CRM cards connected; `7` pages disconnected) | Complete | Partial (`2/9` pages) | Backend `/api/admin/*` ready (`getUsers` has `Math.random()`) | Charts/CRM runtime-verified; others source-verified | **PARTIAL** | `7` pages read `AppContext` `INITIAL_*` arrays |
| Super Admin | Super Admin Hub (`5` pages: CRM toggle connected; `4` pages disconnected) | Complete | Partial (`1/5` pages) | Backend `/api/admin/*` ready (`+ 1420` offset in UI) | CRM toggle runtime-verified; others source-verified | **PARTIAL** | `4` pages + non-CRM settings disconnected |

---

## 2. Seven Recommended Implementation Batches

| Batch | Name | Module Coverage |
|---|---|---|
| **Batch 1** | **Foundation** *(Completed)* | Auth (`isAuthLoading` race fix), API Client (`apiClient.ts` expansion), Profile (`PATCH /api/auth/profile`, `POST /api/auth/change-password`), Settings (`SettingsPage`), Notifications (`NotificationBell` + `/api/notifications/*`), Library (`library_folders` + remove mock fallback) and Attachments verification. |
| **Batch 2** | **Core AI** *(Completed)* | Chat, History (`UserHistoryPage`), Search (`SearchPage` + `/api/search*`), Content Builders (`UserContentBuildersPage` + `/api/ai/generate`), AI Memory (`/api/memory*`), AI Gateway (`/api/gateway/*`) and Knowledge Base (`/api/knowledge/*`). |
| **Batch 3** | **AI Creation** *(Completed)* | Custom Agents (`CustomAgentsPage`), Coding Studio (`CodingDevStudioPage`), MVP Builder (`MVPPlatformsWorkspacePage`), Multi-Modal Studio (`ImageStudio`, `VideoScriptStudio`, `AnimationCharacterStudio`) and Spreadsheets (`DataSpreadsheetsPage`, `SpreadsheetStudio`). |
| **Batch 4** | **Business** *(Next)* | Branding (`BrandProfileData`), Business Dashboard (`/business/overview`), Calendar (`calendarEvents`), AI Warehouse (`AIWarehousePage`), Creator (`CreatorStudioPage`), Marketing (`UserContentBuildersPage`/Business marketing) and SEO (`SEOWorkspacePage` + `/api/seo/*`). |
| **Batch 5** | **Platform** | Ads (`ZunmeAdsPage`), Social (`SocialSchedulerPage`), Store (`ZunmeStorePage`), Merchant (`MerchantZonePage`), Mail (`ZBoxPage`) and External Integrations (`/api/integration/*`). |
| **Batch 6** | **Administration** | Admin (`9` pages), Super Admin (`5` pages), Users, Plans, Usage, Support, Reports and Audit Logs (`/api/admin/*`, `/api/usage/*`, `/api/support/*`, `/api/plans`). |
| **Batch 7** | **Final Integration** | Cross-module connectivity, remaining security gaps (remote demo isolation, generated image access policy, `guest_*` TTL cleanup), CRM/Charts regression and remaining practical fixes. *(Word Processor remains separately assigned and excluded.)* |

---

## 3. Batch 1 Summary (Foundation — Completed & Verified)

- **Scope Completed:** `AppShell.tsx` (`isAuthLoading` guard before `/business/crm` redirect), `ForgotPasswordPage.tsx` (removed fake `setTimeout`, shows honest unavailable notice), `PATCH /api/auth/profile` & `POST /api/auth/change-password` (`authService.js`/`authController.js`/`apiRouter.js`), `apiClient.ts` (profile, password change, notifications, library folders, authenticated attachment blob fetch), `NotificationBell.tsx` (API-backed), `SettingsPage.tsx` (API-backed profile & password update), `LibraryPage.tsx` & `AppContext.tsx` (removed `INITIAL_LIBRARY_ITEMS`, wired `library_folders`, search/sort, `PATCH /api/library/:id`, `CHART`/`OFFICE` deletion warning), and `libraryController.js` (`affectedRows` & `folderId: null` unfiling fixes).
- **Verified:** `tsc && vite build` (`0` errors), `21/21` Batch 1 API/DB checks, 6/6 one-click demo logins + reload, `/business/crm` direct URL + refresh, `SettingsPage` reload persistence, `NotificationBell` real API state, `LibraryPage` create/search/reload/delete + `CHART` warning, `ForgotPasswordPage` honest notice, and guest isolation (`GET /api/conversations` -> `[]`).
