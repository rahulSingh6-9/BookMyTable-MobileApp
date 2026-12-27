# DEVELOPMENT_ROADMAP

Phase plan from the end of Phase 1 (documentation) to a signed, GitHub-Releases-distributed Android APK. **Implementation is in progress**: the Phase 2 foundation and the first Phase 3 vertical slice (Auth → Home → Explore → Restaurant) are implemented and verified as far as possible without a backend (uncommitted working tree, 18 Dec 2026); Phase 3 formally starts after review/approval of the Phase 1/2 documents.

Screens (`A-`, `H-`, `E-`, `R-`, `B-`, `K-`, `F-`, `P-`, `I-`) are defined in [MOBILE_SCREEN_INVENTORY.md](./MOBILE_SCREEN_INVENTORY.md); architecture is in [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md).

---

## 0. Implementation progress log (updated 19 Dec 2026)

### 19 Dec 2026 — runtime fixes, production API, launcher icon, back button

- **Navigation crash fixed:** the `RestaurantScreens` wrapper component rendered inside the Home/Explore/Profile native stacks was removed; the five restaurant screens are registered inline in each stack (`src/navigation/MainTabs.tsx`), preserving route names, params, types and deep links. Regression tests: `__tests__/navigation.test.tsx`.
- **Production API configured:** debug and release both default to `https://book-my-table-server-two.vercel.app/api` (socket origin `https://book-my-table-server-two.vercel.app`) through `src/config/env.ts` + `android/app/build.gradle`; release builds reject non-HTTPS/placeholder/local hosts. Tests: `__tests__/env.test.ts`. See [ENVIRONMENT_CONFIG.md](./ENVIRONMENT_CONFIG.md).
- **Launcher icon:** all `mipmap-*` legacy/round icons plus adaptive icon resources (`mipmap-anydpi-v26/ic_launcher*.xml`, background/foreground) were regenerated from the official BookMyTable logo; app label is `BookMyTable`.
- **Back button:** new shared `BackButton` component (`src/components/ui/BackButton.tsx`) used by `ScreenHeader`, `AuthScaffold`, `RestaurantDetailScreen` (3 overlay/error states) and `GalleryScreen` close button.
- **Metro workflow:** duplicate Metro servers (8081 + 8082) removed; `npm run android:device` (`--no-packager`) and `start:reset` scripts added; see [DEVELOPMENT_WORKFLOW.md](./DEVELOPMENT_WORKFLOW.md) and [RUNTIME_FIXES_REPORT_2026_12_19.md](./RUNTIME_FIXES_REPORT_2026_12_19.md).
- Tests updated to 12 suites / 116 tests (adds navigation + env). All work remains uncommitted.

### Phase 2 status (18 Dec 2026): FOUNDATION BUILT & VERIFIED as far as possible without a backend (first vertical slice complete, uncommitted; live-API/device exit gate and D6 release signing still open)

Approved stack installed (no downgrades, New Architecture + Hermes + edge-to-edge kept):

