# BookMyTable — Socket.IO Root Cause Report (P1)

**Date:** 2026-12-27  
**Status:** ROOT CAUSE PROVEN — **HOSTING/DEPLOYMENT BLOCKER on Vercel** (application code verified 7/7 passing locally)

---

## 1. Executive Summary / Actual Root Cause

The BookMyTable backend's Socket.IO server (`src/config/socket.js`) and the mobile app's Socket.IO client (`src/services/socket/socketClient.ts`) are both implemented correctly and pass end-to-end tests.

**Why real-time Socket.IO fails in production:**
The currently deployed backend at `https://book-my-table-server-two.vercel.app` is **returning Express's JSON 404 handler for all `/socket.io/*` requests** (both HTTP long-polling and WebSocket Upgrade requests). That proves the Vercel runtime is routing requests directly to the Express `app` (or serving a stale deployment) instead of passing HTTP/Upgrade traffic through the `http.Server` created in `server.js` where `initSocket(server)` attaches Socket.IO.

Additionally, Vercel serverless functions are ephemeral and do not guarantee persistent, stateful WebSocket connections required for Socket.IO rooms across clients.

---

## 2. Live Production Evidence

Probed `https://book-my-table-server-two.vercel.app` on 2026-12-27:

| Request | HTTP Status | Response Body / Evidence |
|---|---|---|
| `GET /api/health` | `200` | `{"status":"healthy","database":"connected","architecture":"modular-monolith","timestamp":"2026-12-27T08:49:50.293Z"}` |
| `GET /socket.io/?EIO=4&transport=polling` | **`404`** | `{"success":false,"message":"Route GET /socket.io/?EIO=4&transport=polling not found"}` |
| `GET /socket.io/?EIO=4&transport=websocket` (`Connection: Upgrade`, `Upgrade: websocket`, `Sec-WebSocket-Version: 13`) | **`404`** | `{"success":false,"message":"Route GET /socket.io/?EIO=4&transport=websocket not found"}` |

Notice the `server: Vercel`, `x-powered-by: Express` headers and the JSON body matching `src/app.js:126-131` (`Route ${req.method} ${req.originalUrl} not found`). Socket.IO's engine never intercepts `/socket.io/*` on the deployed host.

---

## 3. Local End-to-End Verification (Backend)

Ran the existing backend Socket.IO integration suites (with network access for MongoDB Atlas alias lookup):

```bash
cd Book-My-Table/Bookmytable-Backend
node --test --test-concurrency=1 tests/socket.integration.test.mjs tests/socket.cross-instance.test.mjs
```

**Result: 7/7 PASSED (`5134ms`)**

| Test Case | Result |
|---|---|
| HTTP `101` WebSocket handshake (anonymous & authenticated JWT) | **PASS** (`upgradeStatus === 101`) |
| Invalid & expired handshake JWTs rejected (`SOCKET_AUTH_INVALID`); anonymous guests allowed | **PASS** |
| `join_user` requires valid JWT & isolates rooms (User A cannot join `user_user-b` or receive User B's `booking:created`) | **PASS** |
| `join_admin` requires admin role & matching ID | **PASS** |
| Public restaurant rooms receive `table:availability_changed` payload | **PASS** |
| `leave_restaurant` cleans canonical alias rooms (`branchId` ↔ `discoveryId` ↔ `slug`) | **PASS** |
| Redis Pub/Sub cross-instance broadcasting delivers rating, availability & booking events without duplicates | **PASS** |

---

## 4. Mobile Client Lifecycle Audit

Inspected `BookMyTable_App/src/services/socket/socketClient.ts` and `BookMyTable_App/src/hooks/useSocketConnection.ts`:

- **Single instance:** Module-level `let socket: Socket | null = null;` prevents duplicate sockets across components.
- **Auth token timing:** Uses dynamic `auth: (cb) => cb(tokenStore.getCachedToken() ? { token } : {})` callback so every handshake/reconnect reads the latest in-memory JWT without leaking tokens to logs.
- **Room re-joining on reconnect:** Tracks `joinedUserId` and `joinedRestaurants: Set<string>` and re-emits `join_user` / `join_restaurant` inside the `connect` handler.
- **Logout cleanup:** `disconnectSocket()` calls `removeAllListeners()`, `disconnect()`, nulls `socket`, and clears tracked rooms.
- **Bounded retries:** `reconnectionAttempts: 10`, exponential backoff (`2000ms` → `30000ms`, jitter `0.5`), throttled sanitized diagnostics (`FAILURE_LOG_EVERY = 5`).
- **Unit tests:** `__tests__/socket.test.ts` → **PASS**.

**Important client note:** `useSocketConnection()` mounts once inside `AppShell.tsx` and stays aligned with `status === 'signedIn' && userId`. App foreground/background transitions do NOT create duplicate socket instances.

---

## 5. Architecture Impact & Recommended Resolution

Do **NOT** remove or rewrite Socket.IO. Do **NOT** weaken JWT auth or room isolation. Do **NOT** mask the 404 on the client.

To enable live end-to-end Socket.IO in production:

1. **Option A (Recommended — Production-Safe):** Deploy `Book-My-Table/Bookmytable-Backend` (`node server.js`, existing `Dockerfile` is already present) on a long-running Node.js host that supports persistent WebSockets (e.g., Render, Railway, Fly.io, or a VPS), and set `BMT_SOCKET_URL` (or `SOCKET_URL` in Gradle properties) in `BookMyTable_App` and the web frontend to that persistent origin. Enable `REDIS_URL` if running multiple instances so REST mutations on Vercel publish cross-instance events to the Socket.IO server.
2. **Option B (Vercel Redeploy Check):** Redeploy `Bookmytable-Backend` to Vercel from the current commit (which includes `api/server.js` exporting `http.Server` and `vercel.json` with `"fluid": true`) and re-run the HTTP 101 probe. Note: even with Fluid Compute, Vercel is not designed for reliable long-lived Socket.IO room servers across serverless regions/cold starts; Option A remains the standard production architecture.

*(No production hosting config was altered because deploying/changing production infrastructure requires explicit approval.)*

---

## 6. Files Inspected / Modified

- **Inspected:**
  - `Book-My-Table/Bookmytable-Backend/server.js`
  - `Book-My-Table/Bookmytable-Backend/api/server.js`
  - `Book-My-Table/Bookmytable-Backend/vercel.json`
  - `Book-My-Table/Bookmytable-Backend/src/app.js`
  - `Book-My-Table/Bookmytable-Backend/src/config/socket.js`
  - `Book-My-Table/Bookmytable-Backend/tests/socket.integration.test.mjs`
  - `Book-My-Table/Bookmytable-Backend/tests/socket.cross-instance.test.mjs`
  - `BookMyTable_App/src/config/env.ts`
  - `BookMyTable_App/src/services/socket/socketClient.ts`
  - `BookMyTable_App/src/hooks/useSocketConnection.ts`
  - `BookMyTable_App/__tests__/socket.test.ts`
- **Modified:** None required in application code (all client & server Socket.IO logic passed unit/integration verification).

---

## 7. Remaining Limitations

- Live production `wss://book-my-table-server-two.vercel.app/socket.io/` still returns HTTP `404` until the backend is redeployed on a WebSocket-capable persistent Node.js host.
- Mobile REST screens continue working normally with zero crashes or tight retry loops.
