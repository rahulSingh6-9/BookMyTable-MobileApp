# DEVELOPMENT_WORKFLOW — Metro, physical device & Windows build

Practical command sequence for running the debug app on a **physical Android
device** without starting duplicate Metro servers.

> **One Metro server only.** Leave a single Metro process running on port
> `8081`. If another terminal already runs Metro for this project, do not start
> a second one — either reuse the running server or stop it first (see §3).
> Starting a second server makes the React Native CLI fall back to port `8082`,
> which creates two packagers and confusing `adb reverse` mappings.

## 1. Prerequisites

- Android SDK platform-tools (`adb`) and platform-tools on `PATH` (or use the
  full path, e.g. `C:\Users\<you>\AppData\Local\Android\Sdk\platform-tools\adb.exe`).
- One physical Android device connected over USB with **USB debugging** enabled
  (`adb devices` shows it as `device`).
- Project dependencies installed (`npm install`) and the debug APK built at
  least once (see §4).

## 2. Normal start sequence

**Terminal A — Metro (keep it running):**

```powershell
cd C:\Users\<you>\...\BookMyTable_App
npm start
```

This runs `react-native start` on port `8081`. Leave it open.

**Terminal B — device:**

```powershell
cd C:\Users\<you>\...\BookMyTable_App
adb devices
adb reverse tcp:8081 tcp:8081
npm run android:device
```

- `npm run android:device` runs `react-native run-android --no-packager`, so it
  builds the debug APK (incremental), installs it on the connected device and
  launches it **without** starting another Metro server.
- `adb reverse tcp:8081 tcp:8081` lets the debug app reach Metro at
  `localhost:8081` over USB. Re-run it after reconnecting the cable or
  restarting `adb`.
- Only one device connected? Nothing else is needed. Multiple devices:
  `npm run android:device -- --device <name-or-id>`.

**JS-only changes** (TypeScript/TSX, styles, strings, tests): save the file and
let Fast Refresh reload the app from the single Metro on `8081`. No rebuild or
reinstall is needed.

**Native changes** (anything under `android/` such as launcher icons,
`AndroidManifest.xml`, `build.gradle`, Kotlin/Java, native libraries): run
`npm run android:device` again (or `cd android; .\gradlew.bat assembleDebug`
followed by `adb install -r ...`). Metro is not needed to *compile* Android
resources, but a debug APK still needs Metro at runtime to load JS.

## 3. Port 8081 / 8082 conflict

Symptoms:

```text
Another process is running on port 8081.
```

The CLI may then start Metro on `8082`. That second server is the duplicate
(reported during the first physical-device install on 19 Dec 2026). It is a
development workflow issue only — it is **not** the cause of the earlier
`RestaurantScreens` navigation error.

Check what is listening (read-only):

```powershell
Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
  Where-Object { $_.LocalPort -in 8081, 8082 } |
  Select-Object LocalPort, OwningProcess

# Confirm the owning process is this project's Metro before touching it:
Get-CimInstance Win32_Process -Filter "ProcessId=<pid>" |
  Select-Object ProcessId, Name, CommandLine

adb reverse --list
```

Resolution rules:

- **A Metro server for this project is already running on 8081** → reuse it;
  do not start another. Make sure `adb reverse tcp:8081 tcp:8081` exists and
  run `npm run android:device`.
- **Two Metro servers are running for this project** → keep one (prefer 8081),
  stop only the duplicate Node process after verifying its command line points
  at this project's `react-native ... start`. Never kill unrelated Node/Java
  processes. Then remove the stale reverse mapping
  (`adb reverse --remove-all`) and add `adb reverse tcp:8081 tcp:8081` again.
- **Metro is stuck / needs a clean cache** → stop the single Metro and run
  `npm run start:reset` (`react-native start --reset-cache`).

On 19 Dec 2026 two project Metro servers (`node .../react-native/cli.js start`)
were found on ports `8081` and `8082`, with `adb reverse tcp:8082 tcp:8082`
pointing the phone at the duplicate. They were stopped and replaced by a single
Metro on `8081` for verification.

## 4. Native debug builds on Windows

The project lives under a long OneDrive path, so the SDK's default CMake
3.22.1 / Ninja 1.10.2 fails on >260-character New Architecture codegen object
paths. This machine uses CMake 3.31.6 via the git-ignored, machine-local
`android/local.properties`:

```properties
sdk.dir=C:/Users/<you>/AppData/Local/Android/Sdk
cmake.dir=C:/Users/<you>/AppData/Local/Android/Sdk/cmake/3.31.6
```

Do not commit `android/local.properties`. Full details are in
[ENVIRONMENT_CONFIG.md](./ENVIRONMENT_CONFIG.md) §5.

Build debug APK only (no install):

```powershell
cd android
.\gradlew.bat assembleDebug --console=plain
```

Then install the APK manually if needed:

```powershell
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
```

## 5. API configuration for device runs

The debug build defaults to the production backend
`https://book-my-table-server-two.vercel.app/api` (see
[ENVIRONMENT_CONFIG.md](./ENVIRONMENT_CONFIG.md)). No local backend is needed
for normal device runs. To point a debug build at a local/staging backend
instead, override at build time without editing source:

```powershell
cd android
.\gradlew.bat assembleDebug `
  -PBMT_API_URL=http://<host-lan-ip>:5000/api `
  -PBMT_SOCKET_URL=http://<host-lan-ip>:5000 `
  -PBMT_ENVIRONMENT=development
```

(For the Android emulator use `10.0.2.2`; the app intentionally defaults to
production so a physical phone works out of the box.)

## 6. Quick checklist

1. Single Metro running on `8081` (`npm start`).
2. `adb devices` shows the phone as `device`.
3. `adb reverse tcp:8081 tcp:8081`.
4. `npm run android:device`.
5. Launcher shows the **BookMyTable** logo (generated from the official
   Cloudinary brand logo) and the app label `BookMyTable`.