| Area | Status | Notes |
|---|---|---|
| RN 0.89.1 + TypeScript 6 strict, `@/*` alias, Babel worklets plugin | ✅ | `App.tsx` + `src/` structure per `IMPLEMENTATION_PLAN.md` |
| Theme tokens + UI primitives + layout components | ✅ | Light-first warm cream/red design tokens, system serif display, SVG icons |
| Native build-time env (`BMTBuildConfig` Kotlin module + Gradle fields) | ✅ | See [ENVIRONMENT_CONFIG.md](./ENVIRONMENT_CONFIG.md); staging/prod URLs still unavailable (D7/D9) |
| HTTP layer (Axios, envelope unwrap, `ApiError`, retry-once, single-flight 401) | ✅ | `src/services/http/*`, tests in `__tests__/apiClient.test.ts` |
| Keychain JWT + profile snapshot + bootstrap/establish/clear session | ✅ | Token only in Keychain; snapshot `bmt.profile.v1`; optimistic sign-in with background `/users/me` |
| Auth screens (Welcome, Login, Signup, Forgot, Reset + deep link) | ✅ | Email/password only; no Google (D5), no OTP/SMS claim (D2), honest forgot-password web-link copy; reset deep link `bookmytable://reset-password?token=...` |
| Home (location chip/sheet, manual + GPS, sections, cuisines, auth prompt) | ✅ | Real `/discovery/homepage-sections`; no fake data; GPS only on explicit action |
| Explore (search, debounce, pagination, nearby, filters, recent searches) | ✅ | List search `q/city/area/cuisine`; nearby `lat/lng/radius/minRating/sort`; filters honestly limited by mode |
| Restaurant vertical slice (Detail, Menu, Reviews, Info, Gallery) | ✅ | Detail previews, Google Maps deep link (D4), share sheet, honest booking-coming-next alert |
| Favorites sync + optimistic toggle (card/detail) | ✅ | Signed-out tap → `Login({origin:'browse'})` + pending favorite applied after login |
| Profile + Bookings tabs | ⚠️ Honest partial | Profile shows read-only identity/phone badge/loyalty if present + logout; editing not built. Bookings shows honest "coming next" state — no fake bookings |
| Tests | ✅ | Jest + RNTL: 10 suites / 110 tests passing (`__tests__/*`), including auth, session, favorites, home, explore, restaurant screens, profile/bookings |
| Android debug build | ✅ | `assembleDebug` — `BUILD SUCCESSFUL in 29m 54s`, 467 tasks, all 4 ABIs; APK `android/app/build/outputs/apk/debug/app-debug.apk` (226,698,405 bytes, 18 Dec 2026 20:58). Required CMake 3.31.6 via git-ignored `android/local.properties` (Windows 260-char Ninja path limit) |
| Android release compile spike (dummy URLs, arm64-v8a, debug-signed) | ✅ | `assembleRelease` — `BUILD SUCCESSFUL in 10m 58s`, 560 tasks; APK `android/app/build/outputs/apk/release/app-release.apk` (36,571,406 bytes, 18 Dec 2026 22:15). **Spike artifact only — not distributable.** Fixed Zod v4 ESM `export * as` bundling via `@babel/plugin-transform-export-namespace-from` first in `babel.config.js` |
| Razorpay compatibility spike | compile-only ✅ | `react-native-razorpay@3.0.0` compiles (Java + codegen + AAR) in debug **and** release on RN 0.89.1 / New Arch; runtime checkout **not tested** (no test keys/backend) — see [spikes/razorpay.md](./spikes/razorpay.md) |
| Staging integration / real-API emulator demo | ❌ Blocked | No staging URL/credentials or local backend; AVD `Pixel_9` booted headless and debug APK installed, but full live-data UI inspection incomplete (also no `Pixel_8_Pro` AVD on this machine) |

### Known limitations / deferred items (not claimed complete)

- **D2:** No SMS/OTP verification; profile shows "Not verified" + honest note; booking/payment blocked.
- **D3:** No Razorpay checkout UI or runtime test yet; compile integration only.
- **D4:** Google Maps deep links only; no in-app map SDK.
- **D5:** Google Sign-In not built.
- **D6:** `applicationId`, release keystore/signing and GitHub Releases not configured; release signing currently points at the debug keystore and must not be distributed.
- **D7/D9:** No staging/production URLs or credentials; debug defaults point at `10.0.2.2:5000` (local backend not running).
- **D9 (backend changes):** BC-01A, BC-01..BC-06 not implemented; no `Book-My-Table` files modified.
- Deferred screens/features visibly labelled in-app: table booking/payment, bookings list, profile editing/favourites list/password change/rewards redemption, About/Help/Terms/Privacy/Contact static pages.
- Jest render tests emit non-fatal React `act(...)` console warnings from React Query timers; all assertions pass.
- `react-native-razorpay`, `react-native-qrcode-svg`, `react-native-svg`, `socket.io-client` compile/load but QR/payment screens are not built yet.

---

## 1. Phase map & gates

| Phase | Name | Output | Exit gate |
|---|---|---|---|
| 0 | Discovery & audit | Read-only inspection complete | ✅ Done |
| 1 | Documentation | This document set | **⏳ Awaiting your review/approval** |
| 2 | Foundation | Buildable TypeScript app shell, theme, navigation skeleton, API/auth core, tests/CI skeleton | Architecture & dependency approvals; `npm test` + `tsc` + lint green; debug APK launches |
| 3 | Feature delivery | All P0/P1 screens wired to production APIs | Each milestone demoed on Android emulator + physical device against staging/approved backend |
| 4 | Hardening & QA | Accessibility, performance, error/offline polish, security review, regression suite | QA checklist + regression pass; zero P0/P1 defects |
| 5 | Release | Branded, release-signed APK published via GitHub Releases | Signed-release smoke test on clean device; update path from previous release verified |

### Decision gates (must be cleared at/ before the phase shown)

