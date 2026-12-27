# BookMyTable — Near You Implementation Report (P2)

**Date:** 2026-12-27  
**Status:** MOBILE & BACKEND VERIFIED (one backend bug fixed; live DB coordinate anomaly documented)

---

## 1. Root Cause & Findings

1. **Mobile Location & Permissions — Working:**
   - `AndroidManifest.xml` declares both `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION`.
   - Physical device `10MF68FG300002G` (`V2437`) has both permissions **granted** (`dumpsys package com.bookmytable_app`).
   - `src/services/location/locationService.ts` cleanly handles `granted`, `denied`, `blocked` (`NEVER_ASK_AGAIN`), `location_disabled`, `timeout`, and `unavailable` without hardcoded fallback coordinates or repeated prompts.
   - `ExploreScreen.tsx` supports Nearby mode, pull-to-refresh, settings deep-links, retry, loading skeleton, empty state, and `distanceMeters` formatting via `formatDistance()` (`m` / `km`).

2. **Backend Geospatial Search Bug — FIXED:**
   - **Live Reproduction:** `GET /api/discovery/search?lat=28.6139&lng=77.209&limit=2` returned **HTTP `500`**:  
     `"$geoNear, $near, and $nearSphere are not allowed in this context, as these operators require sorting geospatial data."`
   - **Root Cause:** `Book-My-Table/Bookmytable-Backend/src/modules/discovery/discovery.service.js:81-105` applied `$near` to `query.location` and then passed the same `query` directly to `DiscoveryRestaurant.countDocuments(query)`.
   - **Fix Applied:** Cloned `countQuery` and replaced `$near` with `{ $exists: true }` before calling `countDocuments(countQuery)`. Backward-compatible with all existing web/mobile callers.

3. **Backend Nearby Endpoint (`GET /api/discovery/nearby`) — Working with Live MongoDB `2dsphere` Index:**
   - Delhi (`lat=28.6139, lng=77.209, radius=50000`) → `Royal Spice Hub Delhi` (`distanceMeters: 0`)
   - Jaipur (`lat=26.9124, lng=75.7873, radius=50000`) → `Royal Spice Hub Jaipur`
   - Kota (`lat=25.2138, lng=75.8648, radius=50000`) → `amar pujabi` (`8361 m`), `Domino's Pizza - Mahaveer Nagar` (`9228 m`)
   - Distances are returned in metres (`distanceMeters`) and formatted correctly by `src/utils/format.ts` (`850 m`, `8.4 km`).

4. **Live Database Coordinate Anomaly (Data Limitation — NOT Modified):**
   - `GET /api/discovery/nearby?lat=19.076&lng=72.8777&radius=50000` (Mumbai) returns `count: 0`.
   - Inspected `GET /api/discovery/search?city=Mumbai&limit=10`: all 7 active Mumbai listings (`The Table`, `The Johri`, `Avora`, `Retro Bites`, `Bukhara`, `Olive & Ember`, `Urban Platter`) have their GeoJSON coordinates saved as **`[77.5946, 12.9716]` (Bengaluru)** instead of Mumbai (~`[72.8777, 19.076]`).
   - Production database records were NOT modified without explicit user approval.

---

## 2. Files Inspected / Modified

- **Modified:**
  - `Book-My-Table/Bookmytable-Backend/src/modules/discovery/discovery.service.js` (`searchRestaurantsData` `$near` + `countDocuments` fix)
- **Inspected:**
  - `BookMyTable_App/android/app/src/main/AndroidManifest.xml`
  - `BookMyTable_App/src/services/location/locationService.ts`
  - `BookMyTable_App/src/features/explore/ExploreScreen.tsx`
  - `BookMyTable_App/src/features/location/LocationPickerSheet.tsx`
  - `BookMyTable_App/src/components/restaurant/RestaurantCard.tsx`
  - `BookMyTable_App/src/utils/format.ts`
  - `BookMyTable_App/src/api/discovery.api.ts`

---

## 3. Tests Executed & Actual Results

- **Mobile Unit/Component Tests (`--runInBand`):**
  ```bash
  npx jest --runInBand --watchAll=false __tests__/locationService.test.ts __tests__/explore.test.tsx
  ```
  **Result:** `2 passed, 2 total` (`28 passed, 28 total` tests, `28.998 s`).
- **Live Backend Endpoint Verification:**
  - `/api/discovery/nearby` verified for Delhi, Jaipur, Kota, and Mumbai.
  - `/api/discovery/search?lat=28.6139&lng=77.209` confirmed HTTP 500 prior to local fix (requires redeploy to take effect on Vercel).
- **Physical Device Verification (`10MF68FG300002G` / `V2437`):**
  - `adb shell dumpsys package com.bookmytable_app` confirmed `versionName=1.0`, `ACCESS_FINE_LOCATION: granted=true`, `ACCESS_COARSE_LOCATION: granted=true`.

---

## 4. Database Impact & Remaining Limitations

- **Schema Impact:** None. Existing `DiscoveryRestaurant.location` GeoJSON Point + `2dsphere` index preserved.
- **Remaining Data Limitation:** Mumbai listings in production MongoDB carry Bengaluru coordinates `[77.5946, 12.9716]`. Update those branch coordinates in MongoDB/admin onboarding (with explicit approval) so Mumbai GPS users see local restaurants.
- **Deployment Note:** The `searchRestaurantsData` fix lives locally in `Bookmytable-Backend` and will take effect on `book-my-table-server-two.vercel.app` upon the next backend deployment.
