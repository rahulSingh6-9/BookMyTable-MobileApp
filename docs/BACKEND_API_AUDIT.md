# BACKEND_API_AUDIT

Read-only audit of the customer-relevant surface of `Book-My-Table/Bookmytable-Backend` (Express 5 ESM + Mongoose). Nothing in the backend was modified.

Primary sources inspected: `src/app.js`, `src/routes/api.router.js`, `src/middleware/{auth,error,validate}.middleware.js`, `src/config/{socket,env}.js`*, `src/models/{user,booking,discovery,review,restaurant}.model.js`*, and the `auth`, `verification`, `user`, `discovery`, `availability`, `booking`, `payments`, `review`, `settings`, `notification` modules. (* = only the parts cited below; the backend `.env` file itself was never read.)

Status legend: ✅ Verified · ⚠️ Quirk/defect · ❌ Missing · 🧭 Proposed · ❓ Unverified.

---

## 1. Global conventions

| Aspect | Detail | Status |
|---|---|---|
| Base path | Every API route is mounted under `/api` (`app.use("/api", ensureDbConnected, apiRouter)`). Health: `GET /health` and `GET /api/health` → `{status, database, architecture, timestamp}` | ✅ |
| Base URL (runtime) | Production base URL is not present in source (web defaults to `http://localhost:5000/api`). Must be supplied as a mobile build config | ❓ |
| Body format | JSON, `express.json({limit:"50mb"})`, raw body captured for webhook HMAC verification | ✅ |
| Auth header | `Authorization: Bearer <JWT>`. JWT is HS256 signed with `JWT_SECRET`, payload `{_id, roles[], permissions[], scope, iat, exp}`; expiry **7 days**; no refresh token and no server-side revocation/denylist | ✅ |
| `protect` middleware | Verifies JWT only; attaches `req.user.id = decoded._id`. It does **not** re-check the user document, `isBlocked`, or `accountStatus` | ⚠️ Q-08 |
| Success envelope | `{ success: true, message?, data: ... }`; search adds top-level `pagination`; some legacy endpoints return fields at top level (`POST /booking/release-hold`, `PATCH /booking/:id/cancel`) | ✅ |
| Error envelope | `{ success: false, message, code?, errors?: [{field, message}] }`. Joi failures: `400 {success:false, message:"Validation error", errors:[...]}` | ✅ |
| Domain error codes | `AUTHENTICATION_REQUIRED` (401), `PHONE_VERIFICATION_REQUIRED` (403), `TABLE_UNAVAILABLE` (409), `PLAN_LIMIT_EXCEEDED` (403), `BOOKING_ACCESS_DENIED` (403), `BOOKING_NOT_FOUND` (404), `INELIGIBLE_STATUS` (400), `PAYMENT_VERIFICATION_FAILED` (400), `DATABASE_UNAVAILABLE` (503), review codes (§9), availability/QR codes | ✅ |
| ⚠️ Inconsistent errors | Many services throw plain `Error(message)` with no `status`. The global `errorHandler` answers **500** for those (e.g. duplicate signup email, invalid reset token, Google token failure) while controllers that catch locally answer **400**. The mobile client must not infer failure only from HTTP status text | ⚠️ Q-01 |
| DB guard | `ensureDbConnected` runs before every `/api` route; on failure returns `503 {success:false, code:"DATABASE_UNAVAILABLE"}` | ✅ |
| CORS | Permissive (reflects any origin). Native Android does not need CORS | ✅ |
| Rate limiting | `rateLimiter` exists only in `staff.routes.js`. **No rate limit on login, signup, forgot/reset password, or phone OTP request/verify/resend** | ⚠️ Q-06 |
| Content type | JSON for all mobile endpoints except `PATCH /users/me/avatar` (`multipart/form-data`, field `avatar`) | ✅ |
| Timestamps / timezone | Dates are booking strings `date: "YYYY-MM-DD"` + `time: "HH:mm"`; restaurant `timezone` (default `"Asia/Kolkata"`) is used for QR check-in windows; ISO strings for `holdExpiresAt`, `expiresAt`, `checkInOpensAt/ClosesAt` | ✅ |

---

## 2. Endpoint catalog (customer-relevant only)

### 2.1 Auth — `/api/auth`

| Method & path | Auth | Request | Success | Errors / notes |
|---|---|---|---|---|
| `POST /login/web` | Public | `{email, password}` | `200 {success:true, message:"Login successful", data:{token, user:{id,name,email,roles}, scope:"web"}}` | Joi: email format + lowercase, password 6–50. `404 "User not found"`, `403 "User is blocked"`, `401 "Invalid credentials"`, `400` validation. Does **not** return phone/phoneVerified/avatar | ✅ |
| `POST /signup` | Public | `{name(2–50), email, password(6–50), phone(E.164, required)}` | `201 {success:true, message:"User registered successfully", data:{token, user:{id,name,email,roles:["customer"]}, scope:"web"}}` | ⚠️ Duplicate email throws plain `Error("User already exists")` → **500**. Joi `stripUnknown:true`. No welcome/verification email is sent. `phone` is stored unverified (`phone.isVerified=false`); UNIQUE sparse index on `phone.e164` means a duplicate phone produces a Mongo duplicate-key → **500** |
| `POST /google` | Public | `{idToken}` | `200 {success:true, message, data:{token, user:{id,name,email,roles,avatar}, scope:"web", isNewUser}}` | No Joi; failures (expired/invalid token, blocked) are plain `Error` → **500**. Creates customer with `email` pre-verified |
| `POST /forgot-password` | Public | `{email}` | `202 {success:true, message:"If an account with that email exists, a reset link has been sent", data:{message}}` (same for unknown email) | No Joi. Sends email with link `${WEB_URL}/reset-password?token=<raw 64-hex>`; token stored SHA-256 hashed, expires 15 min. ⚠️ Reset link points to the **web** app |
| `POST /reset-password` | Public | `{token, newPassword}` | `200 {success:true, message:"Password has been reset successfully", data:{message:"Password reset successful"}}` | No Joi / no min-length check in route (model `minlength:6` is not run on password assignment? pre-save hashing replaces value so length check is unreliable — mobile must enforce ≥6). Invalid/expired token → plain `Error` → **500** |
| `GET /verify-reset-token?token=` | Public | query `token` | `200 {success:true, message:"Token is valid", data:{success:true,message:"Token is valid"}}` | Missing token `400`. Invalid/expired → plain `Error` → **500** |