| Gate | Decision | Needed by | Owner |
|---|---|---|---|
| D1 | Approve dependency choices & stack (`IMPLEMENTATION_PLAN.md` §2) | End of Phase 1 | You |
| D2 | **SMS/OTP delivery (BC-01A)** — vendor + deploy plan; who provides staging/prod API base URL and test accounts | **Before any real booking test (Milestone 3.3)** | Backend owner + you |
| D3 | Razorpay native SDK compatibility spike result (RN 0.89 / New Architecture); fallback decision (custom native module) | Milestone 2.2 / early 3.3 | Engineering |
| D4 | Maps provider (Google Maps key via secure config vs MapLibre/OSM) — or defer maps | Before Milestone 3.2 map view | You |
| D5 | Google Sign-In: Android OAuth client + backend audience confirmation (or defer `A-06` to P2) | Before Milestone 3.1 optional item | Backend owner + you |
| D6 | Release signing: key alias/owner, keystore + `key.properties` handling, GitHub repo/Releases workflow, app IDs (`applicationId`, label, version scheme) | Before Phase 5 (config skeleton in Phase 2) | You |
| D7 | Approval of BC-01..BC-06 (optional for v1; BC-01A is required) | Rolling | Backend owner |
| D8 | Static copy for About/Help/Privacy/Terms — or omit those screens from v1 | Milestone 3.5 | You |
| D9 | Production API base URL + Socket URL per build flavour (debug/staging/release) | Milestone 2.2 | You |

---

## 2. Phase 2 — Foundation (Milestones 2.1 → 2.4)

### Milestone 2.1 — Project hygiene & TypeScript conversion
- Convert entry to TypeScript: `App.tsx` (replace placeholder `App.jsx`), `index.js` entry stays or becomes `index.ts` per RN template convention; delete template `__tests__/App.test.tsx` reference to deleted `App.tsx` and add real tests.
- Keep existing RN config; set `android/app/src/main/res/values/strings.xml` app name to `BookMyTable`; set `app.json` displayName accordingly.
- Add strict `tsconfig.json` path aliases (`@/*` → `src/*`), ESLint + Prettier config consistent with RN community template, `.editorconfig`.
- Add `src/config/env.ts` reading build-time API URL/Socket URL per flavour (no secrets in repo).
- **Exit:** `tsc --noEmit`, lint, Jest green; debug APK installs with new label.

### Milestone 2.2 — Core runtime & compatibility spike
- Install & verify the dependency set in `IMPLEMENTATION_PLAN.md` §2 (navigation, screens, gesture-handler, safe-area, TanStack Query, Zustand, Axios, Keychain, AsyncStorage, RHF + Zod, NetInfo, SVG/QR, icons, bottom-sheet, date-fns).
- **Compatibility spike (timeboxed):** build a throwaway screen exercising `react-native-razorpay` on RN 0.89.1 New Arch + Hermes (debug + release build, test order on Razorpay test keys if available, success/cancel/failure callbacks, app background/foreground). Record result; if incompatible, choose fallback (minimal native module wrapping the Razorpay Android SDK via old/new arch interop) and re-estimate.
- Decide and install maps approach (D4): `react-native-maps` with Google key, or defer map to P2 and rely on external Google Maps links + list/nearby views.
- Set up `android/app/build.gradle` signing skeleton: debug uses debug keystore; release signing reads `android/key.properties` (git-ignored) — never falls back to the debug key in a release build (fail build if missing).
- **Exit:** spike report (short note in repo `docs/spikes/razorpay.md`), all libraries compile in release mode, debug APK runs.

### Milestone 2.3 — Design system & app shell
- Implement `src/theme/` tokens (light; dark map prepared), typography, spacing, radii, shadows; base UI primitives: `Button`, `IconButton`, `Input`, `TextField`, `OtpInput`, `Card`, `Badge`, `Chip`, `Divider`, `Avatar`, `Skeleton`, `EmptyState`, `ErrorState`, `Snackbar/Toast`, `BottomSheet` wrapper, `ConfirmSheet`, `Screen`/`ScreenHeader`, `StickyBottomBar`, `RestaurantCard` (variants), `BookingCard`, `StatusBadge`, `StarRating`, `Price` formatter, `RemoteImage`.
- Navigation skeleton: `RootNavigator` with `AuthStack`, `MainTabs` (4 tabs, placeholder screens), stacks/modals per `MOBILE_NAVIGATION_ARCHITECTURE.md`, typed params, linking config skeleton.
- Global providers: `QueryClientProvider`, `GestureHandlerRootView`, `SafeAreaProvider`, `BottomSheetModalProvider`, toast host, network banner.
- **Exit:** storybook-style demo screen renders primitives on device; tab navigation works; theme tokens only (no raw hex in components).

