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

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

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

`/dashboard`, `/editor/*` and `/profile` are guarded in the client. A failed API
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
`Shared with you`.

## Dashboard collections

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

Archive, trash and restore use the following proposed endpoint (implemented by
the browser mock adapter):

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
invitation acceptance, owner/editor/viewer permissions, and admin ban/reset/
session-revocation audit behavior.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
