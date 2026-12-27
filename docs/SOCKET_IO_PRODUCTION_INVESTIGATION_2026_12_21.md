# Socket.IO Production Investigation - 21 Dec 2026

**Target:** `https://book-my-table-server-two.vercel.app`
**Client:** BookMyTable Customer Android app (`BookMyTable_App`), physical device `10MF68FG300002G`
**Backend inspected read-only:** `Book-My-Table/Bookmytable-Backend`
**Changes made:** none in the backend; nothing deployed. The app Socket.IO path was **not** changed.

## 1. Verdict

**Production currently exposes no reachable Socket.IO endpoint.** Every tested Socket.IO HTTP and WebSocket path returned `404 Not Found` from the deployed Express app. The WebSocket upgrade was never accepted (`101 Switching Protocols` was never returned).

This is **not** a Socket.IO version mismatch, a CORS rejection, or an authentication rejection. The request reaches Vercel and the deployed Express application, falls through to its 404 handler, and never reaches a Socket.IO server. The app's `TransportError: websocket error` is the expected client-side result of the upgrade returning HTTP 404.

Vercel can host WebSockets through Functions with Fluid Compute. The current repository does not contain a Socket.IO Vercel Function entrypoint exporting an `http.Server` as described in Vercel's documentation, and none is exposed at the production domain.

## 2. Required investigation answers

| # | Question | Finding |
|---|---|---|
| 1 | Existing backend Socket.IO implementation | `server.js` creates `http.createServer(app)`, calls `initSocket(server)` from `src/config/socket.js`, and default-exports a Vercel request handler that does `server.emit("request", req, res)`. `initSocket` creates a Socket.IO `Server` on the default path `/socket.io`, default namespace `/`, CORS permissive, and registers room/event handlers. There is no `io.use(...)` authentication middleware anywhere in the backend. |
| 2 | Exact deployed Socket.IO endpoint/path | **None exposed.** `/socket.io/?EIO=4&transport=polling`, `/api/socket-io/socket.io/?EIO=4&transport=polling`, `/api/socket.io/?EIO=4&transport=polling`, `/socket/?EIO=4&transport=polling`, `/ws?EIO=4&transport=polling`, and WebSocket upgrades at `/socket.io/` and `/api/socket-io/socket.io/` all return Express `404`. Source code *intends* `/socket.io`, but that handler is not active in production. |
| 3 | Vercel routing / deployed as a Function | `vercel.json` contains only `{"framework":"express"}`. There is no `api/` directory, no function entrypoint exporting an `http.Server`, and no rewrite/function configuration for Socket.IO. REST routes and `/api/health` are served by the deployed Express function; the Socket.IO server is not attached to that deployed entrypoint. |
| 4 | Fluid Compute enabled? | **Unverified.** There is no linked Vercel project (`.vercel`) or authenticated Vercel CLI/session on this machine, so project settings cannot be read. Vercel documents WebSockets as requiring Fluid Compute (default for projects created on or after 23 Apr 2025). The project's creation date/setting is unknown. This is not yet the blocking cause because no Socket.IO function route exists to serve at all. |
| 5 | App client URL/path vs backend | The app's `SOCKET_URL` is `https://book-my-table-server-two.vercel.app` (origin only) and it uses the Socket.IO default path `/socket.io`. That matches the backend source's current default path and origin. The failure is server-side deployment, not a wrong client origin. If the backend adopts Vercel's documented custom function path, the client will need `path: "/api/socket-io/socket.io"` **after** that endpoint is verified live. |
| 6 | Protocol compatibility | Compatible. Backend `socket.io` is `4.8.3` (Engine.IO `6.6.10`, protocol `EIO=4`); app `socket.io-client` is `4.8.4` (engine.io-client `6.6.9`, protocol `EIO=4`). Web client also uses Socket.IO 4.x. No protocol/version mismatch. |
| 7 | Middleware / auth / CORS rejection | No Socket.IO middleware, auth guard, or route wrapper is rejecting the handshake. CORS is permissive and reflected `Access-Control-Allow-Origin` on the 404 responses, including upgrade requests with an `Origin` header. No authentication middleware exists on the backend (`io.use`/`socket.use` absent), and the app client does not send a token. The request simply falls through to Express's 404 handler because Socket.IO is not attached to the deployed entrypoint. |
| 8 | Successful WebSocket upgrade? | **No.** `GET https://book-my-table-server-two.vercel.app/socket.io/?EIO=4&transport=websocket` with `Connection: Upgrade`, `Upgrade: websocket`, `Sec-WebSocket-Version: 13`, `Sec-WebSocket-Key` returned `HTTP/1.1 404 Not Found` and `{"success":false,"message":"Route GET /socket.io/?EIO=4&transport=websocket not found"}`. The documented-style path `/api/socket-io/socket.io/?EIO=4&transport=websocket` also returned `HTTP/1.1 404 Not Found`. No `101` response was ever received. |
| 9 | Authentication and real-time event status | **Not exercisable end-to-end.** No socket can connect, so no authenticated connection or live event delivery can be claimed. By code inspection there is no Socket.IO auth at all: any client would be accepted, and `join_user(anyUserId)`/`join_restaurant(anyId)`/`join_admin(anyId)` accept caller-supplied IDs. The app does not send an auth token; the web client sets `socket.auth = { token }` but the backend ignores it. Event names and room contracts exist in source and are covered by app tests, but production delivery is currently unavailable. |

