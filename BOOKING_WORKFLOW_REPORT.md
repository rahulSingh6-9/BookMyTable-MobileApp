# BookMyTable — Booking Workflow Report (P3)

**Date:** 2026-12-27  
**Status:** IMPLEMENTED & TYPECHECKED (requires Razorpay test/live credentials & phone-verified user for end-to-end payment execution on device)

---

## 1. Root Cause / Previous State
- `BookingsScreen.tsx` was an explicit "Online table booking is coming next" placeholder.
- `RestaurantDetailScreen.tsx` showed a "Table booking is coming next" `Alert` on tapping "Book a table".
- There were no mobile API modules for `/api/availability`, `/api/booking/*`, `/api/payments/*`, or `/api/verification/*`, even though all transactional backend endpoints already existed and `react-native-razorpay` `3.0.0` + `react-native-qrcode-svg` `6.3.59` were already installed.

---

## 2. Implemented Mobile Transactional Booking Flow

```text
RestaurantDetail ("Book a table")
  → BookTableScreen
      1. Select Date (upcoming 7 days, YYYY-MM-DD) & Guests (1–20)
      2. Fetch live slots & tables: GET /api/availability/:branchSlug?date=&guests=
      3. Subscribe to Socket.IO table:availability_changed invalidations
      4. Select Time Slot & Table(s) (validates total capacity >= guests)
      5. Phone Verification Gate (checks isPhoneVerified; inline OTP flow via
         POST /api/verification/send-phone-otp & /verify-phone-otp — never bypassed)
      6. Initiate authoritative hold: POST /api/booking/hold
         (server calculates amountDisplay, creates 10-min TableLock + Razorpay order)
      7. Live hold countdown timer (holdExpiresAt)
      8. Launch Razorpay native checkout (openRazorpayCheckout)
      9. Success callback → Server-side verification: POST /api/payments/verify
         (never marks paid from client callback alone!)
     10. Cancel / failure callback → POST /api/booking/release-hold (frees table lock)
  → BookingDetailScreen
      - Displays booking status, payment status, address, date/time/guests, grand total
      - Renders check-in QR code (GET /api/booking/:id/qr via react-native-qrcode-svg)
      - Supports cancellation subject to restaurant policy (PATCH /api/booking/:id/cancel)
  → BookingsScreen (My Bookings tab)
      - Live booking history (GET /api/booking/my) with loading/error/empty/pull-to-refresh
```

---

## 3. Files Created / Modified

- **Created:**
  - `BookMyTable_App/src/api/booking.api.ts`
  - `BookMyTable_App/src/api/verification.api.ts`
  - `BookMyTable_App/src/services/payments/razorpay.ts`
  - `BookMyTable_App/src/types/react-native-razorpay.d.ts`
  - `BookMyTable_App/src/features/bookings/BookTableScreen.tsx`
  - `BookMyTable_App/src/features/bookings/BookingDetailScreen.tsx`
- **Modified:**
  - `BookMyTable_App/src/api/queryKeys.ts` (added `availability`, `myBookings`, `bookingDetail`, `bookingQr`)
  - `BookMyTable_App/src/api/users.api.ts` (added `updateProfile` `PATCH /users/me`)
  - `BookMyTable_App/src/features/bookings/BookingsScreen.tsx` (replaced placeholder with live booking history)
  - `BookMyTable_App/src/features/restaurant/screens/RestaurantDetailScreen.tsx` (wired "Book a table" to `BookTable`)
  - `BookMyTable_App/src/navigation/types.ts` (added `BookTable`, `BookingDetail`)
  - `BookMyTable_App/src/navigation/MainTabs.tsx` (registered `BookTable` and `BookingDetail` in tab stacks)

---

## 4. Security & Integrity Verification
- Client never sends or trusts `userId` or payable `amount`; backend derives `req.user.id` from JWT and calculates `grandTotal` authoritatively.
- Phone verification (`isPhoneVerified === true`) is enforced both in UI and by backend (`PHONE_VERIFICATION_REQUIRED`, HTTP `403`).
- Payment confirmation strictly requires server-side HMAC-SHA256 signature verification (`POST /api/payments/verify`).
- Double-booking prevention relies strictly on backend atomic `TableLock` + `Booking` conflict checks.

---

## 5. Verification Results
- **Mobile TypeScript:** `npm run typecheck` (`tsc --noEmit`) → **PASS (exit 0, 0 errors)**.
- **Backend REST Regression:** `tests/rest.integration.test.mjs` + `tests/rateLimit.middleware.test.mjs` → **10/11 PASS** (1 expected local-env failure: `RAZORPAY_WEBHOOK_SECRET` not configured in local `.env`).
- **Real Payment Execution:** NOT initiated (per requirement: never initiate real payment without explicit user approval). Test/sandbox Razorpay checkout & live OTP delivery should be tested on physical device `10MF68FG300002G` once the updated JS bundle is loaded and sandbox credentials are confirmed.

---

## 6. Remaining Limitations
- End-to-end Razorpay payment test on physical device requires sandbox credentials (`RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET`) configured on the backend.
- Live SMS OTP delivery requires the backend's SMS provider configuration.
- Note: `__tests__/account.test.tsx` should be updated if it still asserts the old "coming soon" text on `BookingsScreen`.
