# PROJECT_OVERVIEW

## 1. Product

**BookMyTable** is a restaurant discovery and table-reservation platform. Customers discover restaurants, check real-time table availability, place an atomic temporary hold on selected tables, pay online via Razorpay, and receive a confirmed reservation with a secure QR check-in pass. Restaurants (brand/owner/staff portals) and platform admins have separate portals — **out of scope for this project**.

This project delivers **Phase 1 of the mobile programme: the BookMyTable Customer Android application.** The Restaurant Management app (Phase 2) and Admin app (Phase 3) are explicitly not part of this codebase.

## 2. Scope boundaries (enforced)

| Folder | Access |
|---|---|
| `Book-My-Table/` | **Read-only reference.** No file modified, no dependency installed, no DB touched, no deploy. |
| `BookMyTable_App/` | **The only development target.** All new code, config, docs and tests live here. |
| Any other folder in `PROJECTS/` | Not inspected, not used. |

Secrets: the backend `.env` was **not** read; only `.env.example` was inspected. No credential, key or token from the existing project is copied into the mobile app.

## 3. Existing system (reference) — summary

### 3.1 Backend — `Book-My-Table/Bookmytable-Backend`
- **Runtime:** Node.js (ESM), Express 5.2, MongoDB via Mongoose 9.6, Redis (optional — pub/sub for Socket.IO and staff rate limiting).
- **Structure:** modular monolith — `src/modules/<domain>/{*.routes,*.controller,*.service,*.validation}.js`, mounted under `/api` by `src/routes/api.router.js`.
- **Entry points:** `server.js` (standalone + Vercel handler, initialises Socket.IO via `src/config/socket.js`) and `src/app.js` (Express app, CORS, raw-body capture for webhook signatures, `/health`, `/api/health`).
- **Integrations:** Razorpay REST API (orders, signature verification, webhook reconciliation), Cloudinary + Multer (avatar/menu/restaurant images), Nodemailer (Gmail) with a DB-backed notification log, Google OAuth ID-token verification, Gemini (AI descriptions — not customer-relevant), Socket.IO 4.8.
- **Customer-relevant modules:** `auth`, `verification`, `user`, `discovery`, `restaurant` (public subset), `settings` (public GET), `availability`, `booking`, `payments`, `review`, `notification` (outbound only), `config/socket.js`.

### 3.2 Customer web app — `Book-My-Table/Bookmytable-Frontend/web`
- Vite + React 18 SPA, React Router 6, TanStack Query 5, Zustand 5, Axios, Tailwind CSS 3 + shadcn/Radix UI, Framer Motion/GSAP, `socket.io-client`, `qrcode.react`, Razorpay Checkout.js (`index.html`), Sonner toasts.
- Customer routes: `/` (cinematic hero), `/discover`, `/search`, `/near-me`, `/top-rated`, `/new-openings`, `/restaurant/:slug` (detail + menu + reviews), `/restaurant/:slug/book` (booking), `/restaurant/:slug/checkout` (hold → Razorpay → verify), `/book/:id` (legacy), `/booking-confirmation/:id`, `/booking-history`, `/favorites`, `/notifications`, `/profile/*` (bookings, favorites, rewards, activity, notifications, preferences, settings → contact verification / update password / deactivate), auth pages (`/login`, `/signup`, `/forgot-password`, `/reset-password`), info pages (`/about`, `/privacy`, `/terms`, `/support`, `/security`, `/careers`).
- A separately built admin/partner portal lives in `Book-My-Table/Bookmytable-Frontend/admin` and the partner/brand/owner routes inside `web` — **not customer features, not migrated.**

### 3.3 Mobile app — `BookMyTable_App` (current state)

| Item | Actual state (verified) |
|---|---|
| Framework | React Native **0.89.1**, React **19.3.0** (bare CLI project, `@react-native-community/cli` 21.1.2) |
| Android config | `applicationId com.bookmytable_app`, namespace same, `minSdk 24`, `compileSdk/targetSdk 37`, `buildTools 37.0.0`, `ndk 28.2.13676358`, Kotlin 2.3.21 |
| Rendering | New Architecture enabled (`newArchEnabled=true`), Hermes enabled, edge-to-edge enabled |
| Entry | `index.js` → `App.jsx` (placeholder screen: `<Text>hello bhaiyo</Text>`) |
| TypeScript | `tsconfig.json` extends `@react-native/typescript-config`; source currently JSX (template had `App.tsx`, user replaced with `App.jsx`) |
| Dependencies | Only `react`, `react-native`, `@react-native/new-app-screen`, `react-native-safe-area-context`. **No navigation, no query client, no storage, no maps, no payments SDK.** |
| Android signing | `release` build type uses `signingConfigs.debug` (template default) — **must be replaced with a release keystore passed via env/gradle properties, never committed** |
| App identity | Label `BookMyTable_App` (`strings.xml`), launcher name from `app.json`. Needs branding to **BookMyTable** |
| Git | Single commit "Initial commit"; working tree has the template `App.tsx` deleted and `App.jsx` added |
| Tests | Jest 29 + `react-test-renderer`; only the template `__tests__/App.test.tsx` (references deleted `App.tsx`) |

**Conclusion:** the React Native project is a clean, current template. Everything customer-facing in `src/` must be built; existing configuration is preserved and extended.

## 4. Existing functionality vs. what must be built

