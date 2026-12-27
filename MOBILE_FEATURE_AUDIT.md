# BookMyTable — Mobile Feature Audit (P4)

**Date:** 2026-12-27

| Feature | Classification | Evidence / Notes |
|---|---|---|
| Signup (`POST /api/auth/signup`) | **WORKING** (code + client tests) | `auth.api.ts`, `SignupScreen.tsx`, `schemas.ts` |
| Login (`POST /api/auth/login/web`) | **WORKING** (code + client tests) | `auth.api.ts`, `LoginScreen.tsx`, Keychain persistence |
| Logout & Session Tear-down | **WORKING** | `clearLocalSession()`, disconnects Socket.IO, resets to Welcome |
| Forgot / Reset Password | **WORKING** (code + client tests) | `ForgotPasswordScreen.tsx`, `ResetPasswordScreen.tsx` |
| App Restart Auth Bootstrap | **WORKING** | `useSessionBootstrap.ts`, `BootstrapSplash` with retry |
| Global 401 Session Expiry | **WORKING** | `apiClient.ts` + `sessionEvents` → clears session |
| Home Discovery Rails | **WORKING** (live API `200`) | `HomeScreen.tsx` + `/api/discovery/homepage-sections` |
| Explore Search, Filters, Pagination | **WORKING** (live API `200` + tests) | `ExploreScreen.tsx`, `FilterSheet.tsx`, `explore.test.tsx` |
| Near You (GPS + Distance) | **PARTIALLY WORKING** | Permissions granted on `V2437`, `/discovery/nearby` works for Delhi/Jaipur/Kota, Mumbai DB coords point to Bengaluru; `$near`+`countDocuments` fixed locally |
| Restaurant Detail / Menu / Reviews / Info / Gallery | **WORKING** | Dedicated screens under `src/features/restaurant/screens/` |
| Favorites Toggle & Backend Sync | **WORKING** (tests pass) | `useToggleFavorite.ts`, `FavoritesSync.tsx`, `favorites.test.tsx` |
| Favorites Dedicated List Screen | **NOT IMPLEMENTED** | Synced into `favoritesStore`, no standalone list screen yet |
| Table Availability & Selection | **PARTIALLY WORKING** (implemented, typechecked) | `BookTableScreen.tsx` + `booking.api.ts`; needs device E2E test |
| Table Hold + Razorpay Checkout + Verify | **PARTIALLY WORKING** (implemented, typechecked) | Needs sandbox Razorpay test on device |
| Booking History, Detail, QR, Cancel | **PARTIALLY WORKING** (implemented, typechecked) | `BookingsScreen.tsx` + `BookingDetailScreen.tsx`; needs device E2E test |
| Phone OTP Verification Gate (Booking) | **PARTIALLY WORKING** (implemented, typechecked) | Inline in `BookTableScreen.tsx` via `/api/verification/*` |
| Profile Display & Loyalty | **WORKING** | `ProfileScreen.tsx` (read-only identity, phone badge, loyalty) |
| Profile Editing UI | **NOT IMPLEMENTED** | API helper `updateProfile` added in `users.api.ts`; UI pending |
| Socket.IO Real-time Updates | **BLOCKED BY BACKEND HOSTING** | Client & server pass 7/7 locally; live Vercel returns HTTP `404` on `/socket.io/*` |
| AI Chatbot Integration | **DEFERRED (P6)** | Intentionally untouched under `bookmytable-recommendation/` |
| Offline Banner & Error States | **WORKING** | `OfflineBanner.tsx`, `ErrorState.tsx`, `EmptyState.tsx` |
