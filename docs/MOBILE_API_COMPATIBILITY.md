# MOBILE_API_COMPATIBILITY

Feature-by-feature assessment of what the existing backend supports for the customer Android app, how the mobile app will consume it, and what is missing. Endpoint details are in [BACKEND_API_AUDIT.md](./BACKEND_API_AUDIT.md); backend change requests are in [BACKEND_CHANGE_PROPOSALS.md](./BACKEND_CHANGE_PROPOSALS.md).

Legend: ✅ Supported as-is · ⚠️ Supported with caveats/workarounds · ❌ Not supported by existing backend · 🧭 Mobile handling.

---

## 1. Summary

| Area | ✅ | ⚠️ | ❌ |
|---|---|---|---|
| Authentication & session | Login, signup, forgot/reset, Google endpoint | Signup errors as 500, reset links are web-only, no refresh/revocation, deactivation token still valid | — |
| Profile & account | Profile read/update, avatar, change password, deactivate, email change flow | `PATCH /me` phone overwrite quirk; no update for notification preferences | Preferences update endpoint |
| Phone verification | Request / verify / resend endpoints | **No SMS delivery (console only)**, no attempt limit, 6-digit OTP | SMS gateway |
| Discover & search | Homepage sections, text search, nearby (radius/minRating/sort), cities, areas | Geo only on trending; limited search filters; no suggestions | Price/rating/sort filters on search, search suggestions |
| Restaurant detail & menu | Detail (with settings/tables), menu, public reviews | Review list takes branch id, not discovery id | — |
| Availability & booking | Availability engine, atomic hold + Razorpay order, release hold, my bookings, detail, cancel, QR pass | `release-hold` 200 with `success:false`; cancel quirks; no resume-payment endpoint | Resume payment for pending hold |
| Payments | Razorpay order on hold, signature verify, webhook reconciliation | Native SDK compatibility unproven on RN 0.89 | — (server contract is sufficient) |
| Reviews | Submit, get by booking, update, delete, public list | Requires staff check-in (`checked_in` + used QR) or `completed` | My-reviews list endpoint |
| Favorites | List / add / remove | — | — |
| Loyalty | Computed tier/points in `GET /me` | Display-only, no redemption | Rewards/wallet APIs |
| Notifications | Socket.IO realtime hints | Socket unauthenticated; no history | Notification centre API, push (FCM) tokens & sending |
| Realtime | `join_restaurant`, `join_user`, availability/booking events | No auth; alias-room leave quirk | — |
| Info pages | — | Static content from product owner | — |

---

## 2. Feature matrix

