# BookMyTable Customer Android App — Combined Report: Phase 0 + Phase 1 + Phase 2, and What Phase 3 Is

**Report date:** 18 December 2026
**App workspace:** `C:\Users\rahul\OneDrive\Desktop\PROJECTS\BookMyTable_App`
**Read-only reference:** `C:\Users\rahul\OneDrive\Desktop\PROJECTS\Book-My-Table` (no files modified)
**Git state:** all work uncommitted on top of initial commit `e727bee`

---

## 1. At-a-glance phase status

| Phase | Name | Status | Main output |
|---|---|---|---|
| **0** | Discovery & audit | ✅ **Complete** | Read-only audit of the existing backend, customer web app, design system and current RN project |
| **1** | Documentation | ✅ **Complete** (decision gates D2–D9 remain open) | Full architecture/design/API/compatibility/roadmap document set in `docs/` |
| **2** | Foundation | ✅ **Substantially complete** — build & code verified; real-backend/device integration and a few foundation items still open | Config, theme, navigation, API layer, auth/session, tests, debug APK, and first vertical slice (Home/Explore/Restaurant) |
| **3** | Feature delivery | ⏳ **Next phase — partially started** (Discover slice and basic auth already built early; not yet demoed on staging) | Complete P0/P1 features: booking, Razorpay payment, My Bookings, QR pass, reviews, profile completion |
| 4 | Hardening & QA | Not started | Accessibility, performance, security, regression, E2E |
| 5 | Release & distribution | Not started | Signed APK via GitHub Releases (not Play Store) |

---

## 2. Phase 0 — Discovery & audit (✅ complete)

**Goal:** understand the existing system and the target React Native project before writing code; make **no changes** to the reference backend/web project.

**What was done:**
- Read-only inspection of `Book-My-Table/Bookmytable-Backend` and `Bookmytable-Frontend/web` plus the initial `BookMyTable_App` template (RN 0.89.1, React 19.3.0, TypeScript, New Architecture/Hermes enabled, containing only the placeholder "hello bhaiyo" screen).
- Audited every customer-relevant API: `/api/auth`, `/api/users`, `/api/discovery`, `/api/restaurant`, `/api/reviews`, `/api/availability`, `/api/booking`, `/api/payments`, `/api/verification`, `/api/settings`, Socket.IO events, response envelopes and error shapes.
- Extracted the design system (warm cream `#fbfaf9`, primary red `#df2316`, ink `#0f1729`, typography, radii, shadows, component inventory) from the web app.
- Mapped every customer web screen to mobile screens (`A-`, `H-`, `E-`, `R-`, `B-`, `K-`, `F-`, `P-`, `I-`) and flagged which backend gaps need proposals.
- Confirmed no secrets were read (backend `.env` untouched; only `.env.example` inspected).

**Key findings (recorded in the docs):**
- Backend is mature: JWT auth, discovery/search/nearby, availability, atomic table holds, Razorpay orders/verification/webhooks, booking lifecycle, cancellation, QR check-in, reviews, favourites, profile.
- **Phone verification is mandatory before booking/hold/payment**, but **no SMS gateway is integrated** — OTP is only logged to the server console (needs decision D2 / backend proposal BC-01A).
- No customer notifications centre/push backend (BC-01); email verification incomplete (BC-02); search filtering limited to `q, city, area, cuisine, page, limit` (BC-03); no saved addresses, no "my reviews" endpoint, no token refresh (BC-04..06).
- Android release identity/signing not production-ready: `applicationId com.bookmytable_app`, template label, release signed with debug key.

**Outputs:** raw findings fed Phase 1 docs; no backend or web files modified.

---

## 3. Phase 1 — Documentation (✅ complete; gates open)

**Goal:** produce the complete written plan before implementation, isolating all backend gaps as proposals awaiting approval.

**Documents produced (all in `BookMyTable_App/docs/`):**

