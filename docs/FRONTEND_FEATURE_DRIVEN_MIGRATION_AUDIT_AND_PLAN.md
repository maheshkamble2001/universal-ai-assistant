# Frontend Architecture Audit & Safe Feature-Driven Migration Plan

Repository: maheshkamble2001/universal-ai-assistant
Branch audited: architecture-improvement
Audited branch HEAD: 971aa81a9c3951d7d43f9a8277532af0fc3fee70
Scope: frontend only. This is a static repository audit; no application tests or runtime validation were performed.

## 1. Executive summary

The frontend is already a Vite + React + JavaScript application and already uses Tailwind CSS v4 and React Router. It is not necessary to create a second app or replace the existing stack.

The current codebase is a page-oriented structure with reusable common components, but it does not yet use the requested feature-driven architecture. The migration should be incremental: first establish app infrastructure and shared primitives, then move one business domain at a time while preserving existing API contracts, route URLs, auth/session behavior, and browser-based encrypted chat.

## 2. Current frontend inventory

### Root and tooling
- Frontend root: `frontend/`
- Vite config: `frontend/vite.config.js`
- JavaScript source files: 60
- TypeScript source files: 0
- Lockfile: `frontend/package-lock.json`
- Existing scripts: dev, build, lint, preview, test
- Tailwind CSS v4 and `@tailwindcss/vite` are already installed.
- React 19 and React Router DOM 7 are installed.
- No `jsconfig.json`, no `@/` alias, and no Tailwind v3 config are present.

### Current source layout
- `src/App.jsx`: all route declarations and authentication guards.
- `src/main.jsx`: React root, StrictMode, BrowserRouter and global CSS import.
- `src/index.css`: Tailwind import and global CSS rules.
- `src/App.css`: large legacy stylesheet (780 lines) with hard-coded dark colors and global selectors.
- `src/layouts/AdminLayout.jsx`: admin shell, header, breadcrumb, Outlet.
- `src/components/admin/`: AdminSidebar and notification panel.
- `src/components/common/`: reusable page, table, status, modal, drawer, loading and error components.
- `src/pages/admin/`: management pages are organized by page rather than by feature.
- `src/api/adminApi.js`: shared fetch-based API helper.
- `src/config/api.js`: API base URL and AI/crypto URL constants.
- `src/utils/`: encrypted chat and document text extraction utilities.
- `src/hooks/`: server table and debounce hooks.

### Current installed dependencies
- Present: React, React DOM, Vite, Tailwind CSS v4, React Router DOM v7, PDF.js.
- Not present: Axios, TanStack Query, Zustand, React Hook Form, Zod, @hookform/resolvers, TanStack Table, lucide-react, sonner, dayjs, clsx, tailwind-merge.
- `@types/react` and `@types/react-dom` exist as dev dependencies despite the source being JavaScript-only. Do not remove until dependency usage and tooling are checked during the tooling phase.
- Do not install every proposed library blindly. Add dependencies only when a migration phase uses them and the existing implementation needs the capability.

## 3. Main findings and risks

### P0 — preserve before migration
1. Authentication is implemented in `Login.jsx` and route guards in `App.jsx`; token and user data are stored in sessionStorage.
2. Login explicitly calls `/auth/login`, then `/auth/me`, and verifies `isMasterAdmin` before entering the admin area.
3. Admin API requests use `apiRequest` in `src/api/adminApi.js`, which attaches the bearer token and parses API errors.
4. Encrypted chat uses Web Crypto and fetch calls in `src/utils/crypto.js` and `src/pages/ChatPage.jsx`. This must not be blindly converted to Axios or a generic JSON API client.
5. Backend authorization remains authoritative. Client-side guards and hidden navigation items are not security boundaries.

### P1 — architecture gaps
1. No `src/app/` providers layer. Router is currently mounted in `main.jsx`.
2. No centralized `src/routes/` route modules; routes and guards live together in `App.jsx`.
3. All admin pages are statically imported in `App.jsx`; no route-level lazy loading.
4. No `src/features/` directory; business logic and screens live in `pages/admin/`.
5. No `src/lib/` infrastructure folder or dedicated environment validation module.
6. No theme hook, persisted theme state or CSS-variable token system.
7. Vite does not define the requested `@/` alias.
8. Current API helper uses native fetch; there is no shared query cache or global UI store.

