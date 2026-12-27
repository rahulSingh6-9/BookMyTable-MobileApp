# BookMyTable — Project Integration Audit (P0)

**Date:** 2026-12-27  
**Authorized Scope:**
- `Book-My-Table/` (`Bookmytable-Backend`, `Bookmytable-Frontend`; `bookmytable-recommendation` read-only / deferred)
- `BookMyTable_App/` (React Native 0.89.1, React 19.3, TypeScript, Hermes, New Architecture, Android)

**Connected Physical Device Verified:**
- `adb devices -l` → `10MF68FG300002G device product:V2437i model:V2437 device:V2437 transport_id:2`

**Live Backend Verified:**
- Base URL: `https://book-my-table-server-two.vercel.app`
- `GET /api/health` → HTTP `200` `{"status":"healthy","database":"connected","architecture":"modular-monolith","timestamp":"2026-12-27T08:49:50.293Z"}`

---

## 1. Existing Architecture

### Mobile Application (`BookMyTable_App/`)
- **Runtime:** React Native `0.89.1`, React `19.3.0`, TypeScript `^6.0.3`, Hermes, New Architecture, Android.
- **Env Config:** `src/config/env.ts` reads native `BMTBuildConfig` module (Gradle `BuildConfig`) with fallback to `https://book-my-table-server-two.vercel.app` (`/api` suffix for REST, bare origin for Socket.IO).
- **Navigation:** `RootNavigator.tsx` (`Welcome`, `Login`, `Signup`, `ForgotPassword`, `ResetPassword`, `MainTabs`) → `MainTabs.tsx` (`HomeTab`, `ExploreTab`, `BookingsTab`, `ProfileTab`), each with nested native stack containing restaurant screens (`RestaurantDetail`, `RestaurantMenu`, `RestaurantReviews`, `RestaurantInfo`, `Gallery`).
- **State & Data:** TanStack Query v5 (`src/app/queryClient.ts`, `src/api/queryKeys.ts`), Zustand v5 (`authStore`, `authFlowStore`, `favoritesStore`, `locationStore`, `toastStore`), Keychain (`react-native-keychain`) for JWT persistence via `tokenStore.ts`, AsyncStorage for recent searches and manual location.
- **HTTP Client:** Single Axios instance (`src/services/http/apiClient.ts`) with Bearer JWT request interceptor, `{ success: false }` HTTP-200 rejection handling, and global 401 session-expiry emitter (`sessionEvents`).
- **Real-time:** Single Socket.IO v4.8.4 client (`src/services/socket/socketClient.ts`) managed by `useSocketConnection.ts`, configured with `transports: ['websocket']` only.
- **Location:** `@react-native-community/geolocation` wrapped in `src/services/location/locationService.ts` with `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION` declared in `android/app/src/main/AndroidManifest.xml`.
- **Payments:** `react-native-razorpay` `3.0.0` is already installed in `package.json`, **not yet wired into any screen or API module**.
- **QR Code:** `react-native-qrcode-svg` `6.3.59` is already installed in `package.json`, **not yet wired into any screen**.

### Backend (`Book-My-Table/Bookmytable-Backend/`)
- **Runtime:** Node.js (ES modules), Express `5.2.1`, Mongoose `9.6.1`, Socket.IO `4.8.3`, Razorpay `2.9.8`, Nodemailer `8.0.7`, ioredis `5.10.1`.
- **Entrypoints:**
  - `server.js`: creates `http.Server(app)`, calls `initSocket(server)`, exports `server`.
  - `api/server.js`: Vercel Functions entrypoint re-exporting `server` from `../server.js`.
  - `vercel.json`: `"fluid": true`, `"functions": { "api/server.js": { "maxDuration": 300 } }`, rewrite `/(.*)` → `/api/server`.
- **API Router:** `src/routes/api.router.js` mounts `/auth`, `/verification`, `/discovery`, `/users`, `/memberships`, `/booking`, `/bookings`, `/payments`, `/reviews`, `/interactions`, `/restaurants`, `/brands`, `/tables`, `/layouts`, `/menu-categories`, `/menu-items`, `/availability`, `/settings`, `/onboarding`, `/business-workspace`, `/logs`, `/pricing`, `/staff`, `/ai`, `/admin`.
- **AI Chatbot:** Exists under `Book-My-Table/bookmytable-recommendation/` and proxied via `/api/ai` — **explicitly deferred (P6)**.