| # | Mobile feature (screen) | Existing API(s) | Status | 🧭 Mobile approach / workaround | Gap → proposal |
|---|---|---|---|---|---|
| 1 | App bootstrap, session restore | `GET /users/me` | ✅ | JWT in Keychain; cached profile snapshot in AsyncStorage (non-sensitive display fields only, never token); refresh on launch; 401 → sign out | Token refresh/revocation → BC-05 (deferred) |
| 2 | Email/password login (`A-02`) | `POST /auth/login/web` | ✅ | Map 404/401/403/400 to friendly messages | — |
| 3 | Sign up (`A-03`) | `POST /auth/signup` | ⚠️ | Phone field restricted to +91 10-digit input → E.164; validate email/password client-side (name 2–50, password 6–50); duplicate-email may return HTTP 500 with message "User already exists" → map message text heuristically to "An account with this email already exists" (plus generic fallback) | Return 409 for duplicates → BC-02 (small backend fix) |
| 4 | Google sign-in (`A-06`) | `POST /auth/google` | ⚠️ | Only build after Google Cloud Android OAuth client + server `GOOGLE_CLIENT_ID` confirmed; failures currently 500 | Backend error mapping + audience config → BC-02 note |
| 5 | Forgot / reset password (`A-04`, `A-05`) | `POST /auth/forgot-password`, `GET /auth/verify-reset-token`, `POST /auth/reset-password` | ⚠️ | Generic sent state; token entry via deep link `bookmytable://reset-password?token=` or paste; client enforces ≥6 & confirm; treat 500 on invalid token as "invalid or expired" | App-scheme reset link (optional BC-05) / proper 400s (BC-02) |
| 6 | Profile view + loyalty (`P-01`) | `GET /users/me` | ✅ | Show tier, points, total bookings, next-tier points as read-only | Rewards redemption not planned |
| 7 | Edit name & avatar (`P-02`) | `PATCH /users/me {fullName}`, `PATCH /users/me/avatar` (multipart `avatar`) | ✅ | Send **only** `fullName`; upload avatar with progress; handle 400 no-file | — |
| 8 | Change phone (`P-03`, `B-04`) | `POST /users/me/phone/request`, `/verify`, `/resend` | ⚠️ **blocked for production** | Normalize to `+91XXXXXXXXXX`; 6-box OTP input; 60 s resend UI cooldown (server has none); expiry from response | **SMS gateway → BC-01A (urgent)**; attempt limit/cooldown/rate-limit → BC-06 |
| 9 | Booking phone gate (`B-04`) | `403 PHONE_VERIFICATION_REQUIRED` from hold/create-order; re-check via `GET /users/me` flags | ⚠️ | Pre-check `me` flags before opening checkout (avoid wasted hold attempt); route to verification; verify → refresh `me` | Same as #8 |
| 10 | Email change (`P-04`) | `POST /users/me/email/request`, `/verify` | ⚠️ | Token entry in-app (8-char uppercase, 2 h); email link currently opens web page | BC-02 (working signup verification + app-aware links) |
| 11 | Change password (`P-05`) | `PUT /users/change-password` | ✅ | Enforce ≥6 + confirm match client-side; show wrong-current 400 message | — |
| 12 | Deactivate account (`P-07`) | `POST /users/me/deactivate` | ⚠️ | Password confirm sheet; clear local session on success | Token invalidation → BC-05 (deferred) |
| 13 | Logout (`P-08`) | — | ✅ (local) | Clear Keychain, query cache, stores, socket; nothing server-side | Revocation → BC-05 (deferred) |
| 14 | Home sections (`H-01`) | `GET /discovery/homepage-sections?city&area&lat&lng` | ⚠️ | Use `city/area` for location relevance; pass `lat/lng` to improve trending only; hide empty sections (already filtered); keep titles/descriptions from server | Location-aware all sections → not required (optional BC-03 note) |
| 15 | Search (`E-01`) | `GET /discovery/search?q&city&area&cuisine&lat&lng&page&limit` | ⚠️ | Only expose supported filters (q, city, area, cuisine); omit `lat/lng` unless using nearest mode intent (adding lat/lng switches to `$near` without text query); guard `limit` ≤ 20 and iterate `pages`; sanitize page/limit | Sort/minRating/price/openNow + suggestions → BC-03 |
| 16 | Nearby (`E-01` Nearby, `E-04`) | `GET /discovery/nearby?lat&lng&radius&limit&cuisine&minRating&sort` | ✅ | Use radius (default 10 km, range 1–50 km), minRating, `sort=nearest\|rating`; needs location permission or map pin | Map provider decision (Milestone 1) |
| 17 | Cities/areas picker (`E-03`) | `GET /discovery/cities`, `GET /discovery/areas?city=` | ✅ | Cache 24 h (`staleTime`); show area list on city select; free location typing not needed | — |
| 18 | Search suggestions (`E-05`) | — | ❌ | Recent searches locally (AsyncStorage) + cities/cuisines shortcuts | Suggestion endpoint → BC-03 (optional) |
| 19 | Restaurant detail (`R-01`) | `GET /discovery/:idOrSlug` | ✅ | Use `slug` param; data includes `settings`, `tables`, `images`; guard missing fields; `favorite` state from favorites store | — |
| 20 | Menu (`R-02`) | `GET /discovery/:slug/menu` | ✅ | Group by category, show prices; render defensively for missing images/descriptions | — |
| 21 | Reviews list (`R-03`) | `GET /reviews/restaurant/:restaurantId?page&limit&sort` | ⚠️ | Call with `branchId` (`discovery.restaurantId`) — not discovery id; paginate with `hasMore`; sort newest/highest/lowest | — |
| 22 | Hours / policies (`R-04`) | `GET /settings/:restaurantId` or embedded `detail.settings` | ✅ | Prefer embedded data from `R-01`; render weekly hours & cancellation window | — |
| 23 | Favorite toggle (`R-01`, `F-01`) | `GET /users/favorites`, `POST/DELETE /users/favorites/:restaurantId` | ✅ | Accepts branch id, discovery id or slug; canonical branch id returned; optimistic UI, rollback on error; require login | — |
| 24 | Availability (`B-01`) | `GET /availability/:branchSlug?date&guests&tableType` | ✅ | Use branch slug (= root `slug`); date as local `YYYY-MM-DD` (do not use `toISOString()` on local midnight); selectable tables = capacity ≥ guests && `availableSlots.includes(time)`; refresh on socket event/focus | — |
| 25 | Booking hold + order (`B-03`, `B-05`) | `POST /booking/hold` | ✅ (needs Razorpay keys) | Send `restaurantId` (slug or branch id), `tables` with server table ids, `date`, `time`, `guests`, `specialRequests`, `cartItems: []`; trust only server-returned `amount`/`amountDisplay`/`orderId`/`keyId`/`holdExpiresAt`; handle 403/409/404/400/500 codes | Resume pending hold → not supported (out of scope; rebook) |
| 26 | Razorpay payment (`B-05`) | Razorpay order from hold; `POST /payments/verify` | ⚠️ (client SDK risk) | Native `react-native-razorpay` integration after compatibility spike; pass `keyId` from server, never hard-code; theme `#e23744`; handle success/error/dismiss | If incompatible → custom native module wrapping Razorpay Android SDK (same server contract) |
| 27 | Payment cancel/failure (`B-05`, `B-07`) | `POST /booking/release-hold {bookingId}` | ⚠️ | Check `response.data.success === true`; ignore 200-with-false; return to booking screen and refresh availability | Normalize false → 4xx → BC-02 (low priority) |
| 28 | Booking confirmation (`B-06`) | `GET /bookings/:id` (+ verify response) | ✅ | Poll detail if verify response `status` not yet `confirmed`; show paid summary | — |
| 29 | My bookings (`K-01`) | `GET /bookings/my` | ⚠️ | Client-side grouping/tabs; no server pagination (acceptable for v1; note if list grows); read branch name from `restaurantId.branchName`; cover image from `restaurantId.images[0]`/`coverImage`; refresh on focus/socket | Pagination/filter params → optional future backend work (not blocking) |
| 30 | Booking detail (`K-02`) | `GET /bookings/:id` | ⚠️ | Gate actions by status: Cancel only `confirmed` & before slot; QR for `confirmed`/`checked_in`/`completed`; review CTA from `GET /reviews/booking/:id` eligibility | Cancellation status guard → BC-02 (hardening) |
| 31 | Cancel booking (`K-04`) | `PATCH /bookings/:id/cancel {reason}` | ⚠️ | Hide action once slot time passed (even though server would allow it); show server policy message on 400; invalidate bookings/availability | Status guard + policy consistency → BC-02 |
| 32 | QR check-in pass (`K-03`) | `GET /bookings/:id/qr` | ✅ | Render QR of `qrData`/`token`; show state by `checkInState`; compute live countdowns from `checkInOpensAt/ClosesAt/scheduledTime`; screen awake + brightness boost; `400 INELIGIBLE_STATUS` → informational state | — |
| 33 | Write review (`K-05`) | `GET /reviews/booking/:bookingId`, `POST /reviews` | ⚠️ | Only enable when `eligibleForReview`; explain `eligibilityReason`; integer 1–5 for food/ambience/service; optional text ≤2000; invalidate booking/reviews | Eligibility is strict (requires staff check-in/complete) — product must know; not a bug |
| 34 | Edit / delete review (`K-06`) | `PUT /reviews/:reviewId`, `DELETE /reviews/:reviewId` | ✅ | Prefill from `GET /reviews/booking/:bookingId` `review`; confirm before delete; refetch eligibility | — |
| 35 | My reviews (`P-06`) | Derived from `GET /bookings/my` (`hasReviewed`, `review`) | ⚠️ | Derive list from bookings; label edit/delete from `review._id`; no standalone list | `GET /reviews/my` → BC-04 |
| 36 | Loyalty/rewards (`P-01`) | `GET /users/me → loyalty` | ⚠️ | Read-only tier card | Redemption system does not exist; not planned |
| 37 | Notification centre / push | — | ❌ | **Not built v1** (no fake screen). Socket events keep open screens fresh | BC-01 (notification model/API, FCM device tokens, push sender) |
| 38 | Realtime availability & booking updates | Socket.IO events | ⚠️ | Refetch hints only; connect/disconnect lifecycle in navigation doc; no auth assumed | Socket auth → optional hardening (BC-06) |
| 39 | Info pages (`I-01..04`) | — | ❌ (static) | In-app static content from approved copy/config; no invented legal text | Content/URLs from product owner |
| 40 | Saved addresses / address book | — | ❌ | Not planned v1 (no backend) | Future proposal if product wants it |
| 41 | App settings / notification preferences | User model has `preferences` but no endpoint updates it | ❌ | Do not show a preferences screen with non-working toggles; show only supported settings (P-01 menu) | Future endpoint (not proposed for v1) |

