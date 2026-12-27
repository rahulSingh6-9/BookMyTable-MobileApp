# BookMyTable — App Update System Phase 1 Report

**Date:** 2026-12-27  
**Scope:** `Book-My-Table/Bookmytable-Backend` and `BookMyTable_App` only.  
**Phase 2 (Deferred):** GitHub Actions, GitHub webhook integration, automated publishing.

---

## 1. Existing Architecture Findings

- **Backend (`Book-My-Table/Bookmytable-Backend/`):**
  - Express 5.2.1, Mongoose 9.6.1, ES modules, Joi validation.
  - Auth middleware (`src/middleware/auth.middleware.js`): `verifyToken` (JWT) and `verifyAdmin` (`ADMIN_ROLES`).
  - Admin router (`src/modules/admin/index.routes.js`) mounted at `/api/admin`.
  - Public API router (`src/routes/api.router.js`) mounted at `/api`.
- **Mobile (`BookMyTable_App/`):**
  - React Native `0.89.1`, React `19.3.0`, TypeScript, Hermes, New Architecture.
  - Android package name: `com.bookmytable_app`, `versionCode 1`, `versionName "1.0"`, `minSdkVersion 24`, `compileSdkVersion 37`, `targetSdkVersion 37`, Kotlin `2.3.21`.
  - Existing native module pattern: `BMTBuildConfigModule.kt` registered in `BMTBuildConfigPackage.kt` inside `MainApplication.kt`.
  - Signing config: currently uses `signingConfigs.debug` for both `debug` and `release` (left **unchanged** per restriction; noted for production release distribution).
  - Theme: cream/red BookMyTable tokens via `useTheme()` (`colors.card`, `colors.primary`, `colors.primaryTint`, `colors.warningBg`, `colors.destructive`).

---

## 2. Files Created & Modified

### Backend (`Book-My-Table/Bookmytable-Backend/`)
- **Created:**
  - `src/models/appVersion.model.js` (`app_versions` collection)
  - `src/modules/app-update/appUpdate.validation.js`
  - `src/modules/app-update/appUpdate.service.js`
  - `src/modules/app-update/appUpdate.controller.js`
  - `src/modules/app-update/appUpdate.routes.js`
  - `src/modules/admin/appUpdates/adminAppUpdate.routes.js`
  - `tests/appUpdate.test.mjs`
- **Modified:**
  - `src/models/index.js` (exported `AppVersion`)
  - `src/routes/api.router.js` (mounted `/app-updates`)
  - `src/modules/admin/index.routes.js` (mounted `/app-updates` under `/api/admin`)

### Mobile (`BookMyTable_App/`)
- **Created:**
  - `android/app/src/main/res/xml/file_paths.xml`
  - `android/app/src/main/java/com/bookmytable_app/BMTAppUpdaterModule.kt`
  - `src/features/appUpdate/appUpdate.types.ts`
  - `src/features/appUpdate/appUpdate.api.ts`
  - `src/features/appUpdate/nativeUpdater.ts`
  - `src/features/appUpdate/appUpdateStore.ts`
  - `src/features/appUpdate/AppUpdateDialog.tsx`
  - `src/features/appUpdate/AppUpdateHost.tsx`
  - `__tests__/appUpdate.test.tsx`
- **Modified:**
  - `android/app/src/main/AndroidManifest.xml` (added `REQUEST_INSTALL_PACKAGES` and `FileProvider`)
  - `android/app/src/main/java/com/bookmytable_app/BMTBuildConfigPackage.kt` (registered `BMTAppUpdaterModule`)
  - `src/app/AppShell.tsx` (mounted `AppUpdateHost`)

### Dependencies Added
- **None.** Reused native Android SDK APIs (`PackageManager`, `HttpURLConnection`, `MessageDigest`, `FileProvider`, `Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES`) and existing JS libraries (`axios`, `zustand`, `lucide-react-native`).

---

## 3. MongoDB Schema (`app_versions`)