### 4.1 Already provided by the production backend (reuse unchanged) ✅
- Email/password login, signup, Google login endpoint, forgot/reset password, token validation.
- JWT auth (`Authorization: Bearer`, 7-day expiry) and `protect` middleware.
- Phone verification for the logged-in user (`/api/users/me/phone/request|verify|resend`) — the gate required by booking and payments.
- Profile read/update, avatar upload, change password, email change flow, account deactivation.
- Favorites list/add/remove.
- Discovery: homepage sections, search, nearby (geo), cities, areas, restaurant details (incl. settings + tables), menu, public reviews.
- Availability engine per branch slug/date/guests (returns tables + available slots).
- Atomic booking hold with Razorpay order creation (10-min hold configurable), hold release, server-authoritative pricing (5% tax), double-booking prevention.
- Payment verification (HMAC signature), webhook reconciliation (idempotent, amount/currency validation, expired-hold recovery, refund-pending state), confirmation email, real-time broadcast.
- My bookings, booking by id, cancel with policy check, booking QR pass data, QR check-in window.
- Reviews: submit (gated on completed/checked-in visit), fetch by booking, edit, delete, public restaurant review list with summary.

### 4.2 Missing / limited on the backend (cannot be built honestly without approval) ❌/⚠️
| Gap | Effect on mobile | Proposal |
|---|---|---|
| No customer notification center API; no push token registration; no FCM sending | Notifications screen can only be **local/derived** (socket events + booking status), not persistent history or push | BC-01 |
| **No SMS gateway** — `sendPhoneOTP` only `console.log`s the OTP | Customers cannot receive the OTP needed to verify phone → booking/payment blocked in real use | BC-01A / urgent ops decision |
| Signup does not trigger email verification; email-OTP routes are broken (`verifyEmailOTP` missing, storage/lookup key mismatch) | Mobile cannot offer a working "verify email" step at signup | BC-02 |
| Search lacks `sort`, `minRating`, price-range, open-now filters; no suggestions endpoint | Filter sheet limited to city / area / cuisine / q; suggestions derived from cities/areas/cuisines | BC-03 |
| No endpoint listing the user's own reviews | "My reviews" shown only through each booking's embedded `review` / `hasReviewed` | BC-04 (optional) |
| No saved-address book | No "Saved addresses" screen | Not planned (unsupported) |
| No refresh token / logout endpoint | 7-day JWT; on 401 the app signs out locally | BC-05 (deferred) |

### 4.3 Must be built in `BookMyTable_App` 🧭
Design system, navigation, all customer screens, API client + caching, secure token storage, auth/session bootstrap, location & map experience, booking & Razorpay payment flow (native SDK), booking management with QR pass, favorites, reviews, profile/settings, static info pages, error/empty/offline states, tests, signed release APK + GitHub Releases distribution setup.

## 5. Headline architectural decisions (details in `IMPLEMENTATION_PLAN.md`)

1. **TypeScript-first** React Native codebase under `src/` (keep `index.js` entry; migrate `App.jsx` → `App.tsx`).
2. **React Navigation** (native stack + bottom tabs) with typed route params.
3. **TanStack Query** for server state + **Zustand** (or small contexts) for client state (auth, location, favorites, booking draft).
4. **Axios** singleton with interceptors for Bearer token, normalized errors and global 401 handling.
5. **react-native-keychain** for the JWT (never AsyncStorage); AsyncStorage for non-sensitive flags/preferences.
6. **React Hook Form + Zod** for forms.
7. **Razorpay**: existing backend order + verify contract is reused; on-device checkout via `react-native-razorpay` **subject to a compatibility spike on RN 0.89 / New Architecture** (fallback: minimal custom native module wrapping the Razorpay Android SDK).
8. **Maps**: Google Maps via `react-native-maps` (needs API key) vs. MapLibre/OSM — decision gate in Milestone 1; the app must remain usable if maps are unavailable.
9. **No backend modifications** during Phase 3; contracts stay exactly as documented in `BACKEND_API_AUDIT.md`.

## 6. Key risks

| Risk | Severity | Mitigation |
|---|---|---|
| SMS OTP not actually delivered in production | **High** (blocks booking) | Escalate to backend owner; proposal BC-01A; verify before release |
| Razorpay SDK incompatibility with RN 0.89 / New Arch | High | Milestone 1 compatibility spike; custom native module fallback |
| Maps API key / billing prerequisites | Medium | Google Maps key via secure local config; MapLibre fallback; manual location selection always available |
| Release APK signed with debug key | High (security) | Proper `release` signing from env/gradle props; keystore in `.gitignore`; verify `apksigner` |
| Production API base URL / Razorpay keys unknown to mobile dev | Medium | ❓ Unverified — must be confirmed by owner; never hard-code secrets; Razorpay `keyId` comes from backend at runtime |
| Password-reset links point to web (`${WEB_URL}/reset-password?token=`) | Medium | Mobile deep link handling + "paste token" fallback; optionally BC-05 deep-link config |
| New Architecture library compatibility (maps, razorpay, keychain, permissions) | Medium | Compatibility spike in Milestone 1 before UI work depends on them |

## 7. Related documents

- API contract details → [BACKEND_API_AUDIT.md](./BACKEND_API_AUDIT.md)
- Compatibility of each feature → [MOBILE_API_COMPATIBILITY.md](./MOBILE_API_COMPATIBILITY.md)
- Change requests → [BACKEND_CHANGE_PROPOSALS.md](./BACKEND_CHANGE_PROPOSALS.md)
- Plan → [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) · [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md)