### Milestone 2.4 — API, auth & data layer
- Axios instance (`baseURL` from env, 15 s timeout), request interceptor (Bearer from Keychain in memory cache), response interceptor (envelope/error normalisation to `ApiError`, single-flight 401 handling).
- Keychain token storage + session bootstrap (`S-00`), Zustand `authStore`, `locationStore`, `favoritesStore`, `bookingDraftStore` (persist only non-sensitive location/prefs; booking draft in memory, optionally persisted as non-sensitive JSON so app kill during booking can restore — decision: keep in memory + `beforeRemove` guard for v1).
- Query keys module + TanStack Query client defaults; socket manager skeleton (connect/disconnect, `join_user`, listeners registry); NetInfo offline banner.
- First real screens: `A-01`–`A-05` (welcome, login, signup, forgot, reset) + `P-01`/`P-00` minimal profile (me fetch) + `S-01` tabs; end-to-end against the chosen backend environment (login, signup, me).
- Testing infra: Jest + RNTL config (transform ignore patterns, mocks for Keychain/NetInfo/etc.), MSW-like or manual fetch/axios mock adapter; first unit + screen tests for auth and API client; CI workflow (typecheck, lint, test) — CI location/repo to be confirmed (D6).
- **Exit:** login → home → logout flow works on device with real API; token persists across app restarts in Keychain; 401 returns to login; tests green.

---

## 3. Phase 3 — Feature delivery (vertical slices)

Every milestone ships only when its screens have loading/empty/error/offline states, accessibility labels, and tests. Backend is consumed exactly as documented in `BACKEND_API_AUDIT.md`; any contract mismatch is raised as a bug/proposal, never worked around with fake data.

### Milestone 3.1 — Auth completion & profile basics (P0)
- `A-01`–`A-05` polished; optional `A-06` Google if D5 cleared.
- `B-04`/`P-03` phone verification flow (request OTP → verify → resend; handles `OTP_DISPATCH_FAILED` when BC-01A ships; currently shows honest delivery failure on real devices).
- `P-01` profile hub with loyalty card; `P-02` edit profile (name, avatar upload); `P-05` change password; `P-08` logout; `P-07` deactivate; `P-04` email change.
- Profile BFF hooks: `useMe`, `useUpdateProfile`, `useUploadAvatar`, `useRequestPhoneOtp`, `useVerifyPhoneOtp`, `useResendPhoneOtp`, `useChangePassword`, `useDeactivate`, email change hooks.
- **Tests:** Zod schema unit tests; form validation; phone OTP flow with mocked API; deactivate/logout teardown.
- **Exit criteria:** signed-in user can edit profile, change password, verify phone (when SMS exists on the chosen environment), log out and back in; session survives restart.

### Milestone 3.2 — Discover (Home, Explore, Restaurant) (P0/P1)
- `H-01` Home: location chip (`L-01` / `E-03` city–area picker), search entry, cuisine chips, homepage section rails (skeletons, empty, error, pull-to-refresh); optional "Nearby you" rail when GPS granted.
- `E-01` Explore: debounced search (350 ms), pagination "load more" via `pagination.pages`, Nearby mode (GPS permission flow, radar empty states), sort/minRating/radius only in Nearby mode; `E-02` Filters bottom sheet (supported filters only); `E-05` recent searches locally.
- `R-01` Restaurant detail (gallery, info, favorite, share, open/closed from `openingHours`, map preview/links, sticky "Book a table"), `R-02` Menu, `R-03` Reviews (sort + pagination), `R-04` Hours & policies, `R-05` Gallery viewer.
- `F-01` Favorites list + optimistic heart toggle wired in `R-01`.
- Optional P2: `E-04` map browse (`react-native-maps` or fallback), dependent on D4.
- **Tests:** `restaurantId` vs discovery id vs slug mapping unit tests (critical); search param builder tests; pagination reducer tests; screen tests for Home sections/Explore/Restaurant detail with mocked hooks; pull-to-refresh & error retry.
- **Exit criteria:** browse → search → filter → restaurant detail → menu → reviews → favorite works on device against approved backend; favorite persists after restart (server-backed).