`POST /login/admin` exists but is out of scope.

### 2.2 Public verification routes — `/api/verification` (⚠️ do not use in mobile)

These endpoints are **not authenticated, not bound to a user, and email ones are broken**. They only write rows to `VerificationToken`.

| Method & path | Request | Reality |
|---|---|---|
| `POST /send-phone-otp` | `{phone, purpose?}` | Stores bcrypt-hashed OTP keyed by `{phone, purpose}` (10 min, max 5 attempts). Dispatches via `notificationService.sendPhoneOTP` → **only `console.log`** (no SMS) ⚠️ |
| `POST /verify-phone-otp` | `{phone, otp, purpose?}` | Validates OTP row only; does **not** set `user.phoneVerified` |
| `POST /send-email-otp` | `{email, purpose?}` | Stores token keyed by `{email, purpose}` but calls `sendPhoneOTP` (console log). 15 min |
| `POST /verify-email-otp` | `{email, otp, purpose?}` | ❌ **Broken**: controller calls `verificationService.verifyEmailOTP`, which does not exist in `verification.service.js` → `TypeError` → 500. Even if it existed, storage is by `email` while `verifyOTP` looks up by `phone` |

### 2.3 Users / profile / favorites — `/api/users` (all `protect`)

| Method & path | Request | Success | Notes |
|---|---|---|---|
| `GET /me` | — | `200 {success:true, data: User & {loyalty:{tier,rewardPoints,totalBookings,nextTierPoints}}}` | Password excluded. `formatUserProfile` computes `points = loyalty.rewardPoints + totalBookings*500`; tiers: `<1000 Bronze`, `≥1000 Silver`, `≥2500 Gold`, `≥5000 Platinum`; `nextTierPoints` = 1000/2500/5000/0. `totalBookings` counts **all** bookings of the user (any status) via `{userId:String(id)}` or `{user:ObjectId}` |
| `PATCH /me` | `{fullName?, avatar?, phone?}` | `200 {success:true, message:"Profile updated successfully", data: UserProfile}` | ⚠️ `phone` is written directly to `phone.number`/`phone.e164` **without OTP and without updating verification flags** → mobile must never send `phone` here; use `/me/phone/*`. `fullName` updates both `name` and `profile.fullName`; empty body → `400 "No valid fields to update provided"` |
| `PATCH /me/avatar` | `multipart/form-data`, field `avatar` (image) | `200 {success:true, message:"Avatar uploaded and updated successfully", data:"<cloudinary secure URL>", user: UserProfile}` | No file → `400`. Cloudinary/multer errors → 500 |
| `PUT /change-password` | `{currentPassword, newPassword}` | `200 {success:true, message:"Password changed successfully"}` | `newPassword.length < 6` → 400; missing fields → 400; wrong current → `400 "Incorrect current password"` (service sets `status=400`). Other sessions/tokens remain valid (no revocation) |
| `POST /me/phone/request` | `{phone}` (string or `{number,e164,countryCode}`) | `200 {success:true, message:"A verification OTP has been dispatched to your phone number", expiresAt}` | String normalization only: starts with `+` → `e164 = phone`; otherwise `e164 = "+91"+phone`, `countryCode="+91"`. No E.164 validation, no uniqueness check, no resend cooldown. OTP: 6 digits, plaintext stored in `pendingPhoneChange.otpId`, **10 min**. Dispatch is currently a **console log only** ⚠️ Q-02. Pending OTP has **no attempt limit** ⚠️ Q-05 |
| `POST /me/phone/verify` | `{otp}` | `200 {success:true, message:"Phone number verified and updated successfully", data: UserProfile}` | Errors (plain 400): `"No pending phone verification request found"`, `"Verification OTP code has expired..."`, `"Incorrect OTP code. Please try again."`. On success sets `phone = {number, e164, countryCode, isVerified:true}`, `verification.phoneVerified=true`, `phoneVerified=true`, clears pending. ⚠️ No max-attempts lockout; duplicate `phone.e164` from another user → 500 |
| `POST /me/phone/resend` | — | `200 {success:true, message:"A new OTP code has been resent to your phone number", expiresAt}` | Requires a pending request (`400 "No pending phone change request active"`). Regenerates 6-digit OTP and extends expiry by 10 min; no cooldown |
| `POST /me/email/request` | `{email}` | `200 {success:true, message:"A verification code has been dispatched to your new email address", expiresAt}` | Token = 8 uppercase hex chars (`crypto.randomUUID().slice(0,8)`), **2 hours**. Email sent via Nodemailer link `${WEB_URL}/verify-email?token=<token>` (⚠️ link contains no email/user identifier). `email` stored lowercase in `pendingEmailChange` |
| `POST /me/email/verify` | `{token}` | `200 {success:true, message:"Email verified and updated successfully", data: UserProfile}` | Case-insensitive token compare. Errors plain 400. On success `user.email = draft.email`, `emailVerified=true`, `verification.emailVerified=true` |
| `POST /me/deactivate` | `{password}` | `200 {success:true, message:"Your BookMyTable account has been deactivated successfully..."}` | Soft-delete: `accountStatus="deleted"`, `isBlocked=true`, `deletedAt=now`. Wrong password → 400. ⚠️ Existing JWT still passes `protect` until expiry (see Q-08) |
| `GET /favorites` | — | `200 {success:true, data:[FavoriteCard]}` newest first | Card fields: `_id, id, restaurantId` (canonical **branch** id), `discoveryId, name, branchName, slug, coverImage, cuisines[], averageRating, totalReviews, costForTwo, city, area, address, location`. Entries whose branch/discovery docs no longer exist are skipped |
| `POST /favorites/:restaurantId` | path id (branch ObjectId, discovery ObjectId, or slug) | `200 {success:true, restaurantId:<canonical branch id>}` | `400 "Restaurant is already in your favorites"`, `404 "Restaurant not found"`. Resolves aliases and stores canonical branch id |
| `DELETE /favorites/:restaurantId` | path id (branch/discovery id or slug) | `200 {success:true}` | `404 "Favorite restaurant not found"` |

