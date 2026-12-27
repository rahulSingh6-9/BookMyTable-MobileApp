# ENVIRONMENT_CONFIG — Build-time configuration (D7)

How the Android app receives its API base URL, Socket.IO origin and environment
name without committing secrets or environment files.

> **Status (19 Dec 2026):** the production backend URL is configured and
> verified. Both debug and release builds **default to the BookMyTable
> production backend**:
>
> - API base URL: `https://book-my-table-server-two.vercel.app/api`
> - Socket.IO origin: `https://book-my-table-server-two.vercel.app`
>
> Both the native Gradle-injected config and the JS fallback use the same
> production URL. Release builds are validated at configuration time and reject
> non-HTTPS or placeholder/local hosts (`example.invalid`, `localhost`,
> `127.0.0.1`, `10.0.2.2`). A separate staging environment is still not
> available; developer overrides remain possible for local backends.

## 1. Resolution order (Gradle)

`android/app/build.gradle` resolves each value in this order:

1. Gradle property — `-PBMT_API_URL=...` (or `~/.gradle/gradle.properties`)
2. Environment variable — `BMT_API_URL=...`
3. Git-ignored file `android/bmt.properties` (plain `KEY=VALUE` lines)
4. Default — the **production backend** for both build types

| Build type | Gradle property / env / file key | Default | Validation |
|---|---|---|---|
| debug | `BMT_API_URL` | `https://book-my-table-server-two.vercel.app/api` | none (local overrides allowed) |
| debug | `BMT_SOCKET_URL` | `https://book-my-table-server-two.vercel.app` | none |
| debug | `BMT_ENVIRONMENT` | `production` | none |
| release | `BMT_RELEASE_API_URL` | `https://book-my-table-server-two.vercel.app/api` | must start with `https://`; must not match `example.invalid`, `localhost`, `127.0.0.1` or `10.0.2.2` |
| release | `BMT_RELEASE_SOCKET_URL` | `https://book-my-table-server-two.vercel.app` | same as above |
| release | `BMT_RELEASE_ENVIRONMENT` | `production` | none |

The release validation runs in `gradle.taskGraph.whenReady` and throws a
`GradleException` naming the offending property, e.g.:

```text
BMT_RELEASE_API_URL must not use a placeholder or local host in release builds
(got: 'https://example.invalid/api').
```

### Local / staging override (debug only)

The production URL is the default because the physical phone must talk to the
real backend. To point a debug build at a local backend instead, pass values
explicitly (they are never committed):

```powershell
# Emulator reaching a backend on the host machine:
cd android
.\gradlew.bat assembleDebug `
  -PBMT_API_URL=http://10.0.2.2:5000/api `
  -PBMT_SOCKET_URL=http://10.0.2.2:5000 `
  -PBMT_ENVIRONMENT=development

# Physical device reaching the host machine's LAN IP:
.\gradlew.bat assembleDebug `
  -PBMT_API_URL=http://192.168.1.20:5000/api `
  -PBMT_SOCKET_URL=http://192.168.1.20:5000 `
  -PBMT_ENVIRONMENT=development