### Milestone 3.3 — Booking, hold, Razorpay & confirmation (P0 — critical path)
- `B-01` Booking screen: date strip (next 30 days, local date formatting), guests stepper, slots from availability, table cards grouped by type/section, multi-select with capacity gating (`availableSlots.includes(time)`), special requests, socket subscription with debounced invalidation + selection pruning, socket cleanup.
- `B-02` auth gate + draft restore; pre-check phone verification from `me` before checkout.
- `B-03` Checkout review: summary, estimate note, "Hold table & pay", `PHONE_VERIFICATION_REQUIRED` → `B-04`; `409 TABLE_UNAVAILABLE` → refresh & bounce; `PLAN_LIMIT_EXCEEDED` message.
- `B-04` phone gate reuse; `B-05` payment overlay: hold creation → Razorpay checkout (native bridge from spike) → `payments/verify` → success; dismiss/failure → `release-hold` (checking `success`) → `B-07`; verification-in-doubt recovery (poll booking detail, never blindly release).
- `B-06` success screen + reset navigation; `B-07` failed/expired.
- **Tests:** pure functions for selection rules and price estimate (clearly labelled estimate); state-machine tests for payment overlay (success, dismiss, failure, verify network error, 409, phone-required); integration test with mocked Axios for hold + verify; contract tests against staging API (manual/scripted).
- **Prerequisite:** D2 (SMS or staging OTP mechanism) + D3 decision + test Razorpay keys available on the chosen environment.
- **Exit criteria:** on a physical Android device, a phone-verified test user completes: availability → hold → Razorpay test payment → verify → confirmed booking visible in My Bookings; dismiss path releases hold and restores availability.

### Milestone 3.4 — Post-booking: My Bookings, QR pass, cancel, reviews (P0/P1)
- `K-01` My Bookings with client-derived tabs (Upcoming/Pending/Completed/Cancelled), pull-to-refresh, focus refresh, socket `join_user` invalidation, cards with status badges & contextual actions.
- `K-02` Booking detail with status banner, price breakdown, actions gating; `K-03` QR pass (QR SVG, state banners, countdowns, keep-awake, brightness boost optional, error handling for `INELIGIBLE_STATUS`).
- `K-04` cancel sheet with policy copy, reason, confirm; `400` policy error surfaced; availability/bookings invalidation.
- `K-05` write review (eligibility gating & reason explanations, 3 star inputs, optional text, overall preview); `K-06` edit/delete; `P-06` My Reviews derived from `/bookings/my`.
- **Tests:** booking grouping function tests (boundaries around slot time & timezone), QR state rendering tests for all `checkInState` values, review eligibility message mapping tests, cancel sheet tests.
- **Exit criteria:** confirmed booking shows working QR in window state (`AVAILABLE`/`NOT_STARTED` as applicable) computed from server times; cancellation succeeds before policy cutoff and shows server error inside it; review submit/edit/delete round-trips on an eligible (checked-in/completed) test booking.

### Milestone 3.5 — Profile completion, info pages & polish (P1/P2)
- `I-01`–`I-04` static screens from approved copy (D8); support links from `appConfig`.
- `E-05` polish; `H-01` library of shared rails/cards; "Book again" from `K-02` prefills booking screen.
- Empty/error/offline states audit across every screen; skeleton audit; Android back-handling audit.
- **Exit criteria:** full screen inventory with P0/P1 marked complete; P2 items explicitly deferred or done.

---

## 4. Phase 4 — Hardening & QA

| Workstream | Checklist |
|---|---|
| Testing | Unit coverage of services/hooks/stores/utils (target ≥70 % on `src/services`, `src/utils`, booking logic); component tests for every screen's key states; at least one E2E smoke path (Maestro or Detox — Maestro recommended for low setup: login → browse → book with test payment → QR view) against staging; contract check sheet for every endpoint used |
| Accessibility | TalkBack pass on main flows; 48 dp targets; dynamic type 1.3×; colour contrast check per `DESIGN_SYSTEM.md` §7 |
| Performance | Cold start time, Home scroll smoothness (FlashList for long lists if needed), image sizing/caching, no JS thread stalls in payment/QR screens, Hermes bundle size review |
| Reliability | Offline banner, retry policies, timeouts, 401 flow, double-tap protection on mutations, hold/payment edge cases (app killed during Razorpay, network drop after payment, verify failure polling) |
| Security | No secrets in repo (grep + git history check); `android/key.properties`, `*.keystore`, `google-services.json` handling documented; release build not signed with debug key and `debuggable false`; Keychain only for JWT; logs contain no tokens/OTPs/payment data; cleartext traffic disabled (`usesCleartextTraffic=false`, network security config for debug only) |
| Regression | Manual regression checklist covering every screen; repeat after any dependency bump; test on at least one low-end Android 8/API 26-ish device or emulator plus one current Android version |
| Exit | Zero open P0/P1 defects; BC-01A verified live (OTP arrives on a real phone) on production keys before publishing |