---

## 3. Cross-cutting API handling rules for the mobile client

1. **Envelope parsing:** treat HTTP 2xx + `success === false` as failure (`release-hold`, and defensively anywhere). Success data is in `data` unless the endpoint returns top-level fields (`release-hold`, `cancel`).
2. **Error normalisation:** one `ApiError {status, code?, message, fieldErrors?}` built in the Axios interceptor. Prefer server `message` for display when no mapped message exists; map by `code` where the backend provides one (`PHONE_VERIFICATION_REQUIRED`, `TABLE_UNAVAILABLE`, `PLAN_LIMIT_EXCEEDED`, `INELIGIBLE_STATUS`, review eligibility codes, `PAYMENT_VERIFICATION_FAILED`, `DATABASE_UNAVAILABLE`). Plain 500s on auth endpoints are mapped by message text for the known cases (Q-01) until BC-02 lands.
3. **IDs:** keep three identifiers distinct and never interchange blindly:
   - `discoveryId` = `DiscoveryRestaurant._id` (works for `GET /discovery/:id`, socket `join_restaurant`).
   - `branchId` = `discovery.restaurantId` = `RestaurantBranch._id` (required for `GET /settings/:id`, review list `GET /reviews/restaurant/:id`, favorites canonical id).
   - `slug` = `discovery.slug` = branch slug (required for `GET /availability/:slug`; accepted by discovery detail/menu, favorites, hold).