### 2.4 Discovery — `/api/discovery` (public)

Discovery documents (`DiscoveryRestaurant`, CQRS read model synced from branches) carry: `_id, restaurantId` (branch id), `brandId, name, slug, description, city, area, addressLine1, location{type:"Point", coordinates:[lng,lat]}, cuisines[], tags[], averageRating, totalReviews, ratingBreakdown{food,ambience,service}, logo, coverImage, phone, costForTwo, hasMenu, popularCategories[], featuredItems[], hasTables, reservationEnabled, status, isActive, isDeleted, isFeatured, discoveryRanking, isHiddenFromDiscovery, createdAt, updatedAt`.

| Method & path | Query / params | Success | Notes |
|---|---|---|---|
| `GET /homepage-sections` | `city?, area?, lat?, lng?` | `200 {success:true, data:[{id, title, description, items:[DiscoveryDoc]}]}` | Fixed sections, empty ones filtered, max 10 each: `trending` "Trending Near You" (if valid `lat/lng` → geo `$near` within 15 km; else sort `totalReviews desc, averageRating desc`), `top-rated` "Top Rated", `new` "New Openings", `italian` "Italian Delights", `asian` "Asian Flavors". Only approved/active/not-deleted. ⚠️ `lat/lng` and `$near` apply **only** to trending; other sections are filtered by `city/area` only |
| `GET /search` | `q?, city?, area?, cuisine?, lat?, lng?, page=1, limit=20` | `200 {success:true, data:[DiscoveryDoc], pagination:{total, page, pages}}` | Base filter: approved/active/not deleted. `city`/`area` exact case-insensitive regex; `cuisine` regex; `q` → Mongo `$text` search on `{name,cuisines,area,tags}` (text index exists). Sorting: `q` present → `{$meta:"textScore"}`; else `lat & lng` without `q` → `$near` (auto nearest, no max distance, no explicit sort); else `averageRating desc`. ⚠️ `sort`, `minRating`, price range, `openNow` are **not supported**; `page`/`limit` are not validated/clamped (bad values can produce NaN skip/limit → 500) |
| `GET /nearby` | `lat, lng` required; `radius` 500–50000 m (default 10000); `limit` 1–50 (default 20); `cuisine?`; `minRating?`; `sort=nearest\|rating` | `200 {success:true, data:[DiscoveryDoc & {distanceMeters, distance}]}` | `$geoNear` aggregate on approved/active/not deleted, excluding `[0,0]` coordinates. `sort=rating` → `averageRating desc, distanceMeters asc`; otherwise nearest. Missing/invalid lat/lng → `400 {success:false, message}`; other errors → 500 |
| `GET /cities` | — | `200 {success:true, data:[string]}` | Distinct cities from approved discovery docs + branch address/location cities, alphabetically sorted |
| `GET /areas` | `city` (required) | `200 {success:true, data:[string]}` | `400 {success:false, message:"City is required"}`; failure → 500 |
| `GET /:id` | `:id` = discovery `_id`, branch `restaurantId`, or `slug` | `200 {success:true, data: DiscoveryDoc & {settings, tables[]}}` | Lookup: ObjectId → `{$or:[{_id},{restaurantId}]}` or `{slug}` with `isActive:true, isDeleted:false`. `settings` = `RestaurantSettings` doc for branch (or `null`) with `settings.openingHours = branch.openingHours` and `settings.bookingSettings = branch.bookingSettings` attached. `tables` = active non-maintenance tables of the branch (raw Table docs incl. `price`, `resolvedPrice`, `capacity`, `type`, `floorLabel`, `sectionLabel`, `tableCode`, `status`). Not found → `404 {success:false, message:"Restaurant not found"}` |
| `GET /:id/menu` | `:id` same resolution | `200 {success:true, data:{categories:[MenuCategory], items:[MenuItem & {category:{name,order}}]}}` | Active categories sorted `order asc`; active items with populated `category` (`name, order`). `404` if restaurant unknown |
| `GET /:id/limits/reservations` | — | `200 {success:true, data}` | Partner plan usage; not a customer feature |
| `POST /:id/limits/reservations/increment` | — | `200 {success:true}` | ⚠️ Unauthenticated mutation of partner usage; mobile must not call |

Legacy public restaurant endpoints also exist (`GET /api/restaurants/`, `GET /api/restaurants/nearby`) — not needed; discovery is the canonical read model.

### 2.5 Settings — `/api/settings`

| Method & path | Auth | Success | Notes |
|---|---|---|---|
| `GET /:restaurantId` | Public | `200 {success:true, data:{openingHours, settings}}` | `:restaurantId` = **branch** `_id` (not discovery id). `openingHours` per weekday (`sun..sat` `{isClosed, open, close}` in minutes); `settings` = `RestaurantSettings` (slot interval/duration, buffer, `cancellationAllowedBeforeMinutes`, policies) or `null`. Unknown → `400 {message:"Restaurant not found"}` (no `success` key) |

### 2.6 Availability — `/api/availability`