| Field | Type | Constraints |
|---|---|---|
| `platform` | `String` | enum `["android"]`, required |
| `versionName` | `String` | required, max 40 |
| `versionCode` | `Number` | required, integer >= 1 |
| `downloadUrl` | `String` | required, HTTPS URL only |
| `releaseNotes` | `String` | default `""`, max 4000 |
| `isMandatory` | `Boolean` | default `false` |
| `minSupportedVersionCode` | `Number` | integer >= 1, <= `versionCode` |
| `checksum` | `String` | required, lowercase 64-char SHA-256 hex |
| `isActive` | `Boolean` | default `true` |
| `publishedAt` | `Date` | default `Date.now` |
| `createdBy` | `ObjectId` | ref `User`, default `null` |
| `createdAt` / `updatedAt` | `Date` | Mongoose `timestamps: true` |

**Indexes:**
- Unique: `{ platform: 1, versionCode: 1 }`
- Partial unique: `{ platform: 1, isActive: 1 }` where `{ isActive: true }` (at most one active release per platform)

---

## 4. API Documentation & Example Responses

### `GET /api/app-updates/android?currentVersionCode=1&currentVersionName=1.0` (Public)
```json
{
  "success": true,
  "data": {
    "updateAvailable": true,
    "isMandatory": false,
    "latestVersionName": "1.0.1",
    "latestVersionCode": 2,
    "releaseNotes": "Bug fixes and improvements",
    "downloadUrl": "https://github.com/OWNER/REPO/releases/download/v1.0.1/BookMyTable.apk",
    "checksum": "<64-char-sha256>",
    "minSupportedVersionCode": 1,
    "publishedAt": "2026-12-27T12:00:00.000Z"
  }
}
```

### Admin Release Management (Protected: `verifyToken` + `verifyAdmin`)
- `POST /api/admin/app-updates` — Publish release (rejects duplicate/older `versionCode`, HTTP URLs, invalid SHA-256, `minSupportedVersionCode > versionCode`; deactivates previous active release).
- `GET /api/admin/app-updates?platform=android&page=1&limit=20` — Paginated release history.
- `GET /api/admin/app-updates/active?platform=android` — Current active release.
- `PATCH /api/admin/app-updates/:id/deactivate` — Deactivate a release.

---

## 5. Android Permissions & Security

- `android.permission.REQUEST_INSTALL_PACKAGES` (Android 8+ prompts user via `Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES` scoped to `package:com.bookmytable_app`).
- `androidx.core.content.FileProvider` (`${applicationId}.fileprovider`) exposing only `cacheDir/updates/`.
- HTTPS-only downloads (redirect hops also verified to remain HTTPS).
- Concurrent download prevention via `AtomicBoolean`.
- Streaming SHA-256 digest verification; **mismatched APKs are immediately deleted** and rejected.
- No silent install, no bypass of Android installer confirmation, no GitHub tokens or secrets in mobile code.

---

## 6. Test Results

- **Backend (`node --test --test-concurrency=1 tests/appUpdate.test.mjs`):** **PASS** (1/1 comprehensive suite passing all 9 assertions using mocked in-memory DB — zero production DB writes).
- **Mobile Typecheck (`npm run typecheck`):** **PASS** (exit `0`, 0 errors).
- **Mobile Jest (`npx jest --runInBand --watchAll=false __tests__/appUpdate.test.tsx`):** **PASS** (`8/8` passed, `75.992 s`).
- **Physical Device Installation:** Not executed automatically because native Kotlin/Manifest changes require a signed APK rebuild and live HTTPS release URL; no fake release records were inserted into production MongoDB.

---

## 7. Building a Signed Release APK (Manual Command)

```powershell
cd BookMyTable_App/android
.\gradlew.bat assembleRelease
# Output: BookMyTable_App/android/app/build/outputs/apk/release/app-release.apk
# Compute SHA-256:
Get-FileHash .\app\build\outputs\apk\release\app-release.apk -Algorithm SHA256
```

*(Note: Replace `signingConfigs.debug` with a production release keystore in `android/app/build.gradle` before public distribution — keep the same signing key across all future updates so Android installs updates in place without wiping app data.)*
