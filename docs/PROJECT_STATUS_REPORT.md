# BookMyTable Customer Android App — Project Status Report

**Report date:** 18 December 2026 (evening, local time)
**Project:** `C:\Users\rahul\OneDrive\Desktop\PROJECTS\BookMyTable_App` (React Native Android app)
**Read-only reference:** `C:\Users\rahul\OneDrive\Desktop\PROJECTS\Book-My-Table` (no files modified)
**Current git base:** `e727bee Initial commit` — all Phase 2 work is currently **uncommitted**

---

## 1. Executive summary

Phase 0/1 (discovery, audit, documentation) is complete. Phase 2 (foundation)
has its **first end-to-end vertical slice implemented**: Authentication →
Home → Restaurant Discovery → Restaurant Details (Menu, Reviews, Info,
Gallery), plus Favorites sync, location selection, and honest Profile /
Bookings shells. The app compiles for Android with New Architecture, Hermes
and edge-to-edge enabled, and a **debug APK has been built successfully**.

| Area | Status |
|---|---|
| TypeScript (`npx tsc --noEmit`) | ✅ Pass — 0 errors |
| ESLint (`npx eslint .`) | ✅ 0 errors, 47 non-blocking warnings |
| Jest (10 suites / 110 tests) | ✅ Pass — 10 suites / 110 tests in 123.7 s (rerun after the Babel plugin addition) |
| Android debug APK (`assembleDebug`) | ✅ **Built** — `android/app/build/outputs/apk/debug/app-debug.apk` (226,698,405 bytes, all 4 ABIs) |
| Release URL guard | ✅ Fails fast in 14s when release URLs are missing |
| Release compile spike (dummy URLs, arm64-v8a only) | ✅ **Built** — `BUILD SUCCESSFUL in 10m 58s`, 560 tasks; `app-release.apk` (36,571,406 bytes). Not distributable (dummy URLs, debug-signed, single ABI); first attempt exposed a real Zod v4/Babel bundling bug that was fixed |
| Razorpay (D3) compatibility | ⚠️ Compile-only verified; no runtime checkout test (no test keys / backend) |
| Emulator UI inspection | ⚠️ AVD `Pixel_9` (Android 17) booted headless and the debug APK installed, but full screen-by-screen inspection is not complete; live data is blocked by the absent backend |
| Real staging integration | ❌ Blocked — no staging URLs or credentials (D7/D9) |
| Backend changes | ❌ None made or approved (D9) |

---

## 2. What was implemented

### 2.1 Foundation
- React Native **0.89.1**, React **19.3.0**, TypeScript **^6.0.3**, New
  Architecture, Hermes and edge-to-edge kept enabled (no downgrades, no
  architecture disablement).
- Theme tokens and UI primitives (warm cream `#fbfaf9` / primary red
  `#df2316` / ink `#0f1729`), `@/*` path alias, Reanimated 4 worklets Babel
  plugin, gesture-handler setup.
- Navigation: React Navigation 7 root stack + bottom tabs (`HomeTab`,
  `ExploreTab`, `BookingsTab`, `ProfileTab`) with deep link scheme
  `bookmytable://`.
- HTTP layer: Axios client with base URL from native build config, envelope
  unwrapping, typed `ApiError`, retry-once, single-flight 401 session expiry.
- Session bootstrap: JWT stored only in Keychain, cached profile snapshot
  (`bmt.profile.v1`), optimistic sign-in with background `/users/me`,
  sign-out clears local session/favorites.
- Build-time environment injection (D7): Gradle `BuildConfig` fields
  (`BMT_API_URL`, `BMT_SOCKET_URL`, `BMT_ENVIRONMENT`) exposed through a
  Kotlin native module; debug defaults point at `http://10.0.2.2:5000`,
  release builds fail if `BMT_RELEASE_API_URL` / `BMT_RELEASE_SOCKET_URL`
  are not supplied. See [ENVIRONMENT_CONFIG.md](./ENVIRONMENT_CONFIG.md).