| Method & path | Auth | Request | Success | Notes |
|---|---|---|---|---|
| `GET /:branchSlug` | Public | path `branchSlug` (= branch `slug`, same as discovery `slug`); query `date` (YYYY-MM-DD) **and** `guests` (alias `partySize`), optional `tableType` | `200 {success:true, data:{tables:[...], slots:[...]}}` | Missing date/guests → `400 {success:false, message:"Date and guests are required"}`; unexpected error → 500. Unknown/inactive branch → `200` with `{tables:[], slots:[]}` |

Availability logic (`availability.service.generateAvailability`):
1. Branch must match `{slug, isActive:true, isDeleted:false}`; loads `RestaurantSettings` for the branch.
2. Candidate tables: `branch`, `isActive:true`, `status ∉ {inactive, maintenance}`, `capacity ≥ guests`; optional `type` equals `tableType` (case-insensitive).
3. Base slots from `branch.openingHours[dayName]` (`sun..sat`, day from `new Date(date).getDay()` ⚠️ server-local timezone): `open..close` default `600..1320` minutes, step `timeSlotInterval` (default 30), until `close - slotDuration` (default 60). Closed/absent day → no slots.
4. Occupancy window per booking = `slotDuration + tableBufferMinutes` (default 60 + 15 = 75 min).
5. Active bookings = `confirmed` OR (`payment_pending`/`pending` with `holdExpiresAt > now`) for the same `restaurantId` (branch) and `date`, matching `tableId` or `tables.tableId`; overlapping intervals block a slot.
6. Table object: `{id, name (tableCode), capacity, type, status: "reserved" | table.status, price (resolvedPrice || 0), priceSource, floorLabel, sectionLabel, availableSlots:[ "HH:mm", ...]}`. `slots` = sorted union of all tables' available slots (only slots free on at least one table).
7. A table is bookable for slot `T` iff `table.availableSlots.includes(T)` and `table.capacity ≥ guests`. The client must send the exact `tableId` and `time` back to `POST /booking/hold`.

### 2.7 Booking — `/api/booking/*` and alias `/api/bookings/*` (identical router mounted twice)

| Method & path | Auth | Request | Success | Notes |
|---|---|---|---|---|
| `POST /hold` | `protect` + phone verified | `{restaurantId (branch id \| discovery id \| slug), tables:[{tableId, tableName?, tableType?, tablePrice?, sectionLabel?, floorLabel?}], date, time (alias slot), guests, cartItems?:[{price, quantity, ...}], specialRequests?, paymentMethod?}` | `201 {success:true, message:"Table hold created successfully. Please complete payment.", data:{bookingId, orderId, amount (paise), amountDisplay (INR), currency:"INR", keyId, holdExpiresAt}}` | See detailed semantics below. Errors: `401 AUTHENTICATION_REQUIRED`, `403 PHONE_VERIFICATION_REQUIRED`, `400` missing details / table not in branch / capacity < guests, `404` branch not found, `403 PLAN_LIMIT_EXCEEDED`, `409 TABLE_UNAVAILABLE`, `500` payment-order init failed (hold rolled back to `expired`) |
| `POST /release-hold` | `protect` | `{bookingId}` | `200 {success:true, message:"Hold released successfully"}` | ⚠️ Non-throwing outcomes also return **HTTP 200**: `{success:false, message:"Booking not found"}` (not owned/missing) or `{success:false, message:"Cannot release booking with status <status>"}`. Only `payment_pending` bookings are released → status `expired`, locks expired, payment `failed`. Client must inspect `success` |
| `GET /my` | `protect` | — | `200 {success:true, data:[Booking]}` newest first | `restaurantId` populated from `RestaurantBranch` with `branchName, slug, images, address, cuisines, contactPhone, openingHours` (⚠️ field is **`branchName`**, no `name`/`averageRating`); `review` populated `{_id? ,overallRating, ratings, review, status, createdAt}`. No pagination, no status filter. Booking also includes `tables[]`, `tableName`, `date`, `time`, `guests`, `status`, `paymentStatus`, `paymentMethod`, `tablePrice`, `foodTotal`, `tax`, `grandTotal`, `currency`, `holdExpiresAt`, `cancelledAt`, `cancellationReason`, `specialRequests`, `hasReviewed`, `razorpayOrderId`, `razorpayPaymentId`, timestamps |
| `GET /:id` | `protect` (owner, or roles `admin`/`super_admin`/`SUPER_ADMIN`/`staff`) | path booking id | `200 {success:true, data: Booking}` | `restaurantId` populated (`branchName, slug, images, address, cuisines, contactPhone`); `userId` populated (`name, email, phone`). `404 {success:false, code:"BOOKING_NOT_FOUND"}`; `403 BOOKING_ACCESS_DENIED` |
| `PATCH /:id/cancel` | `protect` (owner) | `{reason?}` | `200 {success:true, message:"Booking cancelled successfully", booking}` | Already cancelled → `200 {success:true, message:"Booking is already cancelled", booking}`. Policy: restaurant `cancellationAllowedBeforeMinutes` (default **60**). If `0 < minutesUntilBooking < allowedBeforeMinutes` → `400 {success:false, message:"Cancellation is only permitted up to N minutes before your reservation."}`. ⚠️ If the booking time is already in the past (`diffMinutes ≤ 0`), the policy check is skipped entirely; ⚠️ there is no status guard other than `cancelled`, so client must only offer cancel for `confirmed` bookings (server would also "cancel" e.g. `completed`/`expired`). `404`, `403`; errors carry only `message` (no `code`). Emits `table:availability_changed("available")` and `booking:cancelled` |
| `GET /:id/qr` | `protect` (owner) | path booking id | `200 {success:true, data:{bookingId, token, qrData (same as token), restaurantName, restaurantSlug, branchLocation, date, time, guests, tableNames, status, checkInState, checkInOpensAt, checkInClosesAt, scheduledTime, checkedInAt}}` | Ineligible statuses `pending, payment_pending, cancelled, expired, payment_failed, no_show` → `400 {success:false, code:"INELIGIBLE_STATUS", message}`. Not owner `403`, missing `404`. `checkInState`: `CHECKED_IN` (status `checked_in` or QR used) · `NOT_STARTED` before `scheduledTime-30min` · `EXPIRED` after `scheduledTime+60min` · `CANCELLED` · else `AVAILABLE`. Window uses restaurant `timezone` (default `Asia/Kolkata`). Generates & persists a random token if absent. `scheduledTime`, `checkInOpensAt`, `checkInClosesAt` are ISO strings. QR payload = `token` (display as QR; never send to third parties) |
| `POST /check-in/verify` | `protect` (staff) | `{token}` | Staff QR scan | Out of scope for customer app |
| `GET /restaurant/:restaurantId` | `protect` (staff/owner) | query filters | Staff listing | Out of scope |
| `PATCH /:id/status` | `protect` (staff/owner) | `{status}` | Staff status change | Out of scope |
| `POST /` | `protect` | legacy body | Legacy direct booking (`createReservation`) | ⚠️ Legacy path not used by the web checkout; **mobile must not use** — hold + payment is the authoritative flow |