| # | Document | Purpose |
|---|---|---|
| 0 | [README.md](./README.md) | Documentation index and status legend |
| 1 | [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | Product, scope boundaries, existing system summary |
| 2 | [EXISTING_WEB_ARCHITECTURE.md](./EXISTING_WEB_ARCHITECTURE.md) | Backend + web architecture, customer flows, real-time |
| 3 | [BACKEND_API_AUDIT.md](./BACKEND_API_AUDIT.md) | Every customer-relevant endpoint, envelopes, auth, models, quirks |
| 4 | [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) | Design tokens and their mobile translation |
| 5 | [MOBILE_SCREEN_INVENTORY.md](./MOBILE_SCREEN_INVENTORY.md) | Full customer screen inventory mapped to backend support |
| 6 | [MOBILE_NAVIGATION_ARCHITECTURE.md](./MOBILE_NAVIGATION_ARCHITECTURE.md) | Navigation tree, tabs, stacks, modals, deep links, back handling |
| 7 | [MOBILE_API_COMPATIBILITY.md](./MOBILE_API_COMPATIBILITY.md) | Feature-by-feature API compatibility matrix and workarounds |
| 8 | [BACKEND_CHANGE_PROPOSALS.md](./BACKEND_CHANGE_PROPOSALS.md) | Additive, backward-compatible proposals BC-01A, BC-01..BC-06 — **awaiting approval** |
| 9 | [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) | Phases 2–5, milestones, gates, tests, Definition of Done |
| 10 | [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) | Folder structure, dependencies, state, testing architecture |
| 11 | [ENVIRONMENT_CONFIG.md](./ENVIRONMENT_CONFIG.md) | Build-time env injection, debug/release rules, what is not configured |
| 12 | [spikes/razorpay.md](./spikes/razorpay.md) | Razorpay RN 0.89 / New Architecture compatibility spike |
| 13 | [PROJECT_STATUS_REPORT.md](./PROJECT_STATUS_REPORT.md) | Point-in-time milestone status report |
| 14 | [PHASE_0_2_AND_PHASE_3_REPORT.md](./PHASE_0_2_AND_PHASE_3_REPORT.md) | This combined report |

**Decision gates from Phase 1:** D1 stack approved and implemented. Still open/blocked:
- **D2** SMS/OTP delivery (BC-01A) — required before real booking
- **D3** Razorpay runtime compatibility + test keys
- **D4** maps provider (deferred; Google Maps deep links used)
- **D5** Google Sign-In (deferred)
- **D6** final `applicationId`, app icon/splash, release keystore and GitHub Releases
- **D7/D9** staging/production URLs and test accounts; approval of backend proposals
- **D8** static content copy approved, screens not built yet

**Backend modifications:** **none** — all proposals remain documents only.

---

## 4. Phase 2 — Foundation (✅ substantially complete)

**Goal:** buildable, tested React Native foundation with theme, navigation skeleton, API/auth core, and working first flows against the documented contracts.

### 4.1 What was delivered

| Area | Delivered |
|---|---|
| **Project hygiene** | TypeScript entry `App.tsx` replacing template `App.jsx` + stale test; strict `tsconfig.json` with `@/* → src/*`; ESLint config; app name `BookMyTable` in `strings.xml` and `app.json` displayName; Jest + RNTL test setup with global mocks |
| **Environment config (D7)** | Gradle `BuildConfig` fields (`BMT_API_URL`, `BMT_SOCKET_URL`, `BMT_ENVIRONMENT`) exposed via native Kotlin module `BMTBuildConfigModule`; resolution order: Gradle property → env var → gitignored `android/bmt.properties` → debug fallback `10.0.2.2:5000`; release has **no fallback** and fails fast if URLs are missing; `src/config/env.ts` normalises API `/api` suffix and socket origin |
| **Dependencies (D1)** | React Navigation 7 (native-stack, bottom-tabs), react-native-screens, gesture-handler, safe-area-context, TanStack Query 5, Zustand, Axios, react-hook-form + Zod, Keychain, AsyncStorage, NetInfo, geolocation, Reanimated 4 + worklets, bottom-sheet, SVG, QR code lib, lucide icons, `react-native-razorpay@3.0.0`; **no downgrades, New Architecture + Hermes + edge-to-edge kept** |
| **Design system & shell** | Theme tokens, typography, spacing, radii, shadows; UI primitives (`Button`, `IconButton`, `TextField`, `Card`, `Badge`, `Chip`, `Avatar`, `Skeleton`, `EmptyState`, `ErrorState`, `ConfirmDialog`, `RemoteImage`, toast host, etc.); root stack `Welcome/Login/Signup/ForgotPassword/ResetPassword/MainTabs`; 4 bottom tabs `HomeTab/ExploreTab/BookingsTab/ProfileTab`; deep link scheme `bookmytable://`; providers, offline banner |
| **HTTP/data layer** | Axios client with 15 s timeout, envelope unwrapping, typed `ApiError`, retry-once, single-flight 401 session-expiry event; query keys module; Keychain-only JWT storage with in-memory cache; cached profile snapshot `bmt.profile.v1`; session bootstrap/establish/clear; optimistic sign-in with background `/users/me` |
| **Stores** | Auth store, auth-flow origin store (return to browse after login), favorites store (optimistic toggle + rollback + pending favorite after sign-in), location store (manual city/area or GPS, persisted `bmt.location.v1`), toast store |
| **Auth screens** | Welcome, Login, Signup, Forgot Password (honest website-link copy), Reset Password with deep link or manual token paste; Zod validation; password-only (no Google/OTP claims) |
| **Home** | Location chip + manual picker sheet + explicit-action GPS; real `/discovery/homepage-sections`; sections/rails; auth prompt |
| **Explore** | Search (350 ms debounce), infinite pagination, nearby mode (`lat/lng/radius/minRating/sort`), mode-aware filters, recent searches (`bmt.recentSearches.v1`, max 8), honest empty/error states |
| **Restaurant slice** | Detail (hero gallery, info, about expand/collapse, menu preview, review preview, favourite toggle, share sheet, Google Maps deep link, "booking coming next" alert), Menu (categories, veg/non-veg, availability, prices/variants/add-ons), Reviews (summary, breakdown, sort, load more), Info (address, call, hours, policies), Gallery (paged viewer, counter, close) |
| **Favorites** | Sync component hydrating `/users/favorites`; optimistic heart on cards/detail; signed-out tap routes to Login with pending favourite applied after sign-in |
| **Profile & Bookings** | Profile: signed-out sign-in prompt; signed-in read-only identity, verified/unverified phone badge with honest SMS notice, loyalty card if present, confirmed logout clearing local session/token/snapshot/favourites and resetting to Welcome. Bookings: signed-out sign-in prompt; signed-in honest "online table booking is coming next" state, no fake bookings |
| **Razorpay (D3) spike** | `react-native-razorpay@3.0.0` installed and compiled in debug **and** release with New Architecture/Hermes; codegen spec `RNRazorpayCheckoutSpec`, Java compile, AAR outputs verified; **not imported by any screen yet; no runtime checkout test** (no test keys/orders/backend) — see [spikes/razorpay.md](./spikes/razorpay.md) |
| **Maps (D4)** | Google Maps deep links only: `https://www.google.com/maps/search/?api=1&query=lat,lng`; no paid map SDK/API key |
| **Tests** | 10 Jest suites / 110 tests covering API client, session expiry, auth forms, favourites, Home, Explore, restaurant screens (24 tests), Profile/Bookings, utilities |
| **Docs** | Status report, env config, Razorpay spike, roadmap progress log, this combined report |

### 4.2 Verification results (final, 18 Dec 2026)

| Check | Result | Evidence |
|---|---|---|
| `npx tsc --noEmit` | ✅ **0 errors** | Run after all changes including Babel fix |
| `npx eslint .` | ✅ **0 errors**, 47 non-blocking warnings (`no-void` / unused-disable) | Run after all changes |
| `npx jest --ci --runInBand --testTimeout=15000` | ✅ **10 suites / 110 tests passed** (123.7 s) | Rerun after Babel plugin addition |
| `assembleDebug` | ✅ **BUILD SUCCESSFUL in 29m 54s** (467 tasks, 4 ABIs) | `android/app/build/outputs/apk/debug/app-debug.apk` — 226,698,405 bytes, 18 Dec 2026 20:58 |
| `assembleRelease --dry-run` without URLs | ✅ Fails fast in 14 s with `GradleException` naming `BMT_RELEASE_API_URL` / `BMT_RELEASE_SOCKET_URL` | `android/app/build.gradle` line 65 guard |
| `assembleRelease` compile spike with dummy URLs (`https://example.invalid/...`), arm64-v8a only | ✅ **BUILD SUCCESSFUL in 10m 58s** (560 tasks) | `android/app/build/outputs/apk/release/app-release.apk` — 36,571,406 bytes, 18 Dec 2026 22:15. **Spike artifact only**: dummy URLs, debug signing config, single ABI — not for distribution |
| Razorpay compile (debug + release) | ✅ `:react-native-razorpay:compileDebugJavaWithJavac`, `bundleDebugAar`, `compileReleaseJavaWithJavac`, `bundleReleaseAar`, `assembleRelease` succeeded | AAR produced; runtime checkout not exercised |
| Emulator (`Pixel_9`, Android 17, x86_64, headless) | ⚠️ Booted (`sys.boot_completed=1`) and debug APK installed (`Success`); full interactive UI walkthrough not completed | Only AVD present; no `Pixel_8_Pro`; no backend; headless software rendering under host memory pressure |
| Real staging integration | ❌ Blocked — no staging URL/credentials, no local backend running | D7/D9 |

### 4.3 Real issues found during Phase 2 verification and fixes

1. **Windows CMake/Ninja 260-character path failure** — fixed without touching `node_modules` or New Architecture:
   - Android SDK CMake 3.22.1 bundles Ninja 1.10.2, which rejected the ~404-character gesture-handler codegen object path (`Filename longer than 260 characters`).
   - Installed SDK package `cmake;3.31.6` (bundles Ninja 1.12.1, long-path capable) via `sdkmanager` and pointed AGP to it in git-ignored, machine-local `android/local.properties` (`cmake.dir=.../Sdk/cmake/3.31.6`).
   - Tried and rejected: `subst S:` short-drive mapping (React Native codegen fails with mixed path roots `S:\` vs `C:\`), and a root Gradle subproject hook (`It is too late to set version` in AGP 9).
   - Every Windows machine/CI agent building this repo needs the same `cmake.dir` or a short project path. Documented in [ENVIRONMENT_CONFIG.md](./ENVIRONMENT_CONFIG.md) §5.
2. **Release JS bundle failure on Zod v4 ESM** — first `assembleRelease` failed at `:app:createBundleReleaseJsAndAssets`: `zod/v4/classic/external.js: Export namespace should be first transformed by @babel/plugin-transform-export-namespace-from`. Added `@babel/plugin-transform-export-namespace-from` (already present transitively at 7.29.17) as an explicit devDependency and first plugin in `babel.config.js`; worklets plugin remains last. Release rebuild then succeeded.
3. **Lint cleanup** — removed unused imports/params in `RestaurantCard.tsx`, `ResetPasswordScreen.tsx`, `toastStore.ts`, `account.test.tsx`.
4. **Emulator debug-only permission prompt understood** — Android 17 shows a nearby-devices prompt for `ACCESS_LOCAL_NETWORK` from React Native 0.89.1's **debug** manifest (needed to reach the Metro dev server; `adb reverse` loopback is exempt). Confirmed absent from the release manifest merge (0 occurrences). Not a BookMyTable feature.

### 4.4 Phase 2 exit-gate assessment (honest)

| Planned exit item | Status |
|---|---|
| TypeScript + lint + tests green, strict config | ✅ |
| Dependency stack installed on RN 0.89.1 / New Arch, nothing downgraded or disabled | ✅ |
| Debug APK builds and installs | ✅ built + installed on `Pixel_9` |
| Debug APK launches to the app UI on emulator, screenshots recorded | ⚠️ Partially — launch and permission prompt observed; reliable full UI walkthrough not yet completed (host RAM contention during concurrent release build; no backend) |
| Milestone 2.2: Razorpay spike **including test-key order/callback run in debug+release** | ⚠️ Compile/debug+release integration proven; runtime checkout with test keys **not done** (D3) |
| Milestone 2.2: release signing reads `key.properties` and fails if missing (no debug-key fallback) | ❌ Not implemented — release build type still uses `signingConfigs.debug` (D6 deferred); currently safe only because placeholder artifacts are not distributed |
| Milestone 2.4: login → home → logout works on device with **real API**, token persists across restarts in Keychain, 401 returns to login | ⚠️ Logic and mocked tests complete (110 tests); **live API run blocked** — no reachable backend/staging URL (D7/D9) |
| Environment separation debug/release | ✅ (debug defaults `10.0.2.2:5000`; release requires explicit URLs) |

**Conclusion:** Phase 2 foundation is built and verified as far as possible without a backend environment; the formal "against real API on device" exit gate, the runtime Razorpay smoke test and D6 release-signing fail-safe remain open. The first Phase 3 Discover slice was pulled forward and implemented during Phase 2.

### 4.5 Known limitations at end of Phase 2

- No booking, availability, hold, payment, QR, cancellation or review-submission flows yet.
- Profile is read-only (no edit/avatar/password change/email change/deactivate); no Favorites list screen; no static About/Help/Terms/Privacy/Contact pages (D8 approved, not built); no notifications centre.
- `react-native-razorpay`, `react-native-qrcode-svg`, `svg`, `socket.io-client` compile but QR/payment screens do not exist; Razorpay and socket are not imported by UI yet.
- `applicationId` still template; release uses debug signing; no launcher icons/splash; no GitHub Releases workflow.
- Debug APK is 226.7 MB (4 ABIs, uncompressed dev defaults); release spike APK is 36.6 MB (arm64-v8a, bundled Hermes JS, placeholder URLs, debug-signed).
- Jest emits non-fatal React `act(...)` warnings from React Query timers; all assertions pass.
- First build from scratch is slow (~30 min debug; ~11 min release arm64-only) on this machine; incremental builds are faster.
- Windows developers need CMake 3.31.6 via `android/local.properties` (see §4.3).

---

## 5. Phase 3 — Feature delivery (what it is)

From [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) §3. **Goal:** complete every P0/P1 customer feature against the real, approved backend. Each milestone ships only when its screens handle loading / empty / error / offline states, have accessibility labels, and have tests. **No fake API data**; any contract mismatch becomes a bug/proposal, never a workaround. Each milestone must be demoed on an Android emulator **and a physical device** against staging/approved backend.

### Milestone 3.1 — Auth completion & profile basics (P0)
- Polish `A-01`–`A-05`; optional `A-06` Google Sign-In only if D5 cleared.
- Phone verification flow (`B-04`/`P-03`): request OTP → verify → resend, handling `OTP_DISPATCH_FAILED`; without BC-01A/real SMS on the chosen environment this must show an honest delivery failure on real devices.
- Profile hub with loyalty (`P-01`), edit profile incl. avatar upload (`P-02`), change password (`P-05`), logout (`P-08`), deactivate (`P-07`), email change (`P-04`).
- Hooks: `useMe`, `useUpdateProfile`, `useUploadAvatar`, `useRequestPhoneOtp`, `useVerifyPhoneOtp`, `useResendPhoneOtp`, `useChangePassword`, `useDeactivate`, email change.
- Tests: Zod schemas, form validation, mocked phone-OTP flow, logout/deactivate teardown.
- **Exit:** signed-in user can edit profile, change password, verify phone (when SMS exists on that environment), log out and back in; session survives restart.
- **Already built early:** Welcome/Login/Signup/Forgot/Reset, read-only Profile and logout. **Remaining:** OTP flow, profile edit/avatar/password/email/deactivate, live API verification.

### Milestone 3.2 — Discover: Home, Explore, Restaurant (P0/P1)
- Home (`H-01`): location chip (`L-01`/`E-03`), search entry, cuisine chips, homepage rails with skeletons/empty/error/pull-to-refresh; optional "Nearby you" rail.
- Explore (`E-01`): debounced search (350 ms), pagination, Nearby mode with GPS permission, sort/minRating/radius only in Nearby mode; Filters bottom sheet (`E-02`) showing supported filters only; recent searches (`E-05`); optional map browse (`E-04`, P2, depends on D4).
- Restaurant: detail (`R-01`), menu (`R-02`), reviews sort+paginate (`R-03`), hours & policies (`R-04`), gallery (`R-05`); Favorites list + optimistic toggle (`F-01`).
- Tests: `restaurantId` vs discovery id vs slug mapping, search param builder, pagination reducer, screen tests with mocked hooks, pull-to-refresh/error retry.
- **Exit:** browse → search → filter → detail → menu → reviews → favourite works on device against approved backend; favourite persists after restart (server-backed).
- **Already built early:** almost all Home/Explore/Restaurant screens, info, gallery, recent searches, optimistic favourite toggle and sync. **Remaining:** Favorites list screen (`F-01`), final polish/audit items, and the live backend/device demo.

### Milestone 3.3 — Booking, hold, Razorpay & confirmation (P0 — critical path)
- `B-01` Booking screen: date strip (next 30 days), guests stepper, available slots, table cards grouped by type/section, multi-select with capacity gating (`availableSlots.includes(time)`), special requests, Socket.IO subscription with debounced invalidation and selection pruning, socket cleanup.
- `B-02` Auth gate + draft restore; pre-check phone verification from `me`.
- `B-03` Checkout review: summary, estimate note, "Hold table & pay"; `PHONE_VERIFICATION_REQUIRED` → `B-04`; `409 TABLE_UNAVAILABLE` → refresh/bounce; `PLAN_LIMIT_EXCEEDED` messaging.
- `B-04` phone gate reuse; `B-05` payment overlay: create hold → Razorpay checkout (native bridge from spike) → `payments/verify` → success; dismiss/failure → release hold (checking `success`) → `B-07`; verification-in-doubt recovery by polling booking detail (never blindly release).
- `B-06` success screen with navigation reset; `B-07` failed/expired.
- Tests: pure selection rules and clearly-labelled price estimate, state-machine tests for the payment overlay (success, dismiss, failure, verify network error, 409, phone-required), mocked Axios hold+verify integration, manual/scripted contract checks against staging.
- **Prerequisites:** D2 (SMS or staging OTP mechanism), D3 decision + Razorpay test keys on the environment.
- **Exit:** on a physical Android device a phone-verified test user completes availability → hold → Razorpay test payment → verify → confirmed booking visible in My Bookings; dismiss path releases hold and restores availability.

### Milestone 3.4 — Post-booking: My Bookings, QR pass, cancel, reviews (P0/P1)
- `K-01` My Bookings with client-derived tabs (Upcoming/Pending/Completed/Cancelled), pull-to-refresh, focus refresh, `join_user` socket invalidation, cards with status badges and contextual actions.
- `K-02` Booking detail (status banner, price breakdown, action gating); `K-03` QR check-in pass (SVG QR, `checkInState` banners, countdowns, keep-awake, optional brightness, `INELIGIBLE_STATUS` handling).
- `K-04` Cancel sheet with policy copy/reason/confirm, server policy errors surfaced, availability/bookings invalidation.
- `K-05` write review (eligibility gating + reasons, 3 star inputs, optional text, overall preview); `K-06` edit/delete; `P-06` My Reviews derived from `/bookings/my`.
- Tests: booking grouping boundary/timezone tests, QR state rendering for all `checkInState` values, eligibility message mapping, cancel sheet tests.
- **Exit:** confirmed booking shows a working QR in window state computed from server times; cancellation succeeds before policy cutoff and shows server error inside it; review create/edit/delete round-trips on an eligible test booking.

### Milestone 3.5 — Profile completion, info pages & polish (P1/P2)
- Static info screens `I-01`–`I-04` from approved copy (D8); support links from config.
- Polish `E-05`/`H-01` shared rails/cards; "Book again" from `K-02` prefills the booking screen.
- Audit empty/error/offline states, skeletons, Android back handling across all screens.
- **Exit:** full screen inventory has P0/P1 complete; P2 items explicitly deferred or done.

### Phase 3 prerequisites and gates
- **D2:** SMS/OTP mechanism or staging OTP arrangement before any real booking test.
- **D3:** confirm Razorpay runtime bridge with test keys on staging.
- **D7/D9:** staging URLs + test accounts (and approval if backend proposals such as BC-01A are to be implemented — **no backend changes yet**).
- **D8:** static content copy for info screens.
- **D5:** optional Google Sign-In.

---

## 6. What comes after Phase 3 (brief)

- **Phase 4 — Hardening & QA:** coverage target ≥70 % on services/utils/booking logic; E2E smoke path (Maestro/Detox) against staging; accessibility (TalkBack, 48 dp targets, 1.3× font scale, contrast); performance/cold start/Hermes bundle review; reliability edge cases (app killed during Razorpay, network drop, verify failure polling); security (no secrets in repo/history, release not debug-signed, `usesCleartextTraffic=false`, logs without tokens/OTPs); regression on low-end API 26-ish and current Android.
- **Phase 5 — Release & distribution (GitHub Releases APK, not Play Store):** final branding/icons/splash/name/version, final `applicationId`, release keystore + `key.properties`/CI secrets, release build with production URLs, tag + release notes + APK + SHA-256 on GitHub Releases, clean-device smoke test, upgrade test, post-release rollback plan. Out of scope: Play Store, AAB, iOS, restaurant/admin apps.

---

## 7. Immediate next steps

1. Restart AVD `Pixel_9` alone and complete a clean emulator walkthrough of Welcome/Login/Signup + offline Home/Explore error states (no backend available, so live data cannot be shown yet).
2. Decide/provide **staging or non-production backend access** (D7/D9) and test accounts to complete Phase 2's live login→home→logout exit gate and demo the already-built Discover slice.
3. Clear **D2/D3** (OTP delivery mechanism + Razorpay test keys) before Milestone 3.3 booking/payment UI.
4. Clear **D6** (signing/identity) before any distributable APK; remember the current `app-release.apk` is a debug-signed dummy-URL spike artifact only.
5. Continue Phase 3 remaining work: Favorites list, profile editing/OTP flow, then booking → payment → bookings/QR/reviews → static pages.
6. Commit the current verified checkpoint when approved (all work is uncommitted on `e727bee`).

---

*Related documents: [PROJECT_STATUS_REPORT.md](./PROJECT_STATUS_REPORT.md) · [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) · [ENVIRONMENT_CONFIG.md](./ENVIRONMENT_CONFIG.md) · [spikes/razorpay.md](./spikes/razorpay.md) · [README.md](./README.md)*