4. **Money:** always display server values (`amountDisplay`, `grandTotal`, `tablePrice`, `tax`, `amount` in paise ÷ 100). Never sum client-side as the payable amount.
5. **Dates/times:** booking `date` is a calendar date string (`YYYY-MM-DD`) and `time` is restaurant-local `HH:mm`; build date pickers in local time and format manually (avoid `Date("YYYY-MM-DD")` UTC shift). ISO timestamps (`holdExpiresAt`, `checkInOpensAt`) parse with `new Date(iso)`.
6. **Auth:** `Authorization: Bearer` on every protected request from Keychain via interceptor; single-flight 401 handling.
7. **Caching:** TanStack Query defaults: `staleTime` 60 s for discovery lists, 5 min for cities/areas/settings/menu, 0 for bookings/me/qr; `retry` 1 for queries (not on 4xx), never retry mutations automatically (hold/payment mutations are not idempotent client-side; retrying `hold` could create duplicate holds — retries only after explicit user action).
8. **Idempotency:** `payments/verify` is idempotent server-side (`alreadyConfirmed`), `release-hold` is safe to call when non-pending (returns success:false). Hold creation is **not** idempotent — disable button while pending and never auto-retry.
9. **Pagination:** `/discovery/search` → `pagination.pages/total`, use `limit=20`; reviews → `pagination.hasMore`; bookings → no pagination.
10. **No fake data:** mock content from web (notifications, rewards, activity, price filters) is not carried over. Every rendered number comes from an API or local user input.

---

## 4. Backend changes required before/after v1

| Priority | Change | Blocks what | Proposal |
|---|---|---|---|
| **P0 (operator action)** | Integrate an SMS provider so OTPs actually reach phones | Any real customer booking/payment | BC-01A |
| P1 | Notification centre + FCM push | Notifications screen/push (not in v1 UI, but needed for product parity) | BC-01 |
| P1 | Fix email verification + duplicate/plain error status codes + cancellation status guard | Cleaner signup UX, app-aware email flows, safer cancel | BC-02 |
| P2 | Search sort/minRating/price/openNow filters + suggestions | Richer Explore filters | BC-03 |
| P2 | `GET /reviews/my` | My reviews beyond bookings list | BC-04 |
| P3 (deferred) | Refresh tokens / revocation / logout-all | Stolen-token window, deactivated-user access | BC-05 |
| P1 hardening | Rate limits + OTP attempt lockout/cooldown + socket auth | Brute-force & abuse protection | BC-06 |

None of these are needed to start Phase 2/3 client work except **BC-01A**, which must be resolved before any real booking test on production data. Development can use the existing OTP path only if the backend operator provides a test OTP mechanism on staging; the mobile app itself will never bypass verification.