#### 2.7.1 `POST /booking/hold` — authoritative semantics ✅

1. Requires an existing user; phone verification is checked with `isPhoneVerified === true || phone.isVerified === true || verification.phoneVerified === true`. Otherwise `403 PHONE_VERIFICATION_REQUIRED`.
2. Resolves `restaurantId` (branch id → discovery id → branch slug → discovery slug) to the branch; branch must be active & not deleted. Loads `RestaurantSettings` (`slotDuration` default 60, `tableBufferMinutes` default 15).
3. `checkReservationLimits(brandId, branchId)` — partner subscription usage; exceeding limit throws `PLAN_LIMIT_EXCEEDED` (403).
4. For each selected table: must exist in `Table` with `{_id: tableId, branch: restaurantId, isActive: true}`. **Client-supplied `tableName`/`tablePrice`/`sectionLabel`/`floorLabel` are ignored** — server uses `tableCode||name`, `type`, `resolvedPrice||price||0`, `sectionLabel||"Main Area"`, `floorLabel||"Main Floor"`. Total capacity must be `≥ guests`.
5. Pricing (INR, rounded to paise): `tablePriceTotal = Σ table.resolvedPrice||price||0`; `foodTotal = Σ (cartItems[i].price * cartItems[i].quantity)` (client-supplied food prices — server does not validate against menu items); `tax = round((foodTotal + tablePriceTotal) * 0.05 * 100)/100`; `grandTotal = round((foodTotal + tablePriceTotal + tax) * 100)/100`; Razorpay order amount = `max(100, round(grandTotal*100))` paise.
6. Hold expiry = `now + (BOOKING_HOLD_DURATION_MINUTES || 10) min`.
7. Conflict check inside a transaction when MongoDB supports it (falls back to non-transactional execution with per-table `$inc __v`): conflicting = same branch + same `date` + (`confirmed` OR (`payment_pending`/`pending` with `holdExpiresAt > now`)) + matching `tableId` or `tables.tableId` + overlapping `[start, start + slotDuration + buffer)` intervals. Conflict → `409 TABLE_UNAVAILABLE`. No date format validation beyond string equality (client must send `YYYY-MM-DD`).
8. Creates `Booking {status:"payment_pending", paymentStatus:"pending", paymentMethod || "upi", holdExpiresAt, tablePrice, foodTotal, tax, grandTotal, currency:"INR", ...}`, one `TableLock {status:"active", expiresAt: holdExpiresAt}` per table, Razorpay order (REST `POST https://api.razorpay.com/v1/orders`), `Payment {status:"created", razorpayOrderId, amount, amountInPaise}`. On Razorpay failure: booking `expired`, locks `expired`, throws 500.
9. Emits `table:availability_changed` (`status:"held"`) and `booking:created`.

### 2.8 Payments — `/api/payments`

| Method & path | Auth | Request | Success | Notes |
|---|---|---|---|---|
| `POST /create-order` | `protect` + phone verified | `{amount, currency?="INR", bookingId?}` | `200 {success:true, message:"Order created successfully", data:{orderId, amount(paise), amountDisplay, currency, keyId}}` | Used only for standalone orders; **mobile hold flow does not need it**. If `bookingId` given, `amount = booking.grandTotal` (⚠️ no ownership check on `bookingId`, no status check). `amountInPaise = max(100, round(amount*100))`. Errors: `400` invalid amount, `403 PHONE_VERIFICATION_REQUIRED`, `401`, missing Razorpay creds/gateway error → `500` |
| `POST /verify` | `protect` | `{bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature}` | `200 {success:true, message:"Payment verified and booking confirmed successfully.", data:{bookingId, status, paymentStatus, alreadyConfirmed}}` | Signature = HMAC-SHA256(`order_id|payment_id`, `RAZORPAY_KEY_SECRET`) timing-safe compared. Missing fields / bad signature → `400 PAYMENT_VERIFICATION_FAILED`. Then `reconcilePayment({source:"checkout"})`: idempotent (already confirmed → `alreadyConfirmed:true`), verifies Razorpay payment amount & currency (mismatch → refund-pending / error codes), handles expired-hold re-check (slot conflict after expiry → refund-pending, code `TABLE_UNAVAILABLE_REFUND_PENDING`), confirms booking (`status:"confirmed"`, `paymentStatus:"paid"`), creates QR token, marks `Payment.paid`, increments usage, sends confirmation email once, emits `table:availability_changed("booked")` + `booking:confirmed`. Reconcile errors use `error.statusCode` (400/404) |
| `POST /razorpay/webhook` (alias `POST /webhook`) | None (HMAC `X-Razorpay-Signature` over raw body, secret `RAZORPAY_WEBHOOK_SECRET` fallback `RAZORPAY_KEY_SECRET`) | Razorpay event JSON | `200` `{status:"ok"\|"ignored"\|"error", ...}` always (except missing/invalid signature → 400) | Server-to-server only. Handles `order.paid`, `payment.captured`, `payment.failed`; idempotency via `WebhookEvent` (event id). **The mobile app must never call this** |