### 2.2 Features / screens delivered
| Feature | Details | Honest limits |
|---|---|---|
| Auth | Welcome, Login, Signup, Forgot Password, Reset Password (deep link or manual token paste), Zod validation | Email/password only; no Google (D5); no SMS/OTP (D2); forgot-password opens the website |
| Home | Location chip/sheet (manual city/area + explicit GPS action), real `/discovery/homepage-sections`, auth prompt | Requires backend |
| Explore | Search with 350 ms debounce, infinite pagination, nearby mode (`lat/lng/radius/minRating/sort`), filters, recent searches | Server-side filtering limited by backend; nearby only with location |
| Restaurant Details | Hero gallery, info, about, menu preview, review preview, Google Maps deep link, share sheet, favorite toggle | Booking button shows honest "coming next" alert |
| Restaurant Menu | Sections, veg/non-veg/availability badges, prices/variants, add-ons, empty/error states | — |
| Restaurant Reviews | Rating summary, breakdown, sort (newest/highest/lowest), load more | Read-only |
| Restaurant Info | Address, phone/call, weekly hours, booking policies, Google Maps deep link, cached detail reuse | Booking not available |
| Gallery | Full-screen paged photo viewer with counter and close | No download/zoom |
| Favorites | Optimistic toggle with rollback, hydration from `/users/favorites`; signed-out tap routes to Login with pending favorite | Favorites list screen not built yet |
| Profile | Signed-in profile, unverified/verified phone badge, read-only loyalty card, logout confirmation | Profile editing / password change / rewards redemption not built |
| Bookings | Signed-out sign-in prompt; signed-in honest "online booking coming next" state with link to Explore | No booking flow; no fake bookings shown |

### 2.3 Tests and documentation
- **10 Jest suites / 110 tests:** `apiClient`, `session`, `favorites`, `auth`,
  `home`, `explore`, `restaurant` (24 tests covering all five restaurant
  screens and their loading/error/empty states), `account`, plus utility
  suites (`utils`, `restaurantUtils`).
- Docs added/updated:
  - [ENVIRONMENT_CONFIG.md](./ENVIRONMENT_CONFIG.md) — env injection,
    Windows CMake/Long-path requirement, verification log.
  - [spikes/razorpay.md](./spikes/razorpay.md) — D3 compile-only spike.
  - [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) — §0 implementation
    progress log and known limitations.
  - [README.md](./README.md) — document index rows 11–14.

---

## 3. Verification evidence (18 Dec 2026)

| Check | Command | Result |
|---|---|---|
| Typecheck | `npx tsc --noEmit` | ✅ 0 errors |
| Lint | `npx eslint .` | ✅ 0 errors, 47 warnings (`no-void` / unused-disable in unrelated code) |
| Tests | `npx jest --ci --runInBand --testTimeout=15000` | ✅ 10 suites / 110 tests passed in 123.7 s (rerun after the Zod/Babel release fix) |
| Debug build | `.\gradlew.bat assembleDebug --console=plain` | ✅ `BUILD SUCCESSFUL in 29m 54s`, 467 tasks, 4 ABIs |
| Debug APK | — | `android/app/build/outputs/apk/debug/app-debug.apk`, 226,698,405 bytes, built 18 Dec 2026 20:58 |
| Release guard (missing URLs) | `.\gradlew.bat assembleRelease --dry-run --console=plain` | ✅ Fails in 14 s with `Release builds require BMT_RELEASE_API_URL and BMT_RELEASE_SOCKET_URL…` |
| Release compile spike | `.\gradlew.bat assembleRelease -PBMT_RELEASE_API_URL=https://example.invalid/api -PBMT_RELEASE_SOCKET_URL=https://example.invalid -PreactNativeArchitectures=arm64-v8a` | ✅ `BUILD SUCCESSFUL in 10m 58s`, 560 tasks; `android/app/build/outputs/apk/release/app-release.apk`, 36,571,406 bytes, 22:15. Not distributable: dummy URLs, debug signing, arm64-v8a only. Release manifest has no `ACCESS_LOCAL_NETWORK` |
| Razorpay compile | within `assembleDebug` / `assembleRelease` | ✅ `:react-native-razorpay:compileDebugJavaWithJavac`, `bundleDebugAar`, `compileReleaseJavaWithJavac`, `bundleReleaseAar` succeeded; debug AAR produced (9,658 bytes). Runtime checkout **not tested**. |
| Emulator | AVD `Pixel_9`, Android 17, x86_64, headless (`-no-window`) | ⚠️ Booted (`sys.boot_completed=1`), debug APK installed successfully. Full UI inspection incomplete — see §4.4. |