### P1 — design/maintainability
1. `KnowledgeManagementPage.jsx` is approximately 1,009 lines and has 54 useState calls. It currently combines knowledge drafting/library, selected document details, published search, answer grounding review, evidence, audit history, export preview, notifications/preferences, scheduled grounding reports and RAG evaluation. This is the clearest first feature-splitting candidate after infrastructure.
2. `App.css` is approximately 780 lines and contains hard-coded dark colors/global element styles. It can conflict with the newer Tailwind-based AdminLayout and common components.
3. Existing common components use a mixture of slate and gray utility tokens. A shared token layer should be introduced without changing every screen at once.
4. Some admin pages contain their own API state, forms and table state. Do not migrate all pages in one large refactor.

### P2 — dependency and state decisions
1. TanStack Query can be introduced for server state after an API adapter is defined. Do not run old fetch-based and new query-based implementations against the same mutation simultaneously.
2. Zustand should own cross-page UI state only (sidebar, global overlay, theme preferences if selected). Page-specific form/table state should remain local.
3. React Hook Form + Zod should be adopted on a form-by-form basis, starting with login or a low-risk admin form. Preserve current request payloads and server-side validation.
4. TanStack Table is optional. The current DataTable and server-table hook already support existing list screens; replace only if concrete requirements justify it.
5. Axios is optional and should not replace Web Crypto transport calls. If adopted, keep encrypted chat transport isolated and preserve request/response semantics.

## 4. Target architecture

```text
frontend/
  public/
  src/
    app/
      App.jsx
      providers.jsx
    assets/
      index.css
    components/
      layout/
        MainLayout.jsx
        AuthLayout.jsx
      ui/
        Button.jsx
        Input.jsx
        Card.jsx
        Modal.jsx
    config/
      env.js
    features/
      auth/
        api/
        components/
        hooks/
        schemas/
        index.js
      admin-shell/
      users/
      roles-permissions/
      workspaces/
      ai-providers/
      ai-profiles/
      feature-catalogue/
      knowledge/
      approvals/
      requests/
      security/
      system-operations/
      ai-operations/
      diagnostics/
      evaluation/
      audit-logs/
      page-management/
      chat/
    hooks/
      useTheme.js
      useDebounce.js
    lib/
      axios.js
      queryClient.js
      utils.js
    routes/
      index.jsx
      ProtectedRoute.jsx
      MasterAdminRoute.jsx
    store/
      uiStore.js
    utils/
      formatters.js
      crypto/
      document-extraction/
```

Dependency direction:
- Feature modules may import from components, hooks, lib, store (public store API), config and utils.
- Shared components, hooks, lib and utils must never import from a feature.
- Feature-to-feature imports should be avoided; use a clearly defined public export or shared contract only when necessary.
- App/routes compose feature public exports; they should not reach into private feature internals.

## 5. Safe migration phases

### Phase 0 — baseline and inventory (current)
- [x] Confirm branch and latest audited commit.
- [x] Inventory frontend source and installed dependencies.
- [x] Identify authentication, API and encrypted-chat boundaries.
- [x] Identify oversized combined management pages.
- [x] Write this migration plan.
- No source code moved or rewritten.

### Phase 1 — tooling and application shell
- Add `jsconfig.json` and Vite `@/` alias.
- Create `src/app/App.jsx` and `src/app/providers.jsx` while retaining existing BrowserRouter behavior.
- Create `src/routes/index.jsx`, `ProtectedRoute.jsx` and `MasterAdminRoute.jsx`.
- Move route definitions without changing any public URL.
- Add lazy loading with a shared loading fallback.
- Keep a small compatibility root entry while verifying imports.
- Do not change login/session storage behavior in this phase.

### Phase 2 — design tokens and shared UI
- Establish CSS variables for light and dark themes in `src/assets/index.css`.
- Map Tailwind v4 tokens through `@theme inline`.
- Add `cn()` utility and shared Button/Input/Card/Modal primitives.
- Add `useTheme.js` with safe localStorage persistence and system/default handling.
- Gradually migrate common components to semantic tokens.
- Retire legacy App.css selectors only after each affected page has moved; avoid a one-shot stylesheet deletion.

### Phase 3 — infrastructure adapters
- Add `src/config/env.js` to validate API base URL and other public Vite variables.
- Introduce `src/lib/axios.js` only for ordinary JSON API requests, preserving bearer token and 401 behavior.
- Keep `src/utils/crypto.js` encrypted protocol transport separate.
- Add TanStack Query provider and query client with conservative defaults.
- Add Zustand `uiStore.js` for global UI state; do not move page state unnecessarily.
- Preserve `apiRequest` as a compatibility wrapper until all consumers have migrated.

