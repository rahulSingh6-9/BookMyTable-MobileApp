# RUNTIME_FIXES_REPORT — 19 Dec 2026

Physical-device run and fixes for the BookMyTable Customer Android app
(`BookMyTable_App`). No file inside `Book-My-Table` was modified; nothing was
deployed to Vercel.

**Device:** vivo `V2437i` (serial `10MF68FG300002G`), Android 15 / API 35,
arm64-v8a, 1080×2408 @ 440 dpi — **physical phone, no emulator/AVD used.**
**Build:** debug APK reinstalled (`com.bookmytable_app` v1.0,
`lastUpdateTime=2026-12-19 12:38:38`), JS served by a single Metro on port 8081
(`adb reverse tcp:8081 tcp:8081`).

## 1. Navigation runtime error (`RestaurantScreens`)

- **Root cause:** `src/navigation/MainTabs.tsx` rendered a custom component
  `<RestaurantScreens />` directly inside `HomeStack.Navigator`. React
  Navigation 7 only inspects direct children of a navigator if they are
  `Screen`, `Group` or `React.Fragment` elements; a custom component wrapper is
  rejected with *"A navigator can only contain 'Screen', 'Group' or
  'React.Fragment' as its direct children (found 'RestaurantScreens')"*, which
  left a blank screen after dismissing the overlay. (`ExploreStack` and
  `ProfileStack` had inline registrations; only `HomeStack` used the wrapper,
  but the wrapper itself was the hazard.)
- **Fix:** removed `RestaurantScreens`; `HomeStack`, `ExploreStack` and
  `ProfileStack` now each register `RestaurantDetail`, `RestaurantMenu`,
  `RestaurantReviews`, `RestaurantInfo` and `Gallery` inline, with a comment
  explaining why a wrapper component must not be reintroduced. Route names,
  params, types, `linking.ts` paths and `BookingsStack` are unchanged.
  (A generic render-helper was tried and rejected: TypeScript rejects the
  narrowed screen props against a generic navigator.)
- **Tests:** `__tests__/navigation.test.tsx` mounts the real `MainTabs` inside a
  real `NavigationContainer` (screen stubs) and verifies Home renders, all four
  tab buttons exist, programmatic navigation reaches `RestaurantDetail` from
  the Home stack and `Gallery` from the Explore stack, and every bottom tab
  switches. Included in the 12 suites / 116 tests pass below.
- **Device:** Welcome → **Browse as guest** → Home renders immediately, no
  error overlay, no blank screen.

## 2. Production API configuration

- `src/config/env.ts`: `PRODUCTION_SOCKET_URL = https://book-my-table-server-two.vercel.app`,
  `PRODUCTION_API_URL = <origin>/api`. The JS fallback (used when the native
  module is absent, e.g. Jest) now points at production; `APP_ENV` defaults to
  `production`. Removed the `Platform`-based `10.0.2.2` / `localhost` fallback.
  `API_URL` strips trailing slashes and ensures one `/api` suffix;
  `SOCKET_URL` strips trailing slashes and any `/api` suffix.
- `android/app/build.gradle`: both debug and release default to the production
  URL (`BMT_API_URL = https://book-my-table-server-two.vercel.app/api`,
  `BMT_SOCKET_URL = https://book-my-table-server-two.vercel.app`,
  `BMT_ENVIRONMENT = production`). Gradle property → env var →
  `android/bmt.properties` overrides remain for local development. A new
  `gradle.taskGraph.whenReady` guard fails any **release** build whose URL is
  not `https://` or contains `example.invalid`, `localhost`, `127.0.0.1` or
  `10.0.2.2`.
- All API modules in `src/api/*.api.ts` call the single Axios client
  `src/services/http/apiClient.ts` (envelope unwrap, error normalization,
  retry-once, 401 session expiry, JWT/Keychain handling unchanged); Socket.IO
  reads `SOCKET_URL` from the same module. No service hard-codes a host.
- Verified generated `BuildConfig.java` (debug):
  `BMT_API_URL = "https://book-my-table-server-two.vercel.app/api"`,
  `BMT_SOCKET_URL = "https://book-my-table-server-two.vercel.app"`,
  `BMT_ENVIRONMENT = "production"`.
- Tests: `__tests__/env.test.ts` (production fallback, trailing slash / `/api`
  normalization, no placeholder/local hosts).
- Release guard checks (`assembleRelease --dry-run`):
  - production defaults → `BUILD SUCCESSFUL` (dry-run only, no release APK built);
  - `-PBMT_RELEASE_API_URL=https://example.invalid/api` → fails with
    `BMT_RELEASE_API_URL must not use a placeholder or local host in release builds`;
  - `-PBMT_RELEASE_API_URL=http://localhost:5000/api` → fails with
    `BMT_RELEASE_API_URL must be an https:// URL for release builds`.