---

## 4. Issues found and how they were handled

### 4.1 Windows CMake/Ninja 260-character path failure (resolved)
- **Problem:** `assembleDebug` failed at `:app:buildCMakeDebug[arm64-v8a]` with
  `ninja: error: Stat(...RNGestureHandlerDetectorShadowNode.cpp.o): Filename longer than 260 characters`.
  The Android SDK's default CMake 3.22.1 bundles Ninja 1.10.2, which cannot
  handle the ~404-character codegen object path under the long OneDrive project path.
- **What did not work:** mapping the project to short drive `S:` with `subst` —
  React Native Gradle codegen rejects mixed path roots (`S:\node_modules\...`
  vs `C:\Users\...\node_modules\...`). A root Gradle hook also failed because
  AGP 9 finalizes the CMake version before subproject hooks run.
- **Resolution (no `node_modules` edits, no New Architecture disablement):**
  1. Installed `cmake;3.31.6` (bundles Ninja 1.12.1, long-path capable) into the
     user-local Android SDK via `sdkmanager`.
  2. Created git-ignored `android/local.properties` pointing `cmake.dir` at
     `.../Sdk/cmake/3.31.6`.
- **Caveat:** `android/local.properties` is machine-local and not committed. Any
  other Windows machine/CI agent needs the same CMake 3.31.6 package + `cmake.dir`
  (or a short project path). This is documented in
  [ENVIRONMENT_CONFIG.md](./ENVIRONMENT_CONFIG.md) §5.

### 4.2 Release JS bundle failure — Zod v4 ESM `export * as` (fixed, rebuild succeeded)
- **Problem:** first release attempt failed at
  `:app:createBundleReleaseJsAndAssets`:
  `SyntaxError: node_modules\zod\v4\classic\external.js: Export namespace should be first transformed by @babel/plugin-transform-export-namespace-from.`
- **Fix:** added `@babel/plugin-transform-export-namespace-from` (already present
  transitively at 7.29.17) as an explicit devDependency and listed it first in
  `babel.config.js` plugins, ahead of `module-resolver` and
  `react-native-worklets/plugin` (kept last). No Zod downgrade or replacement.
- **Result:** the release spike rebuild succeeded (`BUILD SUCCESSFUL in
  10m 58s`), and `tsc` (0 errors), ESLint (0 errors, 47 warnings) and Jest
  (10 suites / 110 tests) were rerun green after the change.

### 4.3 Lint clean-up
- Removed unused parameters/imports in `RestaurantCard.tsx`,
  `ResetPasswordScreen.tsx`, `toastStore.ts`, `account.test.tsx`; final result
  0 ESLint errors.

### 4.4 Emulator inspection notes
- Only AVD present is **`Pixel_9`** (Android 17 / API 37.2, x86_64 Google APIs
  Play Store, WHPX acceleration); **no `Pixel_8_Pro` AVD exists** on this machine.
- The emulator was started headless (`-no-window -gpu swiftshader_indirect`)
  because there is no usable interactive GPU/desktop OpenGL path in this environment.
- The debug APK installed (`Success`), but concurrent Gradle release compilation
  left the host at ~0.25 GB free RAM and caused "System UI isn't responding" /
  black screenshots; the emulator was stopped to let the release build complete
  and must be re-run alone for reliable screenshots.
- A startup Android 17 permission prompt appears in **debug** builds:
  `Allow BookMyTable to find, connect to, and determine the relative position of nearby devices?`
  This comes from React Native 0.89.1's debug manifest (`ACCESS_LOCAL_NETWORK`,
  needed to reach the Metro dev server; loopback via `adb reverse` is exempt) —
  it is not a BookMyTable feature and not a release-manifest addition.
- No local backend is running on `localhost:5000`, so beyond Welcome/Login/Signup
  the app shows honest offline/error states; live restaurant data cannot be
  demonstrated until a backend/staging environment is provided.

---

## 5. Blocked / deferred by recorded decisions