---

## 2. Mobile-to-Backend Data Flow

```text
BookMyTable_App
  ├── Auth/Session: Keychain → tokenStore (in-memory cache) → apiClient Bearer header → /api/auth/* & /api/users/me
  ├── Discovery:    HomeScreen / ExploreScreen → discovery.api.ts → /api/discovery/{homepage-sections,search,nearby,cities,areas,:id,:id/menu}
  ├── Reviews:      RestaurantDetail / RestaurantReviews → reviews.api.ts → /api/reviews/restaurant/:branchId
  ├── Favorites:    useToggleFavorite + FavoritesSync → users.api.ts → /api/users/favorites[/:restaurantId]
  ├── Socket.IO:    useSocketConnection → socketClient.ts → wss://book-my-table-server-two.vercel.app/socket.io/  [BROKEN: HTTP 404]
  ├── Booking:      NOT INTEGRATED (BookingsScreen is placeholder; no booking.api.ts / payment.api.ts)
  └── Verification: NOT INTEGRATED (ProfileScreen shows read-only phone status; no OTP UI)
```

---

## 3. API Contract Mapping

| Mobile Feature | Method & Actual Backend Route | Auth | Mobile Integration Status | Backend Model(s) |
|---|---|---|---|---|
| Health Check | `GET /api/health` | Public | N/A | MongoDB connection |
| Customer Login | `POST /api/auth/login/web` | Public | **Integrated** (`auth.api.ts`) | `User` |
| Customer Signup | `POST /api/auth/signup` | Public | **Integrated** (`auth.api.ts`) | `User` |
| Forgot Password | `POST /api/auth/forgot-password` | Public | **Integrated** (`auth.api.ts`) | `User`, `VerificationToken` |
| Reset Password | `POST /api/auth/reset-password` | Public | **Integrated** (`auth.api.ts`) | `User`, `VerificationToken` |
| Verify Reset Token | `GET /api/auth/verify-reset-token?token=` | Public | **Integrated** (`auth.api.ts`) | `VerificationToken` |
| Current Profile | `GET /api/users/me` | JWT | **Integrated** (`users.api.ts`) | `User` |
| Update Profile | `PATCH /api/users/me` | JWT | **Missing** | `User` |
| Phone OTP Request (Profile) | `POST /api/users/me/phone/request` | JWT | **Missing** | `User` |
| Phone OTP Verify (Profile) | `POST /api/users/me/phone/verify` | JWT | **Missing** | `User` |
| Phone OTP Resend (Profile) | `POST /api/users/me/phone/resend` | JWT | **Missing** | `User` |
| Send/Verify Phone OTP (Public/Flow) | `POST /api/verification/send-phone-otp`, `/verify-phone-otp` | Public | **Missing** | `User`, `VerificationToken` |
| Homepage Sections | `GET /api/discovery/homepage-sections` | Public | **Integrated** (`discovery.api.ts`) | `DiscoveryRestaurant` |
| Search Restaurants | `GET /api/discovery/search` | Public | **Integrated** (omits `lat`/`lng` due to backend `$near`+`countDocuments` bug) | `DiscoveryRestaurant` |
| Nearby Restaurants | `GET /api/discovery/nearby?lat=&lng=&radius=&limit=&cuisine=&minRating=&sort=` | Public | **Integrated** (`ExploreScreen.tsx`) | `DiscoveryRestaurant` (`2dsphere` `$geoNear`) |
| Cities | `GET /api/discovery/cities` | Public | **Integrated** | `DiscoveryRestaurant`, `RestaurantBranch` |
| Areas | `GET /api/discovery/areas?city=` | Public | **Integrated** | `DiscoveryRestaurant`, `RestaurantBranch` |
| Restaurant Detail | `GET /api/discovery/:idOrSlug` | Public | **Integrated** | `DiscoveryRestaurant`, `RestaurantSettings`, `RestaurantBranch`, `Table` |
| Restaurant Menu | `GET /api/discovery/:idOrSlug/menu` | Public | **Integrated** | `MenuCategory`, `MenuItem` |
| Restaurant Reviews | `GET /api/reviews/restaurant/:branchId` | Public | **Integrated** (`reviews.api.ts`) | `Review` |
| Favorites List | `GET /api/users/favorites` | JWT | **Synced to store** (no dedicated UI screen yet) | `Favorite`, `DiscoveryRestaurant` |
| Add/Remove Favorite | `POST` / `DELETE /api/users/favorites/:restaurantId` | JWT | **Integrated** | `Favorite` |
| Table Availability | `GET /api/availability/:branchSlug?date=&guests=[&tableType=]` | Public | **Missing** | `RestaurantBranch`, `Table`, `Booking`, `TableLock` |
| Initiate Table Hold | `POST /api/booking/hold` | JWT + Phone Verified | **Missing** | `Booking`, `TableLock`, `Payment` |
| Release Table Hold | `POST /api/booking/release-hold` | JWT | **Missing** | `Booking`, `TableLock` |
| My Bookings | `GET /api/booking/my` (alias `/api/bookings/my`) | JWT | **Missing** (`BookingsScreen` placeholder) | `Booking` |
| Booking Detail | `GET /api/booking/:id` | JWT | **Missing** | `Booking` |
| Booking QR | `GET /api/booking/:id/qr` | JWT | **Missing** | `Booking` |
| Cancel Booking | `PATCH /api/booking/:id/cancel` | JWT | **Missing** | `Booking`, `TableLock` |
| Create Razorpay Order | `POST /api/payments/create-order` | JWT + Phone Verified | **Missing** | `Booking`, Razorpay API |
| Verify Razorpay Payment | `POST /api/payments/verify` | JWT | **Missing** | `Booking`, `Payment` |
| Razorpay Webhook | `POST /api/payments/razorpay/webhook` | HMAC-SHA256 | Backend only | `Booking`, `Payment`, `WebhookEvent` |
| Socket.IO Endpoint | `GET /socket.io/?EIO=4&transport=websocket|polling` | Optional JWT | **BROKEN on deployed Vercel** (returns Express HTTP 404) | Socket.IO + optional Redis Pub/Sub |