### Production connectivity evidence

Safe, unauthenticated GETs against `https://book-my-table-server-two.vercel.app`
(all 200 except the intentional 401): `/api/discovery/cities` (Jaipur, Kota,
Mumbai, New Delhi), `/api/discovery/homepage-sections?city=Jaipur`,
`/api/discovery/search?limit=2`, `/api/discovery/royal-spice-hub-delhi`,
`/api/discovery/royal-spice-hub-delhi/menu` (`categories:[]`, `items:[]` — no
menu data on the backend for that branch), `/api/reviews/restaurant/6a0a1002bb1dc63195282592?page=1&limit=2&sort=newest`
(rating 4.7, 520 reviews, empty list), `/api/users/me` without token → 401.

On the phone, the installed APK displayed live production data: Home sections
with Royal Spice Hub Delhi (4.7, 520 reviews, ₹1800 for two), Royal Spice Hub
Jaipur (4.5, 210 reviews); Explore "12 restaurants"; Domino's Pizza – Mahaveer
Nagar detail with photo, 5 photos, hours "Closes 11:30 PM"; its menu (8 dishes
across 3 sections); Info address/phone/hours; Royal Spice Hub Delhi detail and
empty-review state. No local backend was running and `adb reverse` only mapped
Metro (`8081`).

## 3. Launcher icon

- **Root cause:** the project still shipped the React Native template icons (a
  default Android-style launcher icon) in `mipmap-*`; no adaptive-icon XML
  existed.
- **Fix:** the official BookMyTable logo used by the web app
  (`BRAND_CONFIG.logo.url` = Cloudinary `…/v1787488218/Untitled5_20260823175651_thr2kt.jpg`,
  1090×960) was downloaded, center-cropped to 960×960 and exported per density:
  legacy square `ic_launcher.png` and circular `ic_launcher_round.png`
  (48/72/96/144/192 px) plus adaptive layers `ic_launcher_background.png`
  (full-bleed official logo, 108/162/216/324/432 px) and transparent
  `ic_launcher_foreground.png`, with `mipmap-anydpi-v26/ic_launcher.xml` and
  `ic_launcher_round.xml` referencing them. `AndroidManifest.xml` already
  pointed at `@mipmap/ic_launcher` / `@mipmap/ic_launcher_round`;
  `strings.xml` label is `BookMyTable`. Generated XML is UTF-8 without BOM.
- **Device:** after reinstall, launcher app search for "BookMyTable" shows the
  red official BookMyTable logo and the label **BookMyTable** (screenshot
  reviewed). `assembleDebug` packaged the new resources successfully.

## 4. Back button

- New shared `src/components/ui/BackButton.tsx`: 44dp circular control, hairline
  border, `ArrowLeft` icon (20dp, stroke 2.2), default accessibility label
  `Go back`, `hitSlop=4` (+4dp each side), Android ripple, subtle pressed state.
  - `surface` (default): cream/white card background, `colors.border` hairline,
    dark glyph, pressed background `colors.secondary`.
  - `glass`: dark translucent scrim (`colors.scrim`) with white glyph and
    `colors.glassBorder` hairline for use over photos; pressed lightens with
    opacity.
- Used in: `ScreenHeader` (`header-back`), `AuthScaffold` (`auth-back`, removed
  the negative left margin, added top padding), `RestaurantDetailScreen` in all
  three states — loading, error and the photo overlay (`detail-back`) — and
  `GalleryScreen` close control (`gallery-close`, `X` icon). Existing screen
  titles, layouts and `navigation.canGoBack()` checks are preserved; Android
  hardware back is untouched.
- **Device-found polish, fixed via Fast Refresh and re-verified:**
  1. First device build showed the `glass` variant as a near-invisible white
     circle with a white glyph, because light-theme `glassBg` is
     `rgba(255,255,255,0.92)`; changed to the dark scrim above — Detail and
     Gallery now show a clearly visible white arrow / `X` on a dark translucent
     circle.
  2. `GalleryScreen`'s black root was covered by `RemoteImage`'s light
     placeholder background (white `X` and white status-bar icons became
     invisible on light gray); the image wrapper now overrides the placeholder
     with black, so the viewer is a true black canvas as documented.
  3. Pushed cream screens (Menu, Reviews, Info, etc.) inherited
     `StatusBar barStyle="light-content"` from the still-mounted Detail screen,
     leaving white status-bar icons on cream. `Screen` now mounts
     `<StatusBar barStyle="dark-content" />`, and Detail's loading skeleton uses
     dark content; Detail's loaded photo hero and Gallery keep light-content.
     Re-verified on Menu/Reviews/Info: status-bar glyphs are dark.

