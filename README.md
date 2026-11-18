This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:5173](http://localhost:5173) with your browser to see the result (`npm run dev` uses port 5173).

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses `next/font` with Inter and Public Sans, including Vietnamese glyphs.

## Shared backend contracts

FTISU sign-in is integrated through the gateway using a server-held provider
session and HttpOnly cookie. The button stays disabled until the registered
client is configured in BE. See [FTISU activation and testing](../BE-KLTN/docs/integrations/ftisu.md).
Provider tokens and client secrets are never placed in browser storage. Local
accounts remain available; optional FTISU direct login/student registration needs
explicit administrator permission and backend activation.

Contract review date: 2026-10-30. The shared contract directory is in the sibling
backend repository, `E:\BE-KLTN\contracts`:

- [Endpoint matrix](../BE-KLTN/contracts/endpoint-matrix.md): actual FE integration and backend availability.
- [Frontend workflows](../BE-KLTN/contracts/frontend-workflows.md): ZIP import, academic roles, conference review and retained research modules.
- [Authorization](../BE-KLTN/contracts/authorization.md): project and conference access policies.
- [Error codes](../BE-KLTN/contracts/error-codes.md): stable backend errors and current mock differences.

The project/file/compile migration is already implemented, and project-service
now serves the conference workflow (`/conferences`, `/papers`, `/notifications`),
whose OpenAPI schemas are still pending. With `NEXT_PUBLIC_USE_MOCK=false`, every
API call goes to the gateway; with `true`, the browser mock answers them all.
Review/Guideline/Reference call local mocks directly in both modes.
FTISU-managed profiles supply optional `academicRole` for the conference workflow.

Compile monitoring follows the same queued/running job until the backend reports
success, failure or cancellation, or a request fails/the editor unmounts. It has
no separate 45-second cutoff; the worker enforces the compile deadline (120
seconds locally). A repeated compile request reuses the project's open job.

## Continuous integration

GitHub Actions runs **FE-CI** on pushes and pull requests targeting `dev` or `main`,
and supports manual runs. The Ubuntu 24.04 job uses Node.js 24 with npm caching,
installs from `package-lock.json`, then runs ESLint (warnings fail CI), unit tests,
and the production Next.js build, including TypeScript validation.

These checks do not require a running backend, model, GPU, or repository secrets.
The real-detector integration tests remain opt-in and are skipped without their
gateway/token environment variables. This workflow validates the web; it does not
deploy it.

## Vercel deployment from dev

The Vercel project connects to `Phuc2408/FE-KLTN` through the Git integration.
In Project Settings > Environments > Production > Branch Tracking, set the
Production Branch to `dev`. Each push to `dev`, including a merged pull request,
then starts a production deployment. Other branches can create previews.
FE-CI continues to validate pull requests and commits; deployment is handled by
Vercel, so GitHub Actions does not need a Vercel access token.

Use the Next.js framework preset and Node.js 24.x. `vercel.json` records the
install/build commands; leave the Output Directory on the Next.js default.
Configure these variables in the Vercel Production environment:

| Variable | Value |
|---|---|
| `API_GATEWAY_URL` | Public HTTPS origin of the local API gateway, with no trailing `/api` |
| `NEXT_PUBLIC_API_URL` | `/api` |
| `NEXT_PUBLIC_USE_MOCK` | `false` |
| `NEXT_PUBLIC_SITE_URL` | Stable public origin of the production FE |

`next.config.ts` forwards `/api/*` to the gateway. Keep browser requests on
`/api` so HttpOnly session cookies use the FE origin. Configure that exact FE
origin in the backend's `FRONTEND_URL` and `CORS_ORIGINS`; register its callback
with FTISU before enabling real FTISU sign-in. Do not expose signing keys,
provider secrets, database passwords, or internal tokens as `NEXT_PUBLIC_*`.

The local Docker stack and its HTTPS tunnel must remain running. Vercel hosts
the FE, while the database, files, compiler and AI stay on the local machine.
When a gateway URL changes, update `API_GATEWAY_URL` and redeploy, because the
external rewrite is generated during the build. Preview FE origins require
their own explicit backend allowlist entry before session login will work.

After a merge, verify the production deployment is Ready at the merged commit,
then check `/api/auth/config`, login, an authenticated page and logout.
Vercel external rewrites wait at most 120 seconds for the backend to start
responding, so long operations should acknowledge a job and fetch results later.

## Real-time collaboration

The editor has an optional Yjs collaboration path. Without configuration it
keeps using the existing debounced REST auto-save. To enable collaboration,
set this client-side URL:

```env
NEXT_PUBLIC_COLLAB_URL=wss://api.example.com/collaboration
```

Each opened file connects to a separate Hocuspocus document:

```text
project:{projectId}:file:{nodeId}
```

The browser never connects to MongoDB. It connects to a trusted Hocuspocus
backend over WebSocket. That backend must authenticate every document and own
all Yjs persistence.

### Required backend contract

The provider obtains a fresh short-lived token on initial connection and every
reconnect:

```http
POST /api/projects/:projectId/collaboration-token
Authorization: Bearer <accessToken>

{
  "token": "<short-lived collaboration token>",
  "expiresAt": "<optional ISO date>",
  "user": { "id": "<userId>", "name": "Nguyen Van A" }
}
```

Before compile, the client waits for its outstanding WebSocket updates to be
acknowledged and requests a project-wide materialization:

```http
POST /api/projects/:projectId/collaboration/flush
Authorization: Bearer <accessToken>

{ "revision": 42 }
```

The collaboration backend must:

1. Parse `projectId` and `nodeId` from the document name and verify that the
   node belongs to the project.
2. Verify project membership in `onAuthenticate`; return `read-write` for an
   owner/editor and `readonly` for a viewer.
   Treat awareness names/colors as untrusted client input and sanitize them
   before broadcasting.
3. Load the stored Yjs binary document. Only when no Yjs state exists may it
   seed `Y.Text("content")` once from the existing plain-text file.
4. Persist the Yjs binary state and materialize `Y.Text("content")` to the
   project service's plain-text file representation.
5. Make the flush endpoint wait until all active project documents are
   materialized before returning. The existing compile service can then read a
   consistent project snapshot.

Do not recreate a Yjs document from plain text on every connection: doing so
creates unrelated CRDT history and can duplicate content when clients merge.

## Authentication and profile

`/dashboard`, `/editor/*`, `/profile` and `/conferences/*` are guarded in the client. A failed API
request is retried once after a single shared refresh operation, so concurrent
401 responses do not create a refresh storm. If refresh fails, only auth tokens
are cleared and the user returns to sign-in with the original route in `next`.

Required gateway contract:

```http
POST  /api/auth/refresh
POST  /api/auth/logout
POST  /api/auth/forgot-password
POST  /api/auth/reset-password
GET   /api/users/profile
PATCH /api/users/profile
```

Refresh accepts `{ "refreshToken": "..." }` and returns a rotated access and
refresh token pair. Logout sends the current refresh token so the backend can
revoke the server-side session before the browser clears local credentials.
Forgot password accepts `{ "email": "..." }` and must always return the same
generic response, whether or not the account exists. Reset accepts a one-time
token plus the new password. Profile update currently accepts `firstName` and
`lastName`; email stays read-only until a verified email-change flow exists.

For production, prefer a Secure, HttpOnly, SameSite refresh-token cookie. The
body-based token contract remains available for the current mock/gateway setup.

## Conference permissions in mock mode

Profiles have an optional `academicRole` (`student` or `advisor`), separate from
the application `role` (`user` or `admin`). Creating a conference requires
`academicRole: "advisor"` or `role: "admin"`; missing academic roles default to
student permissions. The UI and mock store enforce the same policy.

With `NEXT_PUBLIC_USE_MOCK=true`, sign in as `thay@uit.edu.vn` to test the
advisor workflow or `admin@ftisu.vn` for administrator access. Other mock
accounts are students, including existing sessions. The mock sign-in accepts
any non-empty password (use `123` for the demo accounts). The student demo
accounts are `sv1@gm.uit.edu.vn` and `sv2@gm.uit.edu.vn`.
Students join conferences through an email invitation
or a join link and cannot create conferences. Once joined, a student without a
group can create one and automatically becomes its first member. Group members
can add classmates by email; the advisor sees the group and its membership.
Conference data still uses browser localStorage, so this visibility is limited
to accounts in the same browser profile and origin; it does not sync across devices.
A stored conference owner ID
alone does not grant advisor powers to a student account.

The FTISU profile mapping assigns `academicRole` from verified LMS roles; the backend must enforce
conference permissions when those endpoints are implemented. Email matching is
only a fixture for the designated mock account.

## Conference submission and PDF review

The FE supports conference templates, deadline/page limits, email membership,
join links, project-backed papers, PDF versions, pinned comments with images,
changes requested, approval, final completion and in-app notifications.
Metadata is stored in localStorage and PDF/comment images in IndexedDB in mock
mode. Paper states are `draft`, `submitted`, `changes_requested`, `approved`,
`completed`. Downloading a PDF and completing a paper are separate operations.

See the shared [workflow contract](../BE-KLTN/contracts/frontend-workflows.md#conference-review-workflow)
for all 22 endpoint payloads and response shapes. These routes are still
mock-backed; the backend must enforce project/group access, validate PDF bytes
and page counts, and define the deadline timezone before replacing the mock.

## Research Assistant scope

Active navigation is **Tổng quan · Review · AI · Guideline · Reference**.
**Đạo văn**, **Báo cáo**, **Hình** and their overview/run-all actions have been
removed. Run-all executes Review, AI and Reference plus Guideline if a PDF or
preset has been selected, then returns to Overview (4 checks in total).

AI uses the internal detector through the authenticated gateway in real mode:
`POST /ai/detect` sends `{ text, sourceFormat: "text" | "latex", projectId?, nodeId? }`;
`POST /ai/detect-file` uploads a real UTF-8 TXT or text-based PDF (default 20 MiB).
Current-file/selection scans send LaTeX when the selected filename ends in `.tex`.
The backend extracts prose without executing TeX or resolving input/include files.

**Quét toàn bộ tài liệu** saves the current editor content (or flushes collaboration),
waits for a successful compile, and sends that job's full PDF to `/ai/detect-file`.
It includes chapters loaded by TeX's input/include commands. Save/compile failure
stops the scan instead of analyzing an older preview PDF. Preparation and inference
have separate UI states. The document scan survives switching between source files;
observed content or file-tree changes mark its completed result stale. This snapshot
tracks changes visible to this client, not unseen edits in other browser sessions.

The AI UI shows RIVF estimation and its nominal 95% interval, the separate Z_k
decision, HMM-localized units and all warnings. Highlight spans use UTF-16 into
the returned normalized text, never editor source offsets. Editing a scanned file
marks its result stale; changing files discards file-scoped pending responses.
Canceling discards the pending response, including after PDF preparation.
AI requests use a 125-second timeout; other API calls keep their existing timeout.
The Next.js `/api` rewrite proxy allows 130 seconds (gateway AI deadline: 120 seconds)
and buffers up to 21 MiB to accommodate a 20 MiB file plus multipart overhead.
Project-scoped AI requires owner/editor rights. The detector does not rewrite text.

With `NEXT_PUBLIC_USE_MOCK=true` the AI fixture is labeled as simulated; TXT upload
is available in the mock, while PDF extraction needs the real backend. Real AI
requests always go to the gateway. Model weights and calibration must
be provisioned for the AI service before real inference can run.

The opt-in `src/features/ai/services/ai.e2e.test.ts` suite uses a running gateway
and real model. Set `AI_E2E_GATEWAY_URL` (including `/api`) and an authenticated
`AI_E2E_ACCESS_TOKEN`, then run `npm test -- src/features/ai/services/ai.e2e.test.ts`.
It checks LaTeX, TXT multipart and text-based PDF uploads through the FE client.
Without those variables it stays skipped; ordinary unit CI needs no model/GPU.

Review/Guideline/Reference still use `mockResearchService` directly.
Guideline only reads PDF metadata; it does not extract the file's rules.
Reserved research HTTP routes still need backend services and FE wiring.

## Project sharing and invitations

Sharing is enabled in both mock and real-backend modes because the v1 member and
invitation endpoints are implemented by the project service.

The browser still talks only to the gateway. It never writes memberships to
MongoDB or grants a Yjs permission itself. The gateway must derive the signed-in
user from the access token and enforce these roles on every project, file,
compile and collaboration-token request:

- `owner`: manage members/invitations, edit and compile.
- `editor`: edit and compile, but cannot manage access.
- `viewer`: read-only; cannot mutate files or compile.

Recommended persistence:

```text
project_members:     projectId, userId, role, joinedAt
project_invitations: projectId, email, role, tokenHash, status,
                     invitedBy, expiresAt, createdAt
```

Required REST contract:

```http
GET    /api/projects/:projectId/members
GET    /api/projects/:projectId/invitations
POST   /api/projects/:projectId/invitations
DELETE /api/projects/:projectId/invitations/:invitationId
PATCH  /api/projects/:projectId/members/:memberId
DELETE /api/projects/:projectId/members/:memberId

GET    /api/invitations/:token
POST   /api/invitations/:token/accept
POST   /api/invitations/:token/decline
```

`POST /projects/:projectId/invitations` accepts
`{ "email": "member@example.com", "role": "editor | viewer" }`. Store only a
hash of the random invitation token, expire it after a short period (the mock
uses seven days), and send the raw token only in the invitation URL. Accepting
must compare the authenticated user's normalized email with the invitation and
atomically mark it accepted plus upsert the membership. A consumed, revoked or
expired token must not be reusable.

Project list/detail responses should also include the current user's `role` (or
`currentUserRole`) so the client can present read-only controls. This is only a
UX hint; the backend remains the authorization boundary. The collaboration
token endpoint must read the same membership and issue `readonly` scope for a
viewer.

To exercise the complete flow in mock mode: invite a second email, copy its
link, sign out, sign in with that exact email (any non-empty password works in
mock mode), then open the invitation link and accept it. The project appears in
**Được chia sẻ với bạn**.

## Dashboard collections

The **Tạo dự án** menu offers **Dự án trống** and **Nhập từ tệp ZIP** on desktop
and mobile. ZIP import uses the existing project, tree, node, file and asset
endpoints, preserving nested folders, text files and binary assets. It removes
a single wrapping folder and selects the LaTeX document entry point, preferring
`main.tex`. Archives must contain a `.tex` file and are limited to 20 MB compressed,
50 MB extracted and 500 files. Invalid paths and conflicting entries are rejected
before creating a project. Failed imports remove the incomplete project; if
cleanup fails, the dashboard reports that it remains available for deletion.
In mock mode, imports also verify browser storage persistence before succeeding.

The dashboard supports active, shared, archived and trashed views. Project
summaries may include these optional fields:

```json
{
  "status": "active | archived | trashed",
  "access": "owner | shared",
  "ownerName": "Nguyen Van A",
  "role": "owner | editor | viewer"
}
```

Archive, trash and restore use the canonical status endpoint, implemented in
the backend contract and mirrored by the browser mock adapter:

```http
PATCH /api/projects/:projectId/status

{ "status": "active | archived | trashed" }
```

## Admin account management

`/admin` is protected by the authenticated profile's `role === "admin"`. The
mock account is `admin@ftisu.vn` and accepts any non-empty password. Mock mode
includes account search/filtering, ban/unban, password-reset requests, session
revocation and an audit log.

The production gateway must expose these endpoints using the normal access
token and enforce the admin role server-side:

```http
GET   /api/admin/stats
GET   /api/admin/users
PATCH /api/admin/users/:userId/status
POST  /api/admin/users/:userId/password-reset
POST  /api/admin/users/:userId/revoke-sessions
GET   /api/admin/audit-logs
```

Ban accepts `{ "status": "banned", "reason": "...", "bannedUntil": "<optional ISO>" }`;
unban accepts `{ "status": "active" }`. Banning should revoke existing refresh
tokens immediately. Password reset must send a short-lived, one-time link; an
admin must never receive or view a user's password. Every mutation should write
an immutable audit entry containing actor, target, action, timestamp and detail.

## Tests

Run `npm test`. The Vitest suite covers session persistence, project lifecycle,
invitation acceptance, owner/editor/viewer permissions, admin audit behavior,
academic-role fixtures, conference creation authorization and review workflow,
project creation menus, ZIP extraction/import and failed-import cleanup.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
