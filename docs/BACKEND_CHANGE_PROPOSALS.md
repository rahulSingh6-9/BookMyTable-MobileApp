# BACKEND_CHANGE_PROPOSALS

**Status of every proposal in this document: 🧭 PROPOSED — AWAITING APPROVAL.**
Nothing here has been implemented. `Book-My-Table` was read-only during the audit; no backend file, config, dependency or database was changed. No proposal removes or renames an existing endpoint, request field, or response field. Each is additive and backward-compatible with the existing web app unless explicitly noted in its "Compatibility" section.

Legend: **P0** blocks real production use of the mobile app today · **P1** needed for product parity / correctness · **P2** UX enhancement · **P3** deferred.

| ID | Title | Priority | Backward compatible? | Blocks customer app v1? |
|---|---|---|---|---|
| BC-01A | SMS delivery for phone OTP | **P0** | Yes (same routes; console log replaced by provider call) | **Yes** — real customers cannot verify phone → cannot book/pay |
| BC-01 | Customer notification centre + FCM push | P1 | Yes (all new routes/models) | No — notifications screen is excluded from v1 until approved |
| BC-02 | Verification, error-status & booking correctness fixes | P1 | Yes for success paths; error paths return proper 4xx instead of 500/200-as-false | No — mobile maps current behaviour, fixes improve it |
| BC-03 | Search filters, sorting & suggestions | P2 | Yes (`GET /discovery/search` gains optional params; defaults unchanged) | No — mobile only exposes supported filters |
| BC-04 | `GET /reviews/my` | P2 | Yes (new route) | No — My Reviews derived from `/bookings/my` in v1 |
| BC-05 | Token refresh/revocation, logout & app-aware email links | P3 (deferred) | Yes (new routes/claims) | No |
| BC-06 | Security hardening (rate limits, OTP attempts, socket auth, ownership checks) | P1 | Yes (tightens abuse paths; normal clients unaffected) | No, but recommended before public release |

**What is NOT proposed (deliberately):** saved addresses (no current data model requirement), loyalty redemption/wallet, food ordering/cart checkout, in-app chat, wallet payments. These are new products, not gaps in the existing customer journey. The web "Notifications", "Rewards" and "Activity" pages are static mock UI and are not treated as requirements to reverse-engineer.

---

## BC-01A — SMS delivery for phone OTP (P0)

### Problem (verified)
- `notificationService.sendPhoneOTP` (`src/modules/notification/notification.service.js` L198–201) only writes the OTP to the server console. No SMS provider SDK, config key, or HTTP call exists anywhere in the backend.
- `POST /api/booking/hold` and `POST /api/payments/create-order` reject unverified users with `403 PHONE_VERIFICATION_REQUIRED`. Verification happens only through `POST /api/users/me/phone/request|verify`.
- Therefore **every real customer is blocked at checkout**, and production logs currently expose OTPs in plaintext console output.

### Proposed change (additive, provider-agnostic)
1. Introduce a small `SmsProvider` adapter behind `notificationService.sendPhoneOTP({ phone, otp, purpose })`:
   - `SMS_PROVIDER` (e.g. `msg91`, `twilio`, `kaleyra`, `aws-sns` — final vendor chosen by backend owner),
   - provider credentials/template IDs via env (never in code or repo),
   - outbound call with 5 s timeout, one retry on 5xx/timeout, structured log line containing `provider`, `messageId`/`requestId`, masked phone, purpose — **never the OTP**.
2. On dispatch failure: throw/mark so `POST /users/me/phone/request` and `/resend` answer `502 { success:false, code:"OTP_DISPATCH_FAILED", message:"We could not send the SMS right now. Please try again." }` instead of pretending success. (Currently the promise rejection is swallowed with `.catch(console.error)`.)
3. Keep OTP: 6 digits, 10-minute expiry, one active OTP per user (`pendingPhoneChange`).
4. India-specific compliance is the operator's responsibility: DLT registration, approved sender ID and template content containing the OTP and purpose (e.g., `"{#var1#} is your BookMyTable verification code. Valid for 10 minutes. Do not share it."`).
5. Optional staging/test hook decided by backend owner (e.g. a staging-only env flag logging OTP) so QA can test without SMS spend — must be **disabled in production** and never exposed to the mobile app.