### 2.9 Reviews — `/api/reviews`

| Method & path | Auth | Request | Success | Notes |
|---|---|---|---|---|
| `GET /restaurant/:restaurantId` | Public (`optionalProtect`) | `:restaurantId` = **branch** `_id` or branch `slug` (not discovery id); query `page=1, limit=10 (max 50), sort=newest\|highest\|lowest` | `200 {success:true, data:{restaurantId, restaurantName, averageRating, totalReviews, ratingBreakdown:{food,ambience,service}, reviews:[{_id, userDisplayName, overallRating, ratings:{food,ambience,service}, review, createdAt, verifiedDiner:true}], pagination:{total, page, limit, totalPages, hasMore}}}` | Published reviews only. `userDisplayName` obfuscated ("First L."). `averageRating`/`totalReviews`/`ratingBreakdown` come from the restaurant aggregate. Unknown restaurant → `404 {success:false, code:"RESTAURANT_NOT_FOUND"}` |
| `POST /` | `protect` | `{bookingId, ratings:{food:int 1–5, ambience:int 1–5, service:int 1–5}, review?: string ≤2000}` | `201 {success:true, message:"Thank you! Your review has been submitted.", data:{review, restaurantAggregates}}` | Eligibility via `checkBookingReviewEligibility` (below). Errors `{success:false, code, message}`: `404 BOOKING_NOT_FOUND`, `403 UNAUTHORIZED_BOOKING`, `400 ALREADY_REVIEWED` / `PAYMENT_NOT_COMPLETED` / `INELIGIBLE_STATUS` / `NOT_CHECKED_IN` / `VISIT_NOT_CONCLUDED` / `INVALID_RATINGS`. `overallRating = round(((food+ambience+service)/3)*100)/100`. Links review to booking (`review`, `hasReviewed:true`) and recalculates aggregates (also emits `restaurant_rating_updated`, `discovery_rating_updated`) |
| `GET /booking/:bookingId` | `protect` (owner) | path booking id | `200 {success:true, data:{bookingId, restaurantName, hasReviewed, review, eligibleForReview, eligibilityReason, eligibilityMessage}}` | `eligibilityReason` ∈ `ALREADY_REVIEWED, PAYMENT_NOT_COMPLETED, INELIGIBLE_STATUS, NOT_CHECKED_IN, VISIT_NOT_CONCLUDED` when not eligible, else `null`. `404 BOOKING_NOT_FOUND`, `403 UNAUTHORIZED_BOOKING` |
| `PUT /:reviewId` | `protect` (owner) | `{ratings:{food,ambience,service} int 1–5, review?}` | `200 {success:true, message:"Review updated successfully.", data:{review, restaurantAggregates}}` | `404 REVIEW_NOT_FOUND`, `403 UNAUTHORIZED_REVIEW_EDIT`, `400 REVIEW_DELETED` / `INVALID_RATINGS` |
| `DELETE /:reviewId` | `protect` (owner) | — | `200 {success:true, message:"Review deleted successfully.", data:{success:true, message, restaurantAggregates}}` | Soft delete (`status:"deleted"`), unsets booking `review`, `hasReviewed:false`, recalculates aggregates. `404`, `403 UNAUTHORIZED_REVIEW_DELETE` |
| `GET /branch/:branchId` | `protect` (active `BranchMembership`) | query | Staff review list | Out of scope |
| `POST /restaurant/:restaurantId/recalculate` | `protect` (⚠️ any logged-in user) | — | `200` aggregates | Maintenance endpoint; mobile must not call |

**Review eligibility rules (verified in `review.service.js`):**
1. Owner of booking; if a non-deleted review already exists → not eligible (`ALREADY_REVIEWED`).
2. Not eligible if `paymentStatus` is `failed`/`pending` or status is `payment_pending`/`payment_failed`.
3. Not eligible if status ∈ `{cancelled, expired, no_show}`.
4. Must be a completed visit: `status === "completed"` **or** (`status === "checked_in"` and QR was scanned: `qrCode.status === "used"` with `checkedInAt`). Otherwise `NOT_CHECKED_IN`.
5. If `checked_in`, current time must be `≥` scheduled time in the restaurant timezone, else `VISIT_NOT_CONCLUDED`.
6. ⚠️ A `confirmed` booking whose slot time has passed but that was never checked in is **not** eligible — the customer cannot review unless restaurant staff check them in (QR scan) or mark completed.

### 2.10 Socket.IO (same host as API, default path `/socket.io`, no `/api` prefix)

| Direction | Event | Payload | Notes |
|---|---|---|---|
| C→S | `join_restaurant(restaurantId)` | branch id, discovery id, or slug | Joins `restaurant_<id>` and, when id is an ObjectId resolving to a discovery doc, also canonical rooms for branch id, discovery id and slug |
| C→S | `leave_restaurant(restaurantId)` | id | Leaves `restaurant_<id>` (⚠️ alias rooms are not left) |
| C→S | `join_user(userId)` | user id | Joins `user_<userId>` — ⚠️ no auth; anyone can join any user's room. **Never treat socket data as private or authoritative** |
| S→C | `table:availability_changed` | `{restaurantId, date, time, tableIds[], status:"held"\|"available"\|"booked", timestamp}` | Room `restaurant_<id>` → invalidate availability |
| S→C | `booking:created` | `{_id, date, time, guests, status, createdAt}` | Restaurant room + `user_<userId>` |
| S→C | `booking:confirmed` | `{_id, date, time, guests, status, tablePrice, grandTotal, tables, createdAt}` | Restaurant room + `user_<userId>` |
| S→C | `booking:cancelled` | `{bookingId, tableIds, date, time, status:"cancelled"}` | Restaurant room + `user_<userId>` |
| S→C | `restaurant_rating_updated`, `discovery_rating_updated` | rating payload | Emitted on review changes; mobile may ignore or use as refetch hint |