---

## 5. Phase 5 — Release & distribution (GitHub Releases APK, not Play Store)

| Step | Detail |
|---|---|
| 1. Branding & versioning | App label `BookMyTable`, launcher icons (all densities) & splash from brand logo/colors, `versionName`/`versionCode` scheme (e.g., `1.0.0` / incrementing integer), `applicationId` finalized with owner (currently template `com.bookmytable_app` — change before first public release; changing after release creates a different app identity) |
| 2. Signing | Generate upload/release keystore (owner-held, securely backed up offline); `android/key.properties` local + CI secrets (`KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`); `build.gradle` release `signingConfig`; verify with `apksigner verify --print-certs`; never commit keystore/`key.properties`; `.gitignore` already excludes `*.keystore` except debug |
| 3. Release build | `cd android && ./gradlew assembleRelease` (or `bundleRelease` not needed) with production API/Socket URLs injected via gradle property/build config; enable minify/shrink as validated in spike (keep rules for Razorpay, socket, etc.); Hermes bytecode; verify `debuggable false` |
| 4. GitHub Releases | Tag `v1.0.0`; release notes (what's new, known limitations, install instructions: "Allow install from unknown sources"); attach `BookMyTable-v1.0.0.apk` + SHA-256 checksum; publish (not draft) after smoke test; GitHub Actions workflow (optional, Phase 4/5) to build & attach APK on tag push using secrets |
| 5. Smoke test | Install APK from the GitHub Release asset on a clean physical device (uninstall debug build first): launch, signup/login, OTP arrives, browse, book with live/test Razorpay per owner, QR view, cancel, review, logout |
| 6. Upgrade test | Install previous release → install new release over it (same signing key) → data/login preserved; bump `versionCode` each release |
| 7. Post-release | Keep previous APK + checksum available; document rollback (re-publish previous tag); collect crash/feedback channel (owner-defined) |

**Out of scope:** Google Play Store listing, AAB, automated store deployment, iOS.

---

## 6. Dependencies between workstreams (suggested order)

```
Phase 2: 2.1 → 2.2 (Razorpay/maps spike) → 2.3 → 2.4
Phase 3: 3.1 (auth/profile) ─┬─→ 3.2 (discover) ─→ 3.3 (booking/pay) ─→ 3.4 (post-booking) ─→ 3.5 (polish/info)
                              └→ 3.3 needs 2.2 spike + D2 + D3; 3.2 can proceed in parallel with D2/D3 follow-ups
Phase 4: after 3.4 (can start accessibility/perf passes during 3.5)
Phase 5: after Phase 4 exit + D6 + live BC-01A
```

## 7. Definition of Done (per feature)

- [ ] UI matches `DESIGN_SYSTEM.md` tokens/components; no raw hex outside theme.
- [ ] All states handled: loading skeleton, empty, error + retry, offline, success feedback.
- [ ] API calls go through the typed service layer and documented contract; no mock/fake data.
- [ ] Auth/phone/role gates behave per `MOBILE_API_COMPATIBILITY.md`.
- [ ] Navigation, deep links, hardware back, unsaved-change guards work.
- [ ] Unit/component tests added; typecheck + lint green.
- [ ] Accessibility labels & 48 dp targets verified.
- [ ] Works on 360 dp width and 1.3× font scale; edge-to-edge insets respected.

## 8. Risk & contingency summary

| Risk | Contingency |
|---|---|
| SMS/OTP not delivered in prod (BC-01A not approved in time) | Release blocked for real customers; escalate early (D2). No app-side bypass will be built |
| Razorpay SDK fails on RN 0.89 New Arch | Fallback custom native module wrapping Razorpay Android SDK; timeboxed spike in 2.2 surfaces this before UI work depends on it |
| No maps API key | Ship list/nearby + "Open in Google Maps" links; map screen P2 |
| Backend production URL/keys unknown | Staging environment with test Razorpay keys required in Milestone 2.4; production config supplied at Phase 5 |
| Google Sign-In config delays | Defer `A-06` (P2) — email/password signup/login is complete |
| Release signing secrets mishandled | Keystore outside repo, CI secrets, `apksigner` verification, `.gitignore` check in Phase 4 security pass |