| Decision | Item | Status |
|---|---|---|
| D2 | SMS/OTP phone verification (Twilio/MSG91/Firebase) | Postponed; app never marks phone verified without backend verification; Profile shows "Not verified" honestly |
| D3 | Razorpay payments | Compile-only spike; no checkout UI or runtime test (no test keys/order, no backend). No code imports the library at runtime yet |
| D4 | Maps | Google Maps deep links only (`https://www.google.com/maps/search/?api=1&query=lat,lng`); no paid map SDK/API key |
| D5 | Google Sign-In | Deferred; no button or OAuth config |
| D6 | Release identity & distribution | No final `applicationId` (still `com.bookmytable_app`), no release keystore / GitHub Releases / signing secrets; `release` build type still uses the debug signing config and **must not be distributed** |
| D7 | Environments | Separate debug/release config implemented; **no staging/production URLs or test accounts available**; nothing invented |
| D8 | Static content (About/Help/Terms/Privacy/Contact) | Approved but not built yet |
| D9 | Backend changes (BC-01A, BC-01..BC-06) | **Not approved, not implemented**; no files in `Book-My-Table` were modified |

### Known limitations / gaps
- Bookings: no reservation/availability/hold/payment/QR flow yet; Bookings tab is
  an honest "coming next" screen.
- Profile: read-only; no editing, password change, favorites list screen,
  rewards redemption.
- No notifications center/push, no review submission, no static pages.
- Razorpay, `react-native-qrcode-svg`, `socket.io-client` are installed and
  native code compiles, but relevant product screens are not built.
- Jest render tests produce non-fatal React `act(...)` console warnings from
  React Query timers; all assertions pass.
- First debug build from scratch takes ~30 minutes on this machine (4 ABIs);
  incremental builds are faster.
- Release compile spike is verified for arm64-v8a only and with `example.invalid`
  URLs; not a deployable artifact.

---

## 6. Repository state

- Branch has a single existing commit `e727bee Initial commit`; **no commit was
  created for this work** — changes are present in the working tree:
  - 15 modified tracked files (`.eslintrc.js`, `.gitignore`, `App.tsx`,
    `android/app/build.gradle`, `AndroidManifest.xml`, `MainActivity.kt`,
    `MainApplication.kt`, `strings.xml`, `app.json`, `babel.config.js`,
    `index.js`, `jest.config.js`, `package.json`, `package-lock.json`,
    `tsconfig.json`) and 1 deleted (`__tests__/App.test.tsx`).
  - Untracked: `src/` (full app source), `__tests__/*` (10 suites),
    `jest.setup.js`, `docs/` (all audit/planning docs + this report),
    `android/app/src/main/java/com/bookmytable_app/BMTBuildConfigModule.kt`
    and `BMTBuildConfigPackage.kt`.
- `.gitignore` now also excludes local verification artifacts
  (`android-build*.log`, `emulator*.log`, `metro.log`, `screenshot*.png`,
  `*.apk`, `*.aab`); `android/local.properties` and `android/bmt.properties`
  are already ignored. No secrets, keys or credentials are committed.
- The release build spike produced `android/app/build/outputs/apk/release/app-release.apk`
  (36,571,406 bytes); it is signed with the debug keystore and uses placeholder
  `example.invalid` URLs — it must not be shared or installed as a product build.

---

## 7. Recommended next steps & approval gates

1. **Finish emulator UI inspection:** restart AVD `Pixel_9` alone (not
   concurrently with Gradle) and capture Welcome/Login/Signup plus offline
   Home/Explore error states. Build verification and test reruns are complete.
2. **Provide a reachable non-production backend environment** (staging URLs +
   test accounts, or approval to run the local backend against a test DB) so
   real Home/Explore/Restaurant flows can be integration-tested on the emulator.
   This needs D7/D9 decisions — nothing will be invented.
3. **Approve D3 test credentials** (Razorpay test key/order capability on
   staging) if the runtime checkout smoke test should be performed before
   booking UI work.
4. **Confirm D6 identity/signing plan** (final `applicationId`, release keystore
   handling, GitHub Releases distribution) before any release-candidate work.
5. **Commit checkpoint** of the current uncommitted work once you are happy with
   the verification results (not done automatically).

---

*Supporting documents: [README.md](./README.md) · [ENVIRONMENT_CONFIG.md](./ENVIRONMENT_CONFIG.md) · [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) · [spikes/razorpay.md](./spikes/razorpay.md)*
