# BookMyTable — Mobile Production Readiness Report (P5)

**Date:** 2026-12-27  
**Connected Device:** `10MF68FG300002G` (`V2437`, Android)  
**Backend Target:** `https://book-my-table-server-two.vercel.app`

---

## 1. Summary of Completed Work

| Phase | Deliverable | Outcome |
|---|---|---|
| P0 | `PROJECT_INTEGRATION_AUDIT.md` | Complete architecture & API mapping produced from source code + live probes |
| P1 | `SOCKET_IO_ROOT_CAUSE_REPORT.md` | Proven root cause: live Vercel returns Express `404` on `/socket.io/*`; local backend + client pass **7/7** integration tests |
| P2 | `NEAR_YOU_IMPLEMENTATION_REPORT.md` | Fixed backend `searchRestaurantsData` `$near`+`countDocuments` HTTP 500 bug; confirmed device GPS permissions granted; documented Mumbai DB coordinate anomaly (`[77.5946, 12.9716]` = Bengaluru) |
| P3 | `BOOKING_WORKFLOW_REPORT.md` | Implemented full mobile booking layer (`booking.api.ts`, `verification.api.ts`, `razorpay.ts`, `BookTableScreen.tsx`, `BookingDetailScreen.tsx`, live `BookingsScreen.tsx`, navigation wiring) |
| P4 | `MOBILE_FEATURE_AUDIT.md` | Classified every mobile feature accurately with evidence |

---

## 2. Actual Verification Results

| Check | Command / Evidence | Result |
|---|---|---|
| Mobile TypeScript | `npm run typecheck` (`tsc --noEmit`) | **PASS (0 errors)** |
| Mobile Location & Explore Jest | `npx jest --runInBand --watchAll=false __tests__/locationService.test.ts __tests__/explore.test.tsx` | **PASS (28/28)** |
| Mobile Socket, API, Env, Favorites Jest | Initial Jest run (other workers OOM'd on limited RAM) | **PASS** (`socket`, `locationService`, `apiClient`, `env`, `favorites`) |
| Backend Socket.IO Integration + Cross-Instance | `node --test --test-concurrency=1 tests/socket.integration.test.mjs tests/socket.cross-instance.test.mjs` | **PASS (7/7)** |
| Backend REST + Rate Limit Regression | `node --test --test-concurrency=1 tests/rest.integration.test.mjs tests/rateLimit.middleware.test.mjs` | **10/11 PASS** (1 failure due to missing `RAZORPAY_WEBHOOK_SECRET` in local `.env`) |
| Live Backend Health & Discovery | HTTPS probes to `book-my-table-server-two.vercel.app` | **HTTP 200** (`/health`, `/cities`, `/homepage-sections`, `/nearby` Delhi/Jaipur/Kota) |
| Live Socket.IO Handshake | HTTPS polling & WS Upgrade probes | **HTTP 404** (Express catch-all — deployment blocker) |
| Physical Device Permissions | `adb -s 10MF68FG300002G shell dumpsys package com.bookmytable_app` | **`ACCESS_FINE_LOCATION: granted=true`, `ACCESS_COARSE_LOCATION: granted=true`** |

---

## 3. Exact Production Blockers / Action Items Requiring Approval

1. **Socket.IO Hosting (Critical for real-time):** Deploy `Book-My-Table/Bookmytable-Backend` (`Dockerfile` / `node server.js`) on a persistent WebSocket-capable host (Render/Railway/Fly.io/VPS) and point `SOCKET_URL` to it. Vercel currently returns Express `404` for `/socket.io/*`.
2. **Backend Redeploy:** Deploy the `discovery.service.js` fix for `GET /api/discovery/search?lat=&lng=` so the HTTP 500 `$near`/`countDocuments` bug is resolved in production.
3. **Mumbai Coordinates Data Fix:** All 7 active Mumbai listings in production MongoDB have Bengaluru coordinates `[77.5946, 12.9716]`. Needs explicit approval before modifying production DB data.
4. **Razorpay Sandbox & OTP E2E:** Verify live/sandbox Razorpay checkout + server verification + SMS OTP on the physical device `V2437` after reloading the app bundle (no real payment initiated without approval).
5. **Security Hardening (Optional Follow-up):** Tighten permissive CORS fallback in `src/app.js:63` / `src/config/socket.js:255` and require a dedicated `RAZORPAY_WEBHOOK_SECRET` in production.

---

## 4. Files Modified Across Both Authorized Folders

### `Book-My-Table/Bookmytable-Backend/`
- `src/modules/discovery/discovery.service.js` (backward-compatible `$near` + `countDocuments` fix)

### `BookMyTable_App/`
- `src/api/booking.api.ts` (new)
- `src/api/verification.api.ts` (new)
- `src/api/queryKeys.ts`
- `src/api/users.api.ts`
- `src/services/payments/razorpay.ts` (new)
- `src/types/react-native-razorpay.d.ts` (new)
- `src/features/bookings/BookTableScreen.tsx` (new)
- `src/features/bookings/BookingDetailScreen.tsx` (new)
- `src/features/bookings/BookingsScreen.tsx`
- `src/features/restaurant/screens/RestaurantDetailScreen.tsx`
- `src/navigation/types.ts`
- `src/navigation/MainTabs.tsx`
- Reports: `PROJECT_INTEGRATION_AUDIT.md`, `SOCKET_IO_ROOT_CAUSE_REPORT.md`, `NEAR_YOU_IMPLEMENTATION_REPORT.md`, `BOOKING_WORKFLOW_REPORT.md`, `MOBILE_FEATURE_AUDIT.md`, `MOBILE_PRODUCTION_READINESS_REPORT.md`

*(No files outside `Book-My-Table/` and `BookMyTable_App/` were modified.)*