## 3. Live production probes

All probes were unauthenticated HTTP/WebSocket requests from this machine on 21 Dec 2026.

### 3.1 HTTP endpoint checks

| Path | Status | Response |
|---|---|---|
| `/api/health` | `200` | `{"status":"healthy","database":"connected",...}` |
| `/socket.io/?EIO=4&transport=polling` | `404` | `Route GET /socket.io/?EIO=4&transport=polling not found` |
| `/api/socket-io/socket.io/?EIO=4&transport=polling` | `404` | `Route GET /api/socket-io/socket.io/?EIO=4&transport=polling not found` |
| `/api/socket.io/?EIO=4&transport=polling` | `404` | `Route GET /api/socket.io/?EIO=4&transport=polling not found` |
| `/socket/?EIO=4&transport=polling` | `404` | Express route-not-found JSON |
| `/ws?EIO=4&transport=polling` | `404` | Express route-not-found JSON |
| `/socket.io/socket.io.js` | `404` | Express route-not-found JSON |
| `/api/socket.io/socket.io.js` | `404` | Express route-not-found JSON |
| `/api/socket.io/?EIO=4&transport=websocket` | `404` | Express route-not-found JSON |

Response headers on the 404s include `Server: Vercel`, `X-Powered-By: Express`, `X-Vercel-Cache: MISS`, and `Access-Control-Allow-Origin` when `Origin` was supplied. The 404 body format is the backend `src/app.js` catch-all handler:

```json
{"success":false,"message":"Route GET /socket.io/?EIO=4&transport=polling not found"}
```

### 3.2 WebSocket upgrade handshakes

Request to `/socket.io/?EIO=4&transport=websocket` with standard upgrade headers and `Origin: https://book-my-table-web.vercel.app`:

```text
HTTP/1.1 404 Not Found
Access-Control-Allow-Credentials: true
Access-Control-Allow-Origin: https://book-my-table-web.vercel.app
Content-Type: application/json; charset=utf-8
Server: Vercel
X-Powered-By: Express
X-Vercel-Cache: MISS

{"success":false,"message":"Route GET /socket.io/?EIO=4&transport=websocket not found"}
```