### API contract
No route, request, or response shape changes. Failure path gains `502` + `code: "OTP_DISPATCH_FAILED"`.

### Compatibility & mobile impact
- Existing web flow keeps working unchanged.
- Mobile maps `OTP_DISPATCH_FAILED` to an inline error with a "Resend" action. Mobile never displays or receives the OTP from the API.
- `notification.service.js` should also stop logging OTPs to console in production.

### Risks
- SMS cost per OTP and per resend → pair with BC-06 resend cooldown/rate limits before launch.
- Vendor outages → clear error surface and retry UI.

---

## BC-01 — Customer notification centre + FCM push (P1)

### Problem
- There is no customer notification API. `Notification` is an outbound email log (`type`, `event`, `recipient`, `payload`, `status`) with no routes; `sendBookingConfirmation` sends email only.
- No device token storage, no FCM integration, no push sending code.
- Web Notifications pages are mocked arrays.
- Socket.IO delivers only live events to currently-connected clients (and the server does not authenticate the socket).

### Proposed change (new, additive)
1. **Model** `CustomerNotification` (new collection, or reuse `Notification` with a discriminator — backend owner's choice):
   ```
   { _id, userId (indexed), type: "booking_confirmed" | "booking_cancelled" | "booking_reminder" | "payment_failed" | "review_request" | "system",
     title, body, data: { bookingId?, restaurantId?, screen?, params? }, readAt: Date|null,
     createdAt, updatedAt }
   ```
2. **Write hooks** in existing booking/payment flows (fire-and-forget after state change succeeds):
   - payment reconciled → `booking_confirmed` ("Your table at {restaurant} is confirmed for {date} {time}").
   - booking cancelled (customer or staff) → `booking_cancelled`.
   - payment failed / refund pending → `payment_failed`.
   - review eligibility reached (visit completed/checked-in past slot) → `review_request` (optional; requires a scheduled job).
   - Never block the booking/payment transaction on notification writes.
3. **Routes** (all `protect`, scoped to `req.user.id`):
   | Method & path | Request | Response |
   |---|---|---|
   | `GET /api/notifications?page=1&limit=20` | — | `200 {success:true, data:{ items:[CustomerNotification], unreadCount, pagination:{total,page,limit,totalPages,hasMore} }}` |
   | `PATCH /api/notifications/:id/read` | — | `200 {success:true, data:{ _id, readAt }}` (404 if not owned) |
   | `POST /api/notifications/read-all` | — | `200 {success:true, data:{ updated: n }}` |
   | `POST /api/users/me/devices` | `{ token, platform:"android", deviceId?, appVersion? }` | `200 {success:true}` — upsert token for this user (unique on token; reassign if device changes user) |
   | `DELETE /api/users/me/devices` | `{ token }` | `200 {success:true}` |
4. **Push**: a `push.service` using Firebase Admin SDK (service account via env, not in repo) sends FCM notification + data message `{type, bookingId?}` on notification creation; invalid/unregistered tokens are pruned. Clients must **not** treat push as the source of truth — they refetch via REST on open.
5. **Mobile (future, after approval):** register FCM token after login + notification permission; handle `notificationOpenedApp`/`getInitialNotification` → deep link to `BookingDetail`/`MyBookings`; new Notifications screen + unread badge. **Not built until this proposal is approved and live.**

### Compatibility
No existing route or document changes. `Notification` email log remains for partner/admin emails.

### Risks
- Privacy: notification bodies on lock screen should not include sensitive personal data (keep to restaurant/date/time).
- FCM requires a `google-services.json` in the Android app (contains no server secrets but is a project identifier — keep it configured via build setup).

---

## BC-02 — Verification, error-status & booking correctness fixes (P1)

### Problems (verified, grouped)
1. **Broken email OTP**: `POST /api/verification/verify-email-otp` calls `verificationService.verifyEmailOTP` which does not exist (`verification.controller.js` L49); `emailVerification.service.js` stores OTP keyed by `{email, purpose}` while `verifyPhoneOTP` looks up `{phone, purpose}`. `sendEmailVerificationOTP` also dispatches via `sendPhoneOTP` (console log).
2. **Signup email never verified**: no email verification is sent at signup; `/api/verification/*` routes are public and not bound to a user.
3. **Expected client errors return HTTP 500** (plain `Error`): duplicate signup email "User already exists", duplicate phone e164, invalid/expired reset token, invalid/expired Google token, blocked Google account, invalid email-change/phone-change states thrown from some paths.
4. **`PATCH /api/users/me` phone overwrite**: accepts `phone` and writes `phone.number`/`phone.e164` without OTP or updating verification flags.
5. **`release-hold` returns HTTP 200 with `success:false`** for not-found / wrong-status outcomes.
6. **Cancel booking lacks status guard and skips policy in the past**: only `cancelled` short-circuits; expired/payment_pending/completed/no_show can be marked `cancelled`; policy check is skipped when `diffMinutes <= 0`.
7. **`create-order` with `bookingId`** reads any booking's `grandTotal` without an ownership check.
8. **`POST /api/reviews/restaurant/:restaurantId/recalculate`** is gated only by `protect` (any customer); `POST /api/discovery/:id/limits/reservations/increment` is unauthenticated.
9. **`GET /api/discovery/search`** does not validate/clamp `page`/`limit`; raw input is inserted into RegExp for city/area/cuisine.

### Proposed changes (specific, minimal)
| # | Change | Compatibility note |
|---|---|---|
| 1 | Fix email verification service: export `verifyEmailOTP(email, otp, purpose)` looking up by `{email, purpose}` (mirroring phone OTP flow with attempts limit), dispatch via a real email sender (Nodemailer) with a 6-digit code template. Keep public route names. | New working behaviour for previously broken routes; no existing working client depends on them |
| 2 | Signup: optionally send an email verification OTP (non-blocking; does not gate login/booking). Add `POST /api/users/me/email/verify-signup` (or reuse `/me/email` purpose) if product wants a verified-email badge. | Additive; signup response unchanged |
| 3 | Structured errors: duplicate signup email/phone → `409 {success:false, code:"EMAIL_ALREADY_EXISTS" / "PHONE_ALREADY_EXISTS", message}`; invalid/expired reset token → `400 {success:false, code:"INVALID_RESET_TOKEN"}`; invalid Google token → `401 {success:false, code:"INVALID_GOOGLE_TOKEN"}`; blocked → `403 {success:false, code:"ACCOUNT_BLOCKED"}` | Error-only change; mobile already handles both old and new via status/code/message mapping |
| 4 | `PATCH /users/me`: ignore/reject `phone` with `400 {code:"USE_PHONE_VERIFICATION_FLOW"}` unless flag `ALLOW_LEGACY_PHONE_PATCH` is on (backend owner decides; web does not need it for normal profile editing) | Could affect any undocumented admin/script usage — owner to confirm before enabling strict mode |
| 5 | `POST /booking/release-hold`: return `404` for not found/not owned and `400` for non-releasable status, keeping `{success:false, message}`; or at minimum always keep `success:false` semantics. Mobile already checks `success` so either form works | Mobile tolerant of both |
| 6 | `PATCH /bookings/:id/cancel`: only allow cancellation from `confirmed` (and optionally `payment_pending` treated as release); answer `409 {success:false, code:"BOOKING_NOT_CANCELLABLE", message}` otherwise. Decide policy for past-time bookings explicitly (recommended: same `cancellationAllowedBeforeMinutes` rule, reject after slot time with clear message) | Web behaviour for already-cancelled stays idempotent (`200 already cancelled`) |
| 7 | `POST /payments/create-order`: verify `booking.userId === req.user.id` when `bookingId` supplied, and that the booking is `payment_pending` with an unexpired hold | Additive check; mobile hold flow unaffected |
| 8 | Restrict `reviews/.../recalculate` to staff/admin permission; remove/authenticate `discovery/.../limits/reservations/increment` | Not used by customer mobile app |
| 9 | Validate/clamp search params: `page ≥ 1`, `1 ≤ limit ≤ 50`; escape regex metacharacters in `city/area/cuisine` | Invalid input now returns normalized results or `400` instead of 500 |

### Risks
- Items 3, 4, 5, 6 change status codes/messages on error paths; the existing web app displays `message` and checks `success`, so it remains compatible, but QA should regression-test `Signup`, `ForgotPassword`, `ResetPassword`, `CustomerBookings` cancel, `RestaurantCheckout` dismiss.

---

## BC-03 — Search filters, sorting & suggestions (P2)

### Problem
`GET /api/discovery/search` accepts only `q, city, area, cuisine, lat, lng, page, limit` and sorts by `$text` score, `$near` distance (when `lat/lng` without `q`), or `averageRating desc`. Web price filters are explicitly mocked, min-rating filtering is client-side on the fetched page, and there are no search suggestions endpoints (only `cities`/`areas`).

### Proposed change (all optional query params; defaults preserve today's behaviour)
| Param | Values | Semantics |
|---|---|---|
| `sort` | `relevance` (default when `q`), `rating` (default otherwise), `distance` (needs `lat/lng`), `newest` | Explicit ordering; `distance` builds `$geoNear` and returns `distanceMeters` like `/nearby` |
| `minRating` | number 0–5 | `averageRating >= minRating` |
| `price` / `minCostForTwo` / `maxCostForTwo` | numeric (INR) | Range filter on `costForTwo`; decide whether docs with `costForTwo` null are excluded (recommended: excluded when filter active) |
| `openNow` | `true` | Needs branch schedule on the read model: either add `openingHours` + `timezone` to `DiscoveryRestaurant` sync projection, or `$lookup` to branch; compares restaurant-local `now` against today's `openingHours[day]` (`!isClosed && open ≤ minutes ≤ close`) |
| `cuisines` | comma-separated list | Matches any (`$in`) vs `cuisine` regex; keep `cuisine` for compatibility |
| `radius` | metres (with `lat/lng` + `sort=distance`) | Optional `$maxDistance` |

New optional endpoint:
```
GET /api/discovery/suggestions?q=aar&limit=8&city=&lat=&lng=
→ 200 { success:true, data:{ restaurants:[{_id, name, slug, area, city, coverImage, averageRating}], cuisines:[string], areas:[string] } }
```
Prefix/typo-tolerant matching strategy is backend owner's choice (regex prefix is acceptable for v1).

### Compatibility
Defaults keep identical ordering/filters for existing callers. Invalid new values → `400` validation error. Web can adopt the params later independently.

### Mobile impact
When approved + deployed: enable Sort (Relevance/Rating/Distance/Newest), Min rating, Price range, Open now in `E-02`, and wire `E-05` suggestions. Until then mobile ships without those controls.

---

## BC-04 — `GET /api/reviews/my` (P2)

### Problem
No endpoint lists reviews written by the signed-in user. The mobile "My reviews" screen can only derive entries from `GET /api/bookings/my` where `hasReviewed`/`review` is present.

### Proposed change (new route, `protect`)
```
GET /api/reviews/my?page=1&limit=10&sort=newest|highest|lowest
→ 200 { success:true, data:{ reviews:[{
     _id, overallRating, ratings:{food,ambience,service}, review, createdAt, updatedAt,
     booking:{ _id, date, time, guests },
     restaurant:{ id: <branch id>, discoveryId, name, slug, coverImage, area, city }
   }], pagination:{ total, page, limit, totalPages, hasMore } } }
```
Source: `Review.find({ user: userId, status: "published" })` sorted/paginated, populated with booking and restaurant summary.

### Compatibility
New route only; existing review endpoints untouched.

### Mobile impact
`P-06` switches its data source from derived bookings to this endpoint; edit/delete already use `PUT/DELETE /reviews/:reviewId`.

---

## BC-05 — Token refresh/revocation, logout & app-aware email links (P3, deferred)

### Problem
- JWT lifetime fixed at 7 days; no refresh token, no rotation, no server-side revocation on logout/password change/password reset/deactivation/block. `protect` verifies only the JWT signature, so a blocked/deactivated user's existing token remains valid until expiry.
- Password-reset and email-change emails link to `${WEB_URL}/...` pages, not to the app.

### Proposed change (design only; to be scheduled later)
1. Add `tokenVersion` to `User`; include `ver` in JWT; `protect` optionally checks `ver` when DB lookup is acceptable (or cache in Redis). Increment on password reset/change, deactivation, block, and logout-all.
2. Refresh tokens: `POST /api/auth/refresh` (rotating refresh token, hashed at rest) and short-lived access tokens (e.g., 15–30 min); or sliding sessions. Mobile stores refresh token in Keychain.
3. `POST /api/auth/logout` revokes the refresh token / increments version.
4. Email links: support `RESET_PASSWORD_APP_URL` / `EMAIL_VERIFY_APP_URL` templates pointing to `bookmytable://reset-password?token=...` with https fallback for web users; send both the tappable deep link and the manual code so feature-phone/desktop email clients still work.

### Compatibility
- Existing 7-day tokens stay valid during migration; new claims are additive.
- Web can continue using its own https links (choose template by request origin/flag).

---

## BC-06 — Security hardening (P1, recommended before public release)

| # | Finding | Proposed change |
|---|---|---|
| 1 | No rate limits on `/auth/login/web`, `/auth/signup`, `/auth/forgot-password`, `/auth/reset-password`, `/users/me/phone/request|verify|resend`, `/payments/*`, `/booking/hold` | Apply `rateLimiter` (Redis-backed when configured): login/signup ~10 req/min/IP, forgot-password ~5/min/IP, phone request/resend ~3/10 min per user + per phone + per IP, phone verify ~10/10 min per user then lock, hold ~10/min/user |
| 2 | Phone OTP: plaintext in `pendingPhoneChange.otpId`, no attempt counter, no resend cooldown | Store bcrypt/SHA-256 hash (compare like `otp.service.js`), add `attempts` (max 5 → invalidate, force new request), enforce resend cooldown (e.g., 60 s) server-side, return `429` with `retryAfterSeconds` |
| 3 | OTP logged in plaintext (`sendPhoneOTP`) | Remove OTP from logs (part of BC-01A) |
| 4 | Socket.IO unauthenticated; `join_user(anyUserId)` lets anyone subscribe to another user's booking events; `join_restaurant` open | Optional socket auth middleware verifying JWT from `socket.handshake.auth.token`; for `join_user` require the token's user id to match; keep restaurant rooms public or tolerate public data (they only carry table ids/status). Mobile already sends token at connect and treats events only as refetch hints |
| 5 | `POST /payments/create-order` ownership (also BC-02 #7), `PATCH /users/me` phone (BC-02 #4), public increment endpoint, recalculate route | Same fixes as BC-02 #4/#7/#8 |
| 6 | CORS reflects any origin with credentials | Not a mobile concern; backend owner may restrict to known web/admin origins + no-origin native clients |

### Compatibility
Normal app usage is unaffected by limits; responses for limit hits should use `429 {success:false, code:"RATE_LIMITED", message, retryAfterSeconds?}` — mobile will surface a friendly "Too many attempts. Try again in {n}s." message.

---

## Approval checklist for the backend owner

- [ ] **BC-01A**: choose SMS vendor + DLT/template config; confirm staging handling; deploy before any real booking test.
- [ ] **BC-01**: approve model/routes/FCM; confirm whether review-request reminders need a scheduled job.
- [ ] **BC-02**: approve error-code changes (#3) and strict `PATCH /users/me` phone rejection (#4); confirm cancellation policy for past bookings (#6).
- [ ] **BC-03**: approve additivity of new search params; decide `openNow` source (sync field vs lookup).
- [ ] **BC-04**: approve route.
- [ ] **BC-05**: schedule separately (no mobile dependency for v1).
- [ ] **BC-06**: approve rate-limit thresholds and socket auth rollout (coordinate with mobile socket connect payload).

Once approved, each item should be delivered as its own backend change with tests; the mobile app will adopt them independently behind normal releases (no version negotiation required because all changes are additive).