### Phase 4 — authentication feature
- Move login API, login form, validation schema and auth hooks into `features/auth/`.
- Preserve exact `/auth/login` and `/auth/me` request/response contracts.
- Preserve Master Admin verification and sessionStorage keys until a separately reviewed session design is approved.
- Keep current login route and redirect behavior.

### Phase 5 — shared admin shell and first low-risk features
- Move AdminLayout, AdminSidebar and common components into shared layout/ui areas.
- Migrate Users, Roles & Permissions and Workspaces one at a time.
- Keep existing endpoint URLs, query parameters, payload shapes and permissions.
- Add feature public exports and route lazy loading.

### Phase 6 — AI and operations features
- Migrate Providers, Profiles, AI Operations, Diagnostics and Evaluation individually.
- Keep provider secrets masked and never expose stored credentials.
- Keep server-side pagination and filter contracts unchanged.

### Phase 7 — Knowledge Management decomposition
Split the current combined page into focused routes/features:
1. Knowledge Library
2. Knowledge Sources / Add Source
3. Document Details
4. Document Processing
5. Review & Publishing
6. Published Knowledge Search
7. Answer Grounding Review
8. Grounding Audit History
9. Grounding Reports
10. RAG Quality Evaluation
11. Indexing & Embeddings
12. Version History

Move existing logic into the appropriate feature modules; do not rewrite backend workflows. Notification preferences and general admin notifications should move to Notification Management, not remain embedded in Knowledge.

### Phase 8 — remaining admin features and cleanup
- Migrate Approvals, Requests, Security, System Operations, Audit Logs, Feature Catalogue and Page Management.
- Move document extraction helpers into `utils/document-extraction/` and encrypted chat helpers into `utils/crypto/` only after import references are mapped.
- Remove compatibility wrappers and unused dependencies only after all call sites have moved.
- Update README and architecture documentation.

### Phase 9 — verification (deferred)
- Run existing frontend tests, lint and production build after development migration is complete, consistent with the user's testing preference.
- Add route/auth/API regression tests and feature-level tests.
- Manually verify login, Master Admin guard, logout, user/role/workspace screens, AI provider/profile screens, encrypted chat, document extraction and knowledge workflows.
- Compare API request payloads and server authorization outcomes before and after migration.

## 6. Non-negotiable migration safeguards

- Work only on `architecture-improvement`; never commit to `main`.
- Never delete or reset backend databases, tables, migrations or stored files during frontend work.
- Do not change backend API routes or response schemas as part of frontend architecture migration unless separately authorized.
- Keep the current encrypted chat handshake, key derivation, envelope, replay protection and API paths unchanged.
- Keep authentication and Master Admin checks intact; backend remains the final authority.
- Preserve current user-facing routes or provide redirects.
- Move one feature at a time; keep each commit small and reversible.
- No bulk file moves before an import/dependency map exists.
- Do not claim build/test success until those commands are actually run.
- User preference: complete development work before running the project-wide test pass.

## 7. Current migration status

- Audit: completed (static repository inspection).
- Plan: documented.
- Application shell, routes, guards and lazy loading: implemented on `architecture-improvement`.
- Semantic design tokens, shared UI primitives and theme provider: implemented; legacy CSS remains during gradual migration.
- Environment configuration and native-fetch API adapter: implemented; old API helper remains as a compatibility re-export.
- Authentication and chat screens: moved behind feature modules; existing login/session and encrypted transport contracts preserved.
- Current routed admin pages: moved into feature-owned modules with compatibility re-exports.
- Knowledge workflow: decomposed into focused UI feature modules while retaining the existing `/admin/knowledge` route.
- Document extraction and encrypted chat utilities: moved into dedicated utility folders with compatibility exports.
- Dependency-heavy optional integrations (Axios, TanStack Query, Zustand, React Hook Form/Zod): deferred because dependencies and lockfile could not be installed/verified in this environment; native implementations remain.
- Multi-route knowledge redesign and full dark-theme conversion of every legacy page: deferred to a separately reviewed UI pass.
- Runtime tests/build/lint: not run, per the user's instruction to defer the full verification pass until development is complete. Static relative-import checks were performed on migrated modules.
- Backend/database changes: none.

See `docs/FRONTEND_FEATURE_DRIVEN_MIGRATION_PROGRESS.md` for implementation details and remaining verification boundaries.