⚠️ Server does not authenticate the socket handshake (web sends `token` in `auth`, server ignores it). Use events only as **refetch hints** on authenticated REST queries. Redis pub/sub provides cross-instance broadcast when `REDIS_URL` is configured.

---

## 3. Models & enums (customer-relevant)

### User (`models/user.model.js`)
- Identity: `name`, `username?`, `email` (unique, lowercase), `emailVerified`, `emailVerifiedAt`, `password` (bcrypt, `select:false`), `authType`, `authProviders.{google,apple,phone}`, `avatar`, `profile.{fullName,avatar}`.
- Roles: `roles[]` enum `customer, admin, super_admin, SUPER_ADMIN, PLATFORM_ADMIN, SUPPORT_ADMIN, FINANCE_ADMIN, OPERATIONS_ADMIN, CONTENT_MODERATOR, ANALYTICS_ADMIN, RESTAURANT_APPROVAL_MANAGER, STAFF_MANAGEMENT_ADMIN` (mobile accounts are `customer`).
- Phone: `phone.{e164 (unique sparse, /^\+\d{10,15}$/), countryCode, number, isVerified, verifiedAt}`.
- Flags: `isEmailVerified`, `isPhoneVerified`, `verification.{emailVerified, phoneVerified}`, `accountStatus` (`active|blocked|suspended|deleted|pending_verification`), `isBlocked`, `deletedAt`.
- Pending: `pendingPhoneChange.{phone{number,e164,countryCode}, otpId, expiresAt}`, `pendingEmailChange.{email, tokenId, expiresAt}`.
- Loyalty: `loyalty.{tier, rewardPoints}`, `statistics.totalBookings`, `preferences.{language, notifications:{email,sms,push,whatsapp}}`, `bio`, `dateOfBirth`, `gender`.
- Pre-save hook syncs `profile.fullName ← name`, `profile.avatar ← avatar`, `verification.*` ↔ `isPhoneVerified`/`isEmailVerified`.
- ⚠️ `pendingPhoneChange.otpId` is stored in plaintext; OTP has no attempt counter.

### DiscoveryRestaurant (`models/discovery.model.js`)
- Fields listed in §2.4; `status` enum `draft, pending, approved, rejected, suspended, blocked`; `status/isActive/isDeleted` are the visibility gate.
- Indexes: `location: "2dsphere"`, text on `name, cuisines, area, tags`, composite `{city, status, isDeleted}`.

### RestaurantBranch (`models/restaurant.model.js`, referenced as `RestaurantBranch` / `Restaurant`)
- Key read fields used by APIs: `branchName` (⚠️ not `name`), `slug`, `images`, `coverImage`, `address{city,area,addressLine1,...}`, `cuisines`, `contactPhone`, `openingHours{sun..sat:{isClosed,open,close}}`, `bookingSettings`, `timezone`, `averageRating`, `totalReviews`, `ratingBreakdown`, `costForTwo`, `location`, `isActive`, `isDeleted`.

### Booking (`models/booking.model.js`)
- `status` enum: `pending, payment_pending, confirmed, checked_in, cancelled, completed, expired, payment_failed, no_show`.
- `paymentStatus` enum: `pending, paid, refunded, failed, refund_pending`.
- `paymentMethod` enum: `pay_at_restaurant, upi, card, netbanking, wallet, razorpay, none`.
- Financials: `tablePrice`, `foodTotal`, `tax`, `grandTotal`, `currency` (default `INR`).
- Tables: `tables:[{tableId, tableName, tableType, tablePrice, sectionLabel, floorLabel}]` + legacy singular `tableId/tableName/tableType/sectionLabel/floorLabel`.
- Hold/payment links: `holdExpiresAt`, `razorpayOrderId`, `razorpayPaymentId`, `razorpaySignature`, `paymentId`.
- Lifecycle: `cancelledAt`, `cancellationReason`, `specialRequests`, `qrCode.{token, tokenHash, status(valid|used|expired|revoked), generatedAt, checkedInAt, checkedInBy}`, `review`, `hasReviewed`, `emailSent`, `emailSentAt`, timestamps.

**Status lifecycle (verified from code):** `payment_pending` (hold created) → `confirmed` (payment reconciled) → `checked_in` (staff QR scan) → `completed` (staff/manual); or `expired` (hold released by client, hold elapsed and late payment rejected/hold cleanup) / `payment_failed` / `cancelled` (customer or staff) / `no_show` (staff). UI must treat unknown/missing statuses as non-actionable.

---

## 4. Quirks, defects and risks register

