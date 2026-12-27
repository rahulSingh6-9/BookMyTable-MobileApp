# Spike — `react-native-razorpay` on RN 0.89.1 / New Architecture (D3)

**Scope (per D3):** a *limited compatibility spike only* — verify the library
compiles and links into the Android app on RN 0.89.1 with New Architecture and
Hermes enabled, using test credentials only. **No real payments were initiated,
no live/test Razorpay keys exist in this repo, and no checkout UI was built.**
D2 (SMS/OTP) and backend availability currently block any end-to-end payment
test anyway.

## Package under test

| Item | Value |
|---|---|
| Package | `react-native-razorpay@3.0.0` |
| JS entry | `RazorpayCheckout.js` — `RazorpayCheckout.open(options, successCallback, errorCallback)` promise API + `onExternalWalletSelection` |
| New Arch support | Yes, declared:
| | • `codegenConfig` (`RNRazorpayCheckoutSpec`, `com.razorpay.rn`) in `package.json` |
| | • `android/build.gradle` applies `com.facebook.react` and adds `src/newarch` when `newArchEnabled=true` |
| | • `android/src/newarch/java/com/razorpay/rn/RazorpayModule.java` extends the codegen spec (`NativeRazorpayCheckoutSpec`) |
| | • JS runtime detection picks TurboModule specs when `__turboModuleProxy` / `TurboModuleRegistry` / `nativeFabricUIManager` exists, with `NativeModules.*` fallback |
| Native Android dependency | `com.razorpay:checkout:1.6.41` (Razorpay's official Android checkout SDK) |
| Peer requirements | `react >= 16.8.0`, `react-native >= 0.66.0` (project: React 19.3.0, RN 0.89.1) |

## Build verification

| Build | Result | Evidence (18 Dec 2026) |
|---|---|---|
| `:react-native-razorpay:compileDebugJavaWithJavac` | ✅ Compiled during `assembleDebug` (`BUILD SUCCESSFUL in 29m 54s`, 467 tasks) with `newArchEnabled=true`; no Java/Kotlin errors from the library | see log excerpts below |
| `:react-native-razorpay:bundleDebugAar` | ✅ Succeeded; `react-native-razorpay-debug.aar` produced (9,658 bytes) | see log excerpts below |
| Android debug APK (`assembleDebug`) | ✅ `BUILD SUCCESSFUL`; `android/app/build/outputs/apk/debug/app-debug.apk` (226,698,405 bytes, all 4 ABIs) | `android-build-debug.log` |
| Release codegen + Java compile + AAR | ✅ `generateCodegenSchemaFromJavaScript`, `generateCodegenArtifactsFromSchema`, `compileReleaseJavaWithJavac`, `bundleReleaseAar` all succeeded with `newArchEnabled=true` | see log excerpts below |
| Android release compile with dummy URLs (no signing/keys) | ✅ `BUILD SUCCESSFUL in 10m 58s`, 560 tasks, arm64-v8a only. Run with `-PBMT_RELEASE_API_URL=https://example.invalid/api -PBMT_RELEASE_SOCKET_URL=https://example.invalid`; APK `android/app/build/outputs/apk/release/app-release.apk` (36,571,406 bytes). **Debug-signed + placeholder URLs — spike artifact only, not distributable** | `android-build-release.log` |

> Note: the first release attempt failed at `:app:createBundleReleaseJsAndAssets`
> (Zod v4 `export * as` ESM syntax) before reaching the Razorpay tasks. Fixed by
> adding `@babel/plugin-transform-export-namespace-from` first in
> `babel.config.js` (see [ENVIRONMENT_CONFIG.md](../ENVIRONMENT_CONFIG.md)); the
> rebuild then completed successfully. The release spike was also the first
> build to use CMake 3.31.6 for long Windows codegen paths.

## What IS proven

- Gradle configuration, autolinking, codegen for `RNRazorpayCheckoutSpec`, Java
  compilation and runtime bundling of `react-native-razorpay@3.0.0` succeed on
  RN 0.89.1 with New Architecture + Hermes + edge-to-edge.
- No dependency downgrade or New Architecture disablement was needed.

## What is NOT proven (honest gaps)

- **No runtime checkout test.** Opening `RazorpayCheckout.open(...)` on a
  device/emulator, the native bottom sheet, success/cancel/failure callbacks,
  and background/foreground transitions were not exercised: no test Razorpay
  key/order exists, the backend is not running here, and iOS is out of scope.
- **No end-to-end hold → pay → verify flow.** Those screens do not exist yet
  (Milestone 3.3) and depend on D2 (phone verification before hold/order) and
  on a reachable environment (D7/D9).
- `react-native-razorpay` is installed and compiled but **not imported by any
  screen yet**, so it is not part of the current JS runtime path.
- The module's events rely on `NativeEventEmitter`; actual event delivery in
  bridgeless/Hermes mode is only verifiable on a device with a real checkout.

## Recommendation

- Keep `react-native-razorpay@3.0.0` as the intended payment bridge; the
  compile-time integration on RN 0.89.1 + New Arch is green.
- Before booking/payment UI work (Milestone 3.3), run a **device runtime
  smoke test** with Razorpay *test* keys on the chosen staging backend:
  open checkout, cancel, success with test card, failure callback, app
  background/foreground. This requires D2/D3 credentials + backend environment.
- Fallback if the runtime smoke test fails: a minimal custom TurboModule
  wrapping `com.razorpay:checkout:1.6.41` (or a JS-only fallback via Razorpay
  Checkout.js/web in a WebView), to be reported and approved before work.
  No fallback code has been written.

## Build log excerpts

_Extracted from `android-build-debug.log` and `android-build-release.log`._

| Build | Timestamp (18 Dec 2026) | Log line / outcome |
|---|---|---|
| Debug (`assembleDebug`) | 20:58:43 (build finished) | `> Task :react-native-razorpay:generateCodegenSchemaFromJavaScript`, `> Task :react-native-razorpay:generateCodegenArtifactsFromSchema`, `> Task :react-native-razorpay:compileDebugJavaWithJavac`, `> Task :react-native-razorpay:bundleDebugAar` — all succeeded; `BUILD SUCCESSFUL in 29m 54s`, `467 actionable tasks`; APK `app-debug.apk` 226,698,405 bytes |
| Release spike (`assembleRelease`, dummy URLs, arm64-v8a) | 22:15:33 (build finished) | `> Task :react-native-razorpay:generateCodegenSchemaFromJavaScript UP-TO-DATE`, `> Task :react-native-razorpay:generateCodegenArtifactsFromSchema UP-TO-DATE`, `> Task :react-native-razorpay:compileReleaseJavaWithJavac UP-TO-DATE`, `> Task :react-native-razorpay:bundleReleaseAar` — succeeded; `BUILD SUCCESSFUL in 10m 58s`, `560 actionable tasks: 386 executed, 174 up-to-date`; APK `app-release.apk` 36,571,406 bytes |
| AAR artifact (debug) | — | `android/node_modules/react-native-razorpay/...` build outputs include `react-native-razorpay-debug.aar` (9,658 bytes) |
| Runtime checkout | – | **Not tested** (no test keys, no order, backend not running) |

## 19 Dec 2026 update — placeholder release URLs are now rejected

The dummy-URL release spike above predates the release URL validation added on
19 Dec 2026. `android/app/build.gradle` now defaults both debug and release to
the real production backend (`https://book-my-table-server-two.vercel.app`)
and fails fast with a `GradleException` when a release build is given a
non-HTTPS URL or a placeholder/local host (`example.invalid`, `localhost`,
`127.0.0.1`, `10.0.2.2`). The 18 Dec `app-release.apk` artifact remains a
non-distributable spike. See [ENVIRONMENT_CONFIG.md](../ENVIRONMENT_CONFIG.md)
and [RUNTIME_FIXES_REPORT_2026_12_19.md](../RUNTIME_FIXES_REPORT_2026_12_19.md).
Runtime checkout testing is still not done (D3 keys/order + D2/D7 open).