## 5. Metro port conflict

Two project Metro servers were running (`node …/react-native/cli.js start` on
8081 and 8082) with `adb reverse tcp:8082 tcp:8082`. Only those two project
processes were stopped, reverse mappings cleared, and one Metro started on
`8081`; a listener check confirmed only `8081` (PID 12428) is in use. This was
a workflow annoyance only — it did not cause the `RestaurantScreens` error.
`package.json` now has `android:device` (`react-native run-android
--no-packager`) and `start:reset`; the correct sequence is documented in
[DEVELOPMENT_WORKFLOW.md](./DEVELOPMENT_WORKFLOW.md).

## 6. Checks run (19 Dec 2026)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Pass, 0 errors |
| `npx eslint .` | 0 errors, 47 pre-existing warnings (`no-void`, unused-disable in `logger.ts`) — 0 warnings from new/changed files |
| `npx jest --ci --runInBand --testTimeout=15000` | 12 suites / 116 tests passed (adds `navigation.test.tsx` + `env.test.ts`) |
| `assembleDebug` (incremental) | `BUILD SUCCESSFUL in 14m 15s`, 467 tasks (92 executed, 375 up-to-date); debug APK 228,197,316 bytes at 12:36:23 |
| Release URL guard | Pass with production defaults; fails fast for `example.invalid` and `http://localhost` overrides (`--dry-run` only) |
| Reinstall | `adb install -r …` successful at 12:38:38 |

## 7. Physical-device verification log

No `ReactNativeJS` errors/warnings or `AndroidRuntime` exceptions appeared in
logcat during the session (only the initial `Running "BookMyTable_App"` log).

| Flow | Result |
|---|---|
| Launcher | Official BookMyTable icon + label `BookMyTable` shown |
| App launch | Welcome screen renders |
| Welcome → Create an account → back button | Signup screen renders; header back returns to Welcome |
| Welcome → Browse as guest | Home renders with live production data; **no navigator error** |
| Home → restaurant card | Restaurant Detail (Domino's Pizza – Mahaveer Nagar, Kota) with photo, rating, open status, tiles |
| Detail → Menu (header back / hardware back) | 8 dishes / 3 sections loaded; header back → Detail; hardware back → Detail |
| Detail → Reviews (hardware back) | Reviews screen with sort segmented control + empty state; hardware back → Detail |
| Detail → Info (hardware back) | Address, maps/call actions, opening hours; hardware back → Detail |
| Detail → photo → Gallery → close (X) | Paging viewer (`1 / 5`), black canvas, visible close control; close → Detail |
| Detail → hardware back | Returns to Home |
| Home → Explore tab | "12 restaurants" live list |
| Explore → restaurant card | Restaurant Detail (Royal Spice Hub Delhi) |
| Detail → Reviews (header back, then hardware back) | Reviews screen → Detail → Explore list |
| Bottom tabs | Home ↔ Explore ↔ Bookings ↔ Profile all switch; Bookings/Profile show honest signed-out states |
| Home → Sign in → hardware back | Login screen renders with `Go back`; hardware back returns to Home |
| API config on device | `BuildConfig` production URLs loaded; live production data visible on screen |

## 8. Not verified / still open

- **Sign in / sign up submission and authenticated screens** (Profile data,
  Favorites list, `/users/me`): no test credentials were supplied, and creating
  an account would mutate the production database, so this was not attempted.
  Only screen rendering, validation UI and back/hardware-back behaviour were
  verified. This is **not runtime-tested**.
- **Booking hold, Razorpay checkout, QR, cancellation, review submission:**
  screens are not built (Phase 3); backend requires phone verification (D2) and
  test keys (D3). Not implemented / not tested.
- **Other restaurant data shapes:** the two restaurant details visited differ
  (Domino's has photos + menu; Royal Spice Hub Delhi has no photos/menu and
  returns an empty reviews list despite `totalReviews: 520` on the backend).
  Fallback states rendered correctly; no other restaurants were opened on the
  device.
- **Release APK / signing:** only a `--dry-run` task-graph check was done; no
  release APK was built or distributed. Release signing/applicationId remain
  D6.
- **Metro-only JS changes** (the §4 polish items) were verified via Fast
  Refresh on the already-installed APK; the APK built at 12:36 does not contain
  those three JS tweaks, but a debug APK always loads JS from Metro. No further
  native rebuild is required for them.