---

## 4. Feature Status Summary

### Working (code + live backend evidence)
- Backend REST API health & MongoDB connection (`GET /api/health` → `200 healthy`).
- Backend Discovery endpoints (`cities`, `homepage-sections`, `nearby` with `2dsphere` index verified for Delhi, Jaipur, Kota).
- Mobile Auth API client, Keychain session bootstrap, global 401 expiry handling.
- Mobile Home, Explore (Search mode), Restaurant Detail, Menu, Reviews, Info, Gallery, Location Picker (manual city/area).
- Mobile Favorites optimistic toggle and backend sync.

### Partially Working
- **Near You (`ExploreScreen` Nearby mode):** Backend `/api/discovery/nearby` works cleanly with `$geoNear` for Delhi (`royal-spice-hub-delhi`), Jaipur (`royal-spice-hub-jaipur`), and Kota (`amar-pujabi-kota`), returning `distanceMeters`. Mumbai appears in `/api/discovery/cities` yet `nearby?lat=19.076&lng=72.8777&radius=50000` returns `[]` (likely data coordinates missing or `[0,0]` or outside 50km). Physical device runtime behavior needs verification.
- **Profile (`ProfileScreen`):** Displays identity, loyalty, phone verification badge, and logout, but has no Edit Profile, Phone OTP verification flow, or Favorites list view.

### Broken
- **Socket.IO on Live Production Host (`https://book-my-table-server-two.vercel.app`):**
  - Live probe to `/socket.io/?EIO=4&transport=polling` returns **HTTP 404** JSON from Express: `{"success":false,"message":"Route GET /socket.io/?EIO=4&transport=polling not found"}`.
  - Live probe to `/socket.io/?EIO=4&transport=websocket` (with WebSocket Upgrade headers) returns **HTTP 404** JSON from Express: `{"success":false,"message":"Route GET /socket.io/?EIO=4&transport=websocket not found"}`.
  - Root cause: The currently deployed Vercel function is routing requests straight into the Express `app` (bypassing `initSocket(server)` attached to the `http.Server` instance).