Request to `/api/socket-io/socket.io/?EIO=4&transport=websocket` (the path shape in Vercel's documented Socket.IO example) returned the same `HTTP/1.1 404 Not Found` with:

```json
{"success":false,"message":"Route GET /api/socket-io/socket.io/?EIO=4&transport=websocket not found"}
```

No upgrade response had `HTTP/1.1 101 Switching Protocols`.

### 3.3 `socket.io-client` probes

Short-lived probes using the same `socket.io-client@4.8.4` installed in the app:

| Case | Result | Time |
|---|---|---|
| Origin only, default path `/socket.io`, `transports: ['websocket']` | `connect_error`: `TransportError`, message `websocket error` | ~471 ms |
| Origin only, path `/api/socket-io/socket.io`, `transports: ['websocket']` | `connect_error`: `TransportError`, message `websocket error` | ~374 ms |
| Origin only, default path `/socket.io`, `transports: ['polling']` | `connect_error`: `TransportError`, message `xhr poll error`, `context.status: 404` | ~407 ms |

This matches the physical-device log `TransportError: websocket error`. The app's `socketClient.ts` uses a WebSocket-only transport, bounded reconnection (`reconnectionAttempts: 10`, exponential backoff with jitter, 15 s timeout), throttled sanitized diagnostics, and REST-backed screens continue to work while real-time is unavailable. The retry/backoff behavior is working as designed; it cannot succeed while the endpoint returns 404.

## 4. Why the backend source and production behavior differ

Relevant source facts:

- `src/app.js` imports `express`, defines the Express app, mounts `/health`, `/api/health`, and `/api/*`, then has a catch-all 404 handler and default-exports the Express app.
- `server.js` imports that Express app, wraps it with `http.createServer(app)`, calls `initSocket(server)` to attach Socket.IO, starts a standalone listener, and default-exports a request-handler function:
  ```js
  export default function handler(req, res) {
    server.emit("request", req, res);
  }
  ```
- Vercel's Express documentation lists candidate entrypoints including `server.{js,...}` and `src/app.{js,...}` and detects an Express app when the entry file imports `express`. In this repo, `src/app.js` directly imports `express` and default-exports the app, while `server.js` does not import `express`. The production responses (`X-Powered-By: Express`, `/api/health` working, all Socket.IO paths falling through to the Express 404) are consistent with the deployed function being the Express app from `src/app.js`, with `server.js`'s Socket.IO wrapper not being executed.
- Even if `server.js` were selected, its Vercel export is a request handler function, not the `http.Server` export that Vercel's WebSocket-on-Functions documentation shows. Vercel's documented Socket.IO example is a function file such as `api/socket-io.ts` that creates an `http.Server`, attaches Socket.IO, and `export default server`.
- The repository has no `api/` directory and `vercel.json` has no Socket.IO function, rewrite, or Fluid Compute setting.

The exact Vercel-selected entrypoint and project settings were **not** directly readable from this machine and should be confirmed in the Vercel project once access is available. The observable production behavior is unambiguous: Socket.IO is not being served.

## 5. Vercel platform capability (current documentation)

Vercel's current documentation states:

- WebSockets are supported on Vercel Functions with Fluid Compute, on all plans.
- The Socket.IO example uses a custom function path, e.g. `api/socket-io.ts`, exports the `http.Server`, and the client configures `path: '/api/socket-io/socket.io'` with `transports: ['websocket']`.
- WebSockets require Fluid Compute, which is the default for projects created on or after 23 Apr 2025.

Therefore Vercel itself is **not** the limitation. The missing piece is a deployed Socket.IO server attached to a function entrypoint exporting an `http.Server` (or a long-lived Node host, if that architecture is chosen instead).

## 6. Required backend changes (proposal only - awaiting approval)

No backend file has been modified and nothing has been deployed. If Vercel remains the target, the recommended changes are:

1. **Add a dedicated Socket.IO function entrypoint** (for Vercel's documented pattern, e.g. `api/socket-io.js`):
   - create an `http.Server`;
   - attach Socket.IO and the existing room/event handlers from `src/config/socket.js` (reuse `initSocket(server)` or extract shared setup);
   - export the server as the default export, not a `(req, res)` request handler.
   - The client-facing path would then be `/api/socket-io/socket.io` (Socket.IO appends `/socket.io` to `/api/socket-io`).

2. **Make cross-instance event publishing independent of a local Socket.IO server.**
   - If REST routes and the Socket.IO function run in separate Vercel Function instances, `io` and the current `isPubSubActive` publisher state are not shared.
   - Today `emitTableAvailabilityChanged`, `emitBookingConfirmed`, `emitBookingCancelled`, `emitBookingCreated` rely on a local `io` plus `broadcastCrossInstance`; `broadcastCrossInstance` only publishes when `initSocket` initialized Redis Pub/Sub in that same process.
   - Split publisher initialization from subscriber/server initialization (lazy Redis publisher usable from REST instances; subscriber only in the Socket.IO function), and ensure `REDIS_URL` is configured. Without this, clients could connect and join rooms but would not receive events emitted by REST/API function instances.

3. **Enable and confirm Fluid Compute** for the Vercel project, and confirm in deployment output that the new function route is actually built and reachable. Verify on a preview deployment before production.

4. **Recommended security hardening (not the current blocker):** add optional Socket.IO handshake authentication middleware verifying the app JWT from `handshake.auth.token`; require `join_user`'s userId to match the authenticated user; keep restaurant rooms public or gate them as appropriate. Preserve the existing room and event names/contracts exactly:
   - rooms: `user_<id>`, `restaurant_<id>` (plus existing canonical alias rooms), `admin_<id>`, `admin_global`;
   - client-to-server: `join_user`, `join_restaurant`, `leave_restaurant`, `join_admin`;
   - server-to-client: `table:availability_changed`, `booking:confirmed`, `booking:cancelled`, `booking:created` (and existing rating events).

5. **App-side change only after the backend endpoint is live and verified:**
   - Set the Socket.IO client `path` to the verified deployed path (for the documented Vercel option: `/api/socket-io/socket.io`), while keeping the origin, WebSocket-only transport, backoff, and sanitized diagnostics.
   - If handshake auth is added, attach the existing session token via `auth: { token }` on the socket; otherwise do not invent auth behavior.
   - If a long-lived Node host is chosen instead and `server.js` serves the app directly, the current `/socket.io` path can remain.

**Alternative:** host the existing Node server (`server.js`) on a long-lived Node platform so Socket.IO and Express share one process. That avoids the split-function cross-instance event propagation work, but is a deployment-architecture decision outside this proposal.

## 7. What remains unverified / blocked

- Exact Vercel-selected entrypoint and Fluid Compute setting (needs authenticated Vercel project access).
- A real Socket.IO connection, authentication, room joins, and live event delivery (blocked until a working endpoint is deployed; also needs a test account/credentials for a real signed-in user-room flow).
- Real-time event behavior remains **unverified** in production; do not treat any event as delivered until a `101` upgrade, Socket.IO `connect`, and test events are observed.

## 8. Current app state

- App client remains on `SOCKET_URL = https://book-my-table-server-two.vercel.app`, default path `/socket.io`, `transports: ['websocket']`, bounded backoff, and existing event/room contracts. No path change was made pending verification of the deployed backend route.
- Nearby/Explore app fixes remain untouched. Last recorded checks: `npx tsc --noEmit` passed; `npx eslint .` passed with 0 errors and 52 pre-existing warnings; `npx jest --runInBand` passed 14 suites / 139 tests.
- No backend files were edited and no Vercel deployment was performed.