```

`android/bmt.properties` is git-ignored and is the recommended place for
developer-specific local URLs. It must never contain signing secrets or
third-party keys; do not commit it. Do not put local/placeholder URLs there for
release builds — the release validation rejects them.

## 2. Native → JS bridge

Gradle writes three `BuildConfig` string fields per build type
(`BMT_API_URL`, `BMT_SOCKET_URL`, `BMT_ENVIRONMENT`). The small Kotlin module
`BMTBuildConfigModule` (registered manually in `MainApplication.kt` as
`BMTBuildConfigPackage`) exposes them as `NativeModules.BMTBuildConfig`:

```ts
// src/config/env.ts
API_URL    // always ends with /api, no trailing slash
SOCKET_URL // origin only: trailing slashes and any /api suffix removed
APP_ENV    // 'production' by default
IS_PRODUCTION
REQUEST_TIMEOUT_MS = 15000
```

Normalisation rules (single source in `src/config/env.ts`):

- `API_URL`: trims whitespace, strips trailing slashes, appends `/api` when it
  is not already present. Endpoint paths passed to the API client always start
  with `/` (e.g. `/discovery/search`); Axios joins them without double slashes.
- `SOCKET_URL`: trims whitespace, strips trailing slashes and any trailing
  `/api`, because Socket.IO connects to the server origin.
- The JS fallback (`PRODUCTION_API_URL` / `PRODUCTION_SOCKET_URL`) is used
  **only** when the native module is missing, e.g. Jest tests or a not-yet-linked
  JS runtime. It points at the same production backend — never `localhost`,
  `10.0.2.2` or `example.invalid`.

All API service modules (`src/api/*.api.ts`) call the single Axios client in
`src/services/http/apiClient.ts`, which reads `API_URL` from `src/config/env.ts`.
No service module hardcodes a backend URL. The Socket.IO client reads
`SOCKET_URL` from the same module.

The production backend mounts every endpoint under `/api` (`app.use("/api", ...)`
in `Bookmytable-Backend/src/app.js`), so the base URL includes `/api` and
service paths are relative to it (e.g. `/discovery/cities`,
`/discovery/homepage-sections`, `/discovery/search`, `/discovery/nearby`,
`/discovery/:slug`, `/discovery/:slug/menu`, `/reviews/restaurant/:id`,
`/auth/login/web`, `/auth/signup`, `/users/me`, `/users/favorites`).

## 3. Example commands

```powershell
# Debug build — defaults to the production backend
cd android
.\gradlew.bat assembleDebug

# Release build — also defaults to production, and validates the URLs
.\gradlew.bat assembleRelease

# Release build with a deliberately invalid placeholder (MUST fail fast)
.\gradlew.bat assembleRelease `
  -PBMT_RELEASE_API_URL=https://example.invalid/api `
  -PBMT_RELEASE_SOCKET_URL=https://example.invalid

# Inspect the generated BuildConfig values
Select-String -Path app\build\generated\source\buildConfig\debug\com\bookmytable_app\BuildConfig.java `
  -Pattern 'BMT_'
```

## 4. What is deliberately NOT configured yet

| Item | Status | Gate |
|---|---|---|
| Production API + Socket URL | ✅ Configured as default: `https://book-my-table-server-two.vercel.app` | — |
| Separate staging API + Socket URL | Not available — no staging deployment exists | D7 / D9 |
| Staging/production test accounts | Not available | D7 |
| Google Maps API key | Not used — Google Maps deep links only | D4 |
| Google Sign-In OAuth client | Not configured / feature deferred | D5 |
| Release keystore, final `applicationId`, GitHub Releases secrets | Not configured / deferred; release still uses the debug signing config and must not be distributed | D6 |
| SMS/OTP provider credentials | None — no phone verification flow built | D2 |
| Razorpay test/live keys | None in the app bundle; payment UI not built | D3 |

## 5. Windows build prerequisite — long paths (CMake 3.31.6)

On Windows the SDK's default **CMake 3.22.1** bundles **Ninja 1.10.2**, which
fails New Architecture codegen object paths longer than 260 characters:

```text
> Task :app:buildCMakeDebug[arm64-v8a] FAILED
ninja: error: Stat(rngesturehandler_codegen_autolinked_build/CMakeFiles/
react_codegen_rngesturehandler_codegen.dir/C_/Users/.../node_modules/
react-native-gesture-handler/.../RNGestureHandlerDetectorShadowNode.cpp.o):
Filename longer than 260 characters
```

This project lives under a long OneDrive path (~56 characters), so the
gesture-handler codegen object path reached ~404 characters. Fix used on
18 Dec 2026 (no `node_modules` edits, no New Architecture disablement, no
project moves):

1. Install the newer SDK package (user-local, no admin):

   ```powershell
   sdkmanager.bat "cmake;3.31.6"
   ```

   CMake 3.31.6 bundles **Ninja 1.12.1**, which shortens object names and
   supports long paths on Windows.

2. Point AGP at it in the git-ignored, machine-local `android/local.properties`:

   ```properties
   sdk.dir=C:/Users/<you>/AppData/Local/Android/Sdk
   cmake.dir=C:/Users/<you>/AppData/Local/Android/Sdk/cmake/3.31.6
   ```

   This file is already ignored by `.gitignore` and must not be committed.
   Every Windows developer/CI agent needs either this `cmake.dir` or a project
   location short enough for Ninja 1.10.2. (Expo/RN docs also recommend enabling
   the Windows `LongPathsEnabled` policy, which needs administrator rights and
   a reboot; not required by the CMake 3.31.6 run here.)

What does **not** work: mapping the project to a short drive with
`subst S:` — React Native Gradle codegen rejects mixed path roots
(`this and base files have different root paths: S:\node_modules\... and
C:\Users\...\node_modules\...`). A root Gradle subproject hook also fails in
AGP 9 (`It is too late to set version`). Do not edit `node_modules`.

`android/local.properties` is not tracked by Git, so no repository files were
changed for this workaround beyond this documentation.

## 6. Verification log

### 18 Dec 2026 (foundation)

- `npx tsc --noEmit` → 0 errors; `npx eslint .` → 0 errors (47 warnings);
  `npx jest --ci --runInBand` → 10 suites / 110 tests passed.
- `.\gradlew.bat assembleDebug` → `BUILD SUCCESSFUL in 29m 54s`, 467 tasks, all
  4 ABIs; debug APK produced (needed CMake 3.31.6; CMake 3.22.1 failed on
  Ninja's 260-char limit).
- `assembleRelease --dry-run` without URLs → failed fast under the old rule.
- Release compile spike with placeholder `example.invalid` URLs → succeeded
  under the old rule. **That placeholder is now rejected** by the 19 Dec
  validation rule (see below); the historical spike artifact is not
  distributable.

### 19 Dec 2026 (production URL + runtime fixes)

Safe, non-mutating production endpoints checked from this machine with HTTP GET:

| Endpoint | Result |
|---|---|
| `GET /api/discovery/cities` | 200 `{"success":true,"data":["Jaipur","Kota","Mumbai","New Delhi"]}` |
| `GET /api/discovery/homepage-sections?city=Jaipur` | 200, `success:true`, real restaurant sections |
| `GET /api/discovery/search?limit=2` | 200, `success:true`, real results (`pagination` present) |
| `GET /api/discovery/royal-spice-hub-delhi` | 200, `success:true`, restaurant detail |
| `GET /api/discovery/royal-spice-hub-delhi/menu` | 200, `success:true`, `categories:[]`, `items:[]` (this restaurant has no menu data yet) |
| `GET /api/reviews/restaurant/6a0a1002bb1dc63195282592?page=1&limit=2&sort=newest` | 200, `success:true`, `averageRating:4.7`, `totalReviews:520` |
| `GET /api/users/me` without a token | 401 (authentication required — expected) |

- Authenticated endpoints (profile, favourites, any booking/payment flow) were
  **not** tested: no test account/credentials and booking/payment UI does not
  exist yet.
- Android debug/release builds and device runtime checks: see
  [RUNTIME_FIXES_REPORT_2026_12_19.md](./RUNTIME_FIXES_REPORT_2026_12_19.md).
- Developer workflow: [DEVELOPMENT_WORKFLOW.md](./DEVELOPMENT_WORKFLOW.md).