- **Backend `searchRestaurantsData` with coordinates (`discovery.service.js:81-105`):** Uses `$near` inside `DiscoveryRestaurant.countDocuments(query)` which MongoDB forbids.

### Missing Implementations (Mobile)
- Complete Booking workflow (`availability.api.ts`, `booking.api.ts`, `payments.api.ts`, table/slot selection, hold timer, Razorpay checkout, server-side verification, booking confirmation, QR view, booking history, booking details, cancellation).
- Phone verification OTP UI (required by backend `isUserPhoneVerified` before booking/payment).
- Profile editing & Favorites list screen.
- Socket.IO event listeners/invalidation hooks wired into booking/availability queries.
- AI Chatbot integration (**explicitly deferred to P6**).

---

## 5. Identified Security Issues
1. **CORS Permissiveness (Backend):** Both `src/app.js:63` and `src/config/socket.js:255` fall back to `return callback(null, true);` for unknown origins in production. (Low risk for native mobile, moderate risk for browser CSRF/origin isolation.)
2. **Webhook Secret Fallback (Backend):** `payment.controller.js:214` falls back to `env.RAZORPAY_KEY_SECRET` if `env.RAZORPAY_WEBHOOK_SECRET` is unset. Separate secrets should be enforced in production.
3. **Client-side Booking Authorization:** Ensure mobile NEVER sends/trusts client-side `userId` or `amount`; backend `POST /api/booking/hold` and `POST /api/payments/create-order` already derive user from `req.user.id` and amount from `booking.grandTotal`.
4. **Socket.IO Authentication:** Backend `authenticateSocket` properly rejects invalid JWTs and validates `cleanId === user.id` on `join_user` — **good**, keep intact.

---

## 6. Root Causes (Summary)
1. **Socket.IO (P1):** Express catches `/socket.io/*` and returns 404 on Vercel because the live deployment is NOT routing HTTP/WebSocket traffic through the `http.Server` created in `server.js` (and Vercel serverless functions generally do not provide reliable persistent WebSocket connections without Fluid/dedicated hosting).
2. **Near You (P2):** Needs physical device GPS + permission test; additionally `searchRestaurantsData` has a `$near` + `countDocuments` bug, and Mumbai returns 0 results within 50km in live DB data.
3. **Booking Workflow (P3):** Not yet implemented in `BookMyTable_App` (`BookingsScreen` and `RestaurantDetailScreen` show explicit "coming soon" states), even though the backend transactional booking, hold, Razorpay, and QR endpoints already exist.

---

## 7. Recommended Implementation Order
1. **P1 — Socket.IO Root Cause & End-to-End Fix:** Investigate exact Vercel deployment behavior, verify local `http.Server` Socket.IO end-to-end (connect, auth, room isolation, event delivery, reconnect, logout, foreground/background), fix any mobile/backend client issues, and document the live Vercel hosting blocker accurately.
2. **P2 — Near You Functionality:** Fix backend `searchRestaurantsData` `$near`+`countDocuments` bug safely (or keep mobile strictly on `/discovery/nearby`), audit `locationService.ts` and `ExploreScreen.tsx` edge cases, test on physical device `V2437`, and write `NEAR_YOU_IMPLEMENTATION_REPORT.md`.
3. **P3 — Complete Booking Workflow:** Build `availability.api.ts`, `booking.api.ts`, `payments.api.ts`, `verification.api.ts`, Booking flow screens (Date/Guests/Slots/Tables → Phone Verification gate if needed → Hold & 10-min countdown → Razorpay checkout → Server verification → Confirmation + QR), and full `BookingsScreen` history/detail/cancellation.
4. **P4 — Remaining Features:** Profile editing, Favorites list screen, password/verification UX, audit every screen & edge case.
5. **P5 — Physical Device Regression Testing:** Full verification on `10MF68FG300002G` (`V2437`), backend regression tests, and `MOBILE_PRODUCTION_READINESS_REPORT.md`.
6. **P6 — AI Chatbot Integration:** Deferred.