| ID | Severity | Finding | Source |
|---|---|---|---|
| Q-01 | Medium | Plain `Error` throws become HTTP 500 for expected client errors (duplicate signup email, invalid/expired reset token, Google auth failures, duplicate phone e164) | `error.middleware.js`, `auth.service.js` |
| Q-02 | **Critical (ops)** | **No SMS gateway.** `notificationService.sendPhoneOTP` only `console.log`s the OTP. Phone verification is mandatory for `POST /booking/hold` and `POST /payments/create-order` (`403 PHONE_VERIFICATION_REQUIRED`). Real customers cannot book until an SMS provider is integrated | `notification.service.js` L198–201, `booking.service.js` L198–203 |
| Q-03 | High | Public `/api/verification/*` routes are unauthenticated, not linked to users; `POST /verify-email-otp` crashes (`verifyEmailOTP` not exported); email OTP storage/lookup key mismatch; `sendEmailVerificationOTP` calls `sendPhoneOTP` | `verification.{routes,controller,service}.js`, `emailVerification.service.js` |
| Q-04 | Medium | Signup never sends a verification email; web `verify-email` page has no working backend verify endpoint; `forgot-password` and email-change links point to `${WEB_URL}/...` (web URLs) and the email-change link carries only the 8-char token | `auth.service.js`, `user.service.js`, `notification.service.js` |
| Q-05 | High | Phone OTP (`/users/me/phone/*`) has **no attempt limit/lockout**, no resend cooldown, no rate limit; OTP stored plaintext; 6 digits valid 10 min | `user.service.js` L141–277 |
| Q-06 | High | **No rate limiting** on `/auth/*`, `/users/me/phone/*`, `/payments/*`, `/booking/hold`; `rateLimiter` used only by staff routes | grep across `src/` |
| Q-07 | Medium | `PATCH /users/me` accepts `phone` and overwrites it without verification; `POST /payments/create-order` accepts any `bookingId` for pricing without ownership check; `POST /reviews/restaurant/:id/recalculate` callable by any authenticated user; `POST /discovery/:id/limits/reservations/increment` is public | `user.controller.js`, `payment.controller.js`, `review.routes.js`, `discovery.routes.js` |
| Q-08 | Medium | `protect` checks JWT only. Blocked/deactivated users keep access until token expiry (7 days). No refresh-token rotation or logout/revocation endpoint | `auth.middleware.js` |
| Q-09 | Medium | `PATCH /bookings/:id/cancel`: policy skipped when booking time is already past; no status guard (only `already cancelled` short-circuit) | `booking.service.js` L651–715 |
| Q-10 | Low | `POST /booking/release-hold` returns HTTP 200 for `success:false` outcomes (not found, wrong status) | `booking.controller.js` L51–66 |
| Q-11 | Low | `GET /homepage-sections` applies geo proximity only to the trending section; other sections ignore `lat/lng` (use `city/area`) | `discovery.service.js` L37–61 |
| Q-12 | Low | `GET /discovery/search` does not validate/clamp `page`/`limit`; `city/area/cuisine` regex built from raw input; no sort/minRating/price/openNow filter | `discovery.service.js` L64–108 |
| Q-13 | Low | `GET /discovery/:id` returns raw `tables` (including prices) and full `settings`; `GET /discovery/:id` visibility does not check `status === "approved"` (only active/not deleted) | `discovery.service.js` L170–227 |
| Q-14 | Low | Availability day-of-week derives from `new Date(dateStr).getDay()` (server-local interpretation of UTC date string); no date-format validation | `availability.service.js` L50 |
| Q-15 | Low | `POST /booking/hold` accepts `cartItems` prices from the client and adds 5% tax on their sum; there is no server-side menu-price validation. `paymentMethod: "pay_at_restaurant"` still creates a Razorpay order (online payment is always required by hold) | `booking.service.js` L186, L325–331, L474–495 |
| Q-16 | Low | `GET /bookings/my` returns the populated branch under `restaurantId` using `branchName` (not `name`) and without rating fields; no pagination | `booking.service.js` L598–611 |
| Q-17 | Low | Review submission requires staff QR check-in (`checked_in` + used QR) or `completed`; simply passing the slot time on a `confirmed` booking is not enough | `review.service.js` L128–224 |
| Q-18 | Low | Socket.IO handshake is unauthenticated; `join_user(anyId)` is accepted; `leave_restaurant` does not leave alias rooms | `config/socket.js` |
| Q-19 | Info | Auth token lifetime is fixed at 7 days; password reset, password change and deactivation do not invalidate existing tokens | `auth.service.js`, `user.service.js` |
| Q-20 | Info | `POST /signup` requires `phone` in E.164 with leading `+`; any other format returns 400 validation error with `errors[].field = "phone"` | `auth.validation.js` |

---

## 5. Unverified items (need owner/runtime confirmation before release)

| Item | Why it matters | How to verify |
|---|---|---|
| ❓ Production API base URL and Socket host | Mobile build config | Ask owner / inspect deployment settings (not `.env`) |
| ❓ Whether production `RAZORPAY_KEY_ID/SECRET/WEBHOOK_SECRET`, `EMAIL_USER/PASS`, `GOOGLE_CLIENT_ID`, `REDIS_URL` are set | Hold creation fails (500) without Razorpay keys; emails silently console-logged without Gmail creds; Google login fails without client id | Runtime smoke test on staging/production |
| ❓ Whether MongoDB is a replica set | `initiateBookingHold` falls back to non-transactional path on standalone; concurrency guarantees differ | Check deployment topology |
| ❓ Whether a hold-expiry sweeper exists beyond lazy checks | `expired` holds are ignored by booking/availability queries via `holdExpiresAt`; booking documents may stay `payment_pending` until reconciled/cleaned | Owner confirmation |
| ❓ Real production data availability for QA (approved restaurants, tables, menus, images) | UI flows depend on it | Staging data audit |
| ❓ Exact Google OAuth setup for Android (server-side audience) | `POST /auth/google` verifies ID token audience against `GOOGLE_CLIENT_ID` (a web/server client id) | Backend owner + Google Cloud console |

---

## 6. Related documents

- [MOBILE_API_COMPATIBILITY.md](./MOBILE_API_COMPATIBILITY.md) — feature-by-feature fit for the mobile app
- [BACKEND_CHANGE_PROPOSALS.md](./BACKEND_CHANGE_PROPOSALS.md) — additive proposals for the defects above (awaiting approval)
- [EXISTING_WEB_ARCHITECTURE.md](./EXISTING_WEB_ARCHITECTURE.md) — how the web app consumes these APIs
