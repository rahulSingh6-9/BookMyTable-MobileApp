# MOBILE_SCREEN_INVENTORY

Complete inventory of customer-facing screens for the BookMyTable Android app, mapped to the endpoints verified in [BACKEND_API_AUDIT.md](./BACKEND_API_AUDIT.md). Nothing on this list is built yet (Phase 1 only). Priorities: **P0** = required for the first usable end-to-end release, **P1** = completes the customer journey, **P2** = polish / optional.

Each screen ID is referenced by [MOBILE_NAVIGATION_ARCHITECTURE.md](./MOBILE_NAVIGATION_ARCHITECTURE.md) and [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md).

---

## 1. Shell & navigation chrome

| ID | Screen / chrome | Purpose | Data | Auth | Priority |
|---|---|---|---|---|---|
| `S-00` | Bootstrap / Splash | Read stored JWT from Keychain, hydrate auth, restore cached location (non-sensitive), show brand mark while deciding between `AuthStack` and `MainTabs` | Local keychain + AsyncStorage; optional `GET /users/me` refresh | None | P0 |
| `S-01` | Bottom tab bar | 4 tabs: **Home**, **Explore**, **Bookings**, **Profile** | — | — | P0 |
| `S-02` | Global offline banner & toast host | Shows connectivity state and non-blocking action results | NetInfo + toast store | — | P0 |

All other screens live inside a stack on one of the tabs or in the root modal/auth groups (§3 of navigation doc).

---

## 2. Authentication & account recovery

| ID | Screen | Purpose & key content | API | Auth | Priority | Notes / status |
|---|---|---|---|---|---|---|
| `A-01` | Welcome / Auth landing | Brand hero, value props, "Continue with email", "Create account", "Continue with Google" (only if Google login is approved/configured) | — | Public | P0 | Native onboarding, not web hero |
| `A-02` | Login | Email + password, inline validation, "Forgot password?", link to signup, error mapping (`404` → "No account with this email", `401` → "Incorrect email or password", `403` → "Account blocked") | `POST /auth/login/web` | Public | P0 | On success store JWT in Keychain, fetch `/users/me` |
| `A-03` | Sign up | Name, email, password (≥6), phone (10-digit local input → `+91XXXXXXXXXX` E.164), terms note; on success JWT returned → logged in | `POST /auth/signup` | Public | P0 | ⚠️ Duplicate email/phone may return HTTP 500 — map message / show "Account already exists" guidance; see BC-02 |
| `A-04` | Forgot password | Email input → generic success state ("If an account exists…") | `POST /auth/forgot-password` | Public | P0 | Reset email currently links to the **web** app |
| `A-05` | Reset password | New password + confirm (≥6, match); opened via deep link token or manually pasted token | `GET /auth/verify-reset-token`, `POST /auth/reset-password` | Public | P0 | ⚠️ Invalid/expired token may be HTTP 500 — show friendly "link expired" state |
| `A-06` | Google sign-in handoff | Native Google Sign-In → send `idToken` | `POST /auth/google` | Public | P2 | Requires Google Cloud OAuth Android client + backend `GOOGLE_CLIENT_ID` audience confirmation ❓ |

---

## 3. Home tab (`Home`)

| ID | Screen | Purpose & key content | API | Auth | Priority | Notes |
|---|---|---|---|---|---|---|
| `H-01` | Home | Greeting + **location chip** (opens `L-01`), search entry (navigates to `E-01`), cuisine quick chips, sections from backend (`Trending Near You`, `Top Rated`, `New Openings`, `Italian Delights`, `Asian Flavors`) as horizontal/vertical card rails, optional "Nearby you" rail when location is granted | `GET /discovery/homepage-sections?city&area&lat&lng`; `GET /discovery/cities`; `GET /discovery/areas?city=`; optional `GET /discovery/nearby` | Public | P0 | No location → use saved manual city/area or show all (API works with no filters). ⚠️ Geo applies only to trending section |
| `H-02` | Restaurant card / rail components | Reusable cards used on Home, Explore, Favorites, similar | — | — | P0 | Design per `DESIGN_SYSTEM.md` §5.3 |

## 4. Explore / Search tab (`Explore`)

| ID | Screen | Purpose & key content | API | Auth | Priority | Notes |
|---|---|---|---|---|---|---|
| `E-01` | Explore / Search | Search field (debounced), active filter chips (city, area, cuisine, nearby radius/sort when in Nearby mode), segmented control **List / Nearby / Map**, results list with loading skeletons, pagination (load more), empty & error states | `GET /discovery/search?q&city&area&cuisine&page&limit`; `GET /discovery/nearby?lat&lng&radius&limit&cuisine&minRating&sort` | Public | P0 | No `sort`/`minRating`/price on `/search` (BC-03). Nearby needs location or a manually dropped pin |
| `E-02` | Filters bottom sheet | City picker (`/discovery/cities`), area picker (`/discovery/areas?city=`), cuisine chips (curated list + cuisines seen in results), **Nearby-only** controls: radius (1–50 km, default 10 km), min rating (Any/3.5+/4.0+/4.5+), sort (Nearest / Top rated). Search mode shows only supported filters to stay honest | Discovery list endpoints above | Public | P0 | Do **not** show price-range, open-now, or "sort by rating" for `/search` until BC-03 |
| `E-03` | Location picker sheet (`L-01`) | "Use my current location" (permission flow + rationale), manual city/area selection, "Browse all cities" | `GET /discovery/cities`, `GET /discovery/areas?city=` | Public | P0 | Stored as `{city, area, lat, lng, source: "gps"\|"manual"}` in location store. Web reverse-geocoding is absent — city/area from GPS must be matched by user or nearest-area heuristic; do not pretend GPS gives city/area automatically |
| `E-04` | Map browse | Map pins of results (nearby query), tap pin → preview card → open `R-01`; list toggle | `GET /discovery/nearby` (returns `location.coordinates` + distance) | Public | P2 | Requires maps decision (Google Maps key vs MapLibre). App remains complete without map (List/Nearby modes) |
| `E-05` | Search suggestions | Recent searches (local); city/area/cuisine shortcuts | Local + `cities/areas` | Public | P1 | No backend suggestions endpoint (BC-03 optional) |

## 5. Restaurant detail stack (opened from Home / Explore / Favorites / Bookings)

| ID | Screen | Purpose & key content | API | Auth | Priority | Notes |
|---|---|---|---|---|---|---|
| `R-01` | Restaurant detail | Hero image gallery, name, cuisines, rating + review count (tap → reviews), cost for two, area/city, open/closed state, favorite toggle, share, address + map preview card ("Open in Google Maps"), description, menu preview, reviews preview, sticky bottom CTA **Book a table** (or "View availability") | `GET /discovery/:idOrSlug`; `GET /users/favorites` (to compute state); `GET /reviews/restaurant/:restaurantId?limit=3&sort=newest` | Public (favorite needs auth) | P0 | `:idOrSlug` = discovery `_id` or `slug` (keep `slug` as canonical param). `restaurantId` for review calls = `discovery.restaurantId` (branch id) or slug. `settings.openingHours` present here |
| `R-02` | Menu (tab/section or `R-02` sub-screen) | Category chips (sticky, scroll-to) + item list with name, description, price, veg/non-veg mark if data present, image, "featured items" block if present | `GET /discovery/:id/menu` | Public | P0 | Menu item fields come from `MenuItem`; render defensively. No cart/food ordering — menu is informational |
| `R-03` | Reviews (sub-screen) | Rating summary (average, total, food/ambience/service breakdown), sort segmented control (Newest / Highest / Lowest), paginated review cards ("First L.", verified diner, stars, text, date) | `GET /reviews/restaurant/:restaurantId?page&limit&sort` | Public | P1 | `:restaurantId` must be the branch id (`discovery.restaurantId`) or branch slug — discovery id may 404 |
| `R-04` | Hours, policies & info (sub-screen or sheet) | Weekly opening hours (with today highlighted), contact phone (`tel:` link), cancellation policy (`cancellationAllowedBeforeMinutes` from `settings`), booking settings text if present | `GET /settings/:restaurantId` (`restaurantId` = **branch id**) or data already embedded by `GET /discovery/:id` | Public | P1 | `GET /settings/:id` returns 400 for unknown ids; prefer embedded settings, call `/settings` only if needed |
| `R-05` | Gallery viewer | Full-screen swipeable images | `images[]` from detail response | Public | P2 | |

## 6. Booking & payment flow (critical path)

| ID | Screen | Purpose & key content | API | Auth | Priority | Notes |
|---|---|---|---|---|---|---|
| `B-01` | Booking / Availability screen | Restaurant header (compact), **date strip** (today + next 14–30 days), **guests** stepper (1–12), **time slot chips** (from availability), **available tables** grouped by type/section with capacity & price, multi-select tables until total capacity ≥ guests, "Special requests" optional field, sticky summary bar (selection, estimated total) → "Review booking" | `GET /discovery/:slug` (name/logo/currency context), `GET /availability/:branchSlug?date&guests&tableType?`; socket `join_restaurant(slug)` → `table:availability_changed` invalidates query | Public to browse; requires auth at `B-02` | P0 | Table selectable only if `availableSlots.includes(selectedTime)` and `capacity ≥ guests`. Changing date/guests/time clears invalid selections. Handle "no tables/slots" state (closed day, fully booked). Socket events are refetch hints only |
| `B-02` | Auth gate | If not logged in → login/signup sheet or navigate to `A-02` preserving draft (in-memory booking draft store) and returning to `B-03` | — | — | P0 | Restore draft after login |
| `B-03` | Checkout review | Read-only summary: restaurant, date, time, guests, tables (name, section, floor, price), special requests, price breakdown (table total + 5 % tax estimate; no food items in v1) and note "Final amount is confirmed by the server"; payment method display (UPI/online via Razorpay); "Hold table & pay" CTA; policy note | `POST /booking/hold` on submit | Required + phone verified | P0 | ⚠️ `403 PHONE_VERIFICATION_REQUIRED` → route to `B-04`; `409 TABLE_UNAVAILABLE` → back to `B-01` with refresh + message; `403 PLAN_LIMIT_EXCEEDED` → explain restaurant temporarily unavailable. Server authoritative total returned by hold (`amountDisplay`) |
| `B-04` | Phone verification (gate + profile reuse) | Shows current phone if any; new phone input (+91 + 10 digits); "Send OTP" → 6-digit OTP input → "Verify"; resend (UI cooldown 60 s); "Change number"; success → return to `B-03` | `POST /users/me/phone/request {phone}`, `POST /users/me/phone/verify {otp}`, `POST /users/me/phone/resend`; then re-fetch `GET /users/me` | Required | P0 | ⚠️ **Blocked in practice until SMS delivery exists (BC-01A)**; OTP currently only console-logged. Show honest error state if OTP cannot be delivered; do not fake verification |
| `B-05` | Payment in progress (Razorpay handoff) | Modal/overlay while hold is created and Razorpay native checkout is open: restaurant name, amount (`amount` paise), **hold countdown** (`holdExpiresAt`), "Do not close" message; handles `ondismiss`/failure → `POST /booking/release-hold {bookingId}` → returns to `B-03`/`B-01` with message | `POST /booking/hold` → Razorpay SDK (`keyId`, `orderId`, `amount`, `currency`) → `POST /payments/verify {bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature}`; on cancel `POST /booking/release-hold {bookingId}` | Required | P0 | Razorpay SDK compatibility spike required (see `IMPLEMENTATION_PLAN.md`). If verify fails after a real payment: do **not** release hold; show "Payment under verification — check Bookings" and poll `GET /bookings/:id` |
| `B-06` | Booking success / confirmation | Success hero (check animation), booking code/id, restaurant, date/time, guests, tables, paid amount, "View QR pass" primary, "View booking" secondary, "Back to home" | `GET /bookings/:id` (refresh detail) | Required | P0 | After `payments/verify` returns `status: "confirmed"`; if `status` not confirmed yet, show "Confirming…" and poll a few times |
| `B-07` | Booking failed / hold expired | Clear reason ("Payment cancelled", "Hold expired", "Table no longer available") with retry | — | Required | P0 | Reached from `B-05` dismiss/error or 409 on hold |

## 7. Bookings tab (`Bookings`)

| ID | Screen | Purpose & key content | API | Auth | Priority | Notes |
|---|---|---|---|---|---|---|
| `K-01` | My Bookings | Tabs/segments: **Upcoming**, **Pending**, **Completed**, **Cancelled** (client-side grouping of `GET /bookings/my`); booking cards with restaurant image (`restaurantId.images[0]`/cover), `branchName`, date/time, guests, status badge, amount, contextual actions; pull-to-refresh; empty states per tab | `GET /bookings/my`; socket `join_user(userId)` → `booking:confirmed`/`booking:cancelled`/`booking:created` invalidates list; refetch on screen focus/foreground | Required | P0 | Grouping: Upcoming = `confirmed` + `checked_in` with future/current slot; Pending = `payment_pending`/`pending` (show hold countdown, only if `holdExpiresAt` in future); Completed = `completed` (+ past `confirmed`? keep `confirmed` in Upcoming until past, show under "Past" or keep in Upcoming with "Review" hint — define rule in implementation, no "no_show" guessing beyond status); Cancelled = `cancelled`, `expired`, `payment_failed`. ⚠️ `restaurantId` is populated branch with `branchName` (not `name`) |
| `K-02` | Booking detail | Status banner (human-readable per status), restaurant summary + directions link, date/time/guests, tables & section, price breakdown (`tablePrice`, `foodTotal`, `tax`, `grandTotal`), payment status/method, special requests, booking meta; actions: **View QR pass** (when `confirmed`/`checked_in`/`completed`), **Cancel booking** (only `confirmed`), **Write a review** / **View your review** (per eligibility), **Book again** | `GET /bookings/:id`; `GET /reviews/booking/:bookingId` (for review state); `GET /reviews/restaurant/:restaurantId?limit=1` (for cancellation-policy hint hours — optional, prefer embedded detail/settings) | Required | P0 | Refresh when focused after review/cancel actions. `payment_pending` detail → resume payment is **not supported** (server has no endpoint to re-issue Razorpay order for an existing hold) → show countdown + "Cancel hold"/"Release hold" and let it expire; rebook instead |
| `K-03` | QR check-in pass | Displays QR code of `qrData`/`token`, restaurant name, date/time, guests, tables, state-specific banner and timing: `NOT_STARTED` ("Check-in opens at …"), `AVAILABLE` ("Show this at the restaurant" + closes-at time), `CHECKED_IN` (checked-in time), `EXPIRED` ("Pass expired"), plus brightness boost & screen-awake while visible | `GET /bookings/:id/qr` | Required | P0 | Use `react-native-qrcode-svg`. Window: opens 30 min before, closes 60 min after scheduled time. Only call for statuses other than pending/cancelled/expired/failed/no_show. Handle `400 INELIGIBLE_STATUS` gracefully |
| `K-04` | Cancel booking sheet | Policy summary (must cancel at least `cancellationAllowedBeforeMinutes` before slot, default 60 min), reason options + free text, destructive confirm button, loading & error handling (`400` policy error shows exact message) | `PATCH /bookings/:id/cancel {reason}` | Required | P0 | Only shown for `confirmed`; past-time bookings technically cancellable by backend but UI should hide cancel once slot has passed (server behaviour is a quirk — see Q-09) |
| `K-05` | Write a review | Star inputs for **Food**, **Ambience**, **Service** (1–5 integer each), optional text (≤2000, counter), overall preview (average), submit; eligibility message when not eligible | `GET /reviews/booking/:bookingId` (state) → `POST /reviews {bookingId, ratings, review}` | Required | P1 | Show eligibility reasons in human language (`ALREADY_REVIEWED`, `PAYMENT_NOT_COMPLETED`, `INELIGIBLE_STATUS`, `NOT_CHECKED_IN`, `VISIT_NOT_CONCLUDED`). Not eligible → explain what unlocks it (e.g., "Available after your visit is checked in at the restaurant") |
| `K-06` | Edit / delete review | Prefilled rating stars + text; "Update review"; "Delete review" destructive confirmation | `PUT /reviews/:reviewId {ratings, review}`, `DELETE /reviews/:reviewId` | Required | P1 | Review id comes from `GET /reviews/booking/:bookingId` (`review._id`) or embedded `booking.review._id`; after delete, booking becomes review-eligible again |

## 8. Favorites (Profile tab stack, also linked from Home/Restaurant)

| ID | Screen | Purpose & key content | API | Auth | Priority | Notes |
|---|---|---|---|---|---|---|
| `F-01` | Favorites list | Saved restaurants with cards (image, name, rating, cuisines, area, cost for two), optimistic remove via heart, tap → `R-01`, empty state with "Explore restaurants" | `GET /users/favorites`, `DELETE /users/favorites/:restaurantId` | Required | P1 | Add/remove also happens in `R-01` via `POST /users/favorites/:restaurantId` / `DELETE`. Store favorite IDs in a Zustand store seeded from `GET /users/favorites`, optimistic update + rollback on error |

## 9. Profile tab (`Profile`)

| ID | Screen | Purpose & key content | API | Auth | Priority | Notes |
|---|---|---|---|---|---|---|
| `P-01` | Profile hub | Avatar, name, email, phone + verification badges (phone verified / not), **loyalty tier card** (tier, points, total bookings, next tier points — display only, no redemption), menu: Edit profile, Favorites, My reviews, Phone verification, Email, Change password, About/Help/Privacy/Terms, Deactivate account, Logout, app version | `GET /users/me` | Required | P0 | Not logged in → this tab shows a sign-in prompt (`P-00`) with login/signup buttons |
| `P-00` | Signed-out profile prompt | "Sign in to see bookings, favorites and profile" + login/signup CTAs | — | Public | P0 | Reuses auth screens |
| `P-02` | Edit profile | Avatar (camera/gallery → upload with progress), full name, email (read-only; change via flow), phone (read-only; change via verification flow) → save | `PATCH /users/me {fullName}`; `PATCH /users/me/avatar` (multipart `avatar`); `GET /users/me` refresh | Required | P0 | **Never send `phone` to `PATCH /users/me`** (Q-07). Avatar needs photo library/camera permission handling |
| `P-03` | Phone verification / change | Same component as `B-04`; shows verified current number, allows new number + OTP | `/users/me/phone/request|verify|resend` | Required | P0 | Blocked by SMS gap (BC-01A). Since change commits only on verify, cancelling leaves old number intact |
| `P-04` | Email change | New email → server emails 8-char token (2 h) → token entry screen ("Paste code from email", auto-uppercase) → verify; shows current email & verified state | `POST /users/me/email/request {email}`, `POST /users/me/email/verify {token}` | Required | P1 | Email link goes to web (`W/web/verify-email`) — token entry in-app is the primary path |
| `P-05` | Change password | Current password, new password (≥6), confirm new password; inline validation; success toast → optionally clear fields | `PUT /users/change-password {currentPassword, newPassword}` | Required | P0 | Client enforces confirm match (server ignores confirm). Existing JWT stays valid |
| `P-06` | My reviews | List of the user's reviews assembled **only** from `GET /bookings/my` entries where `hasReviewed` or `review` is present (published/not deleted), each with restaurant, date, ratings, text, actions edit/delete | `GET /bookings/my` (+ `GET /reviews/booking/:bookingId` for full review if embedded data insufficient; `PUT`/`DELETE /reviews/:reviewId`) | Required | P1 | ⚠️ There is no "my reviews" endpoint; the list is derived from bookings, so reviews on bookings outside the returned set can't appear. Proposal BC-04 adds a proper endpoint. State this honestly in the UI only if needed; no fake entries |
| `P-07` | Deactivate account | Strong warning listing consequences, password confirmation, destructive confirm | `POST /users/me/deactivate {password}`, then clear local session | Required | P1 | On success clear Keychain + query cache + navigate to welcome. ⚠️ Existing JWT remains valid server-side until expiry (Q-08) |
| `P-08` | Logout | Confirm sheet → clear Keychain token, clear user-scoped query cache & stores, disconnect socket, go to welcome | Local only (no backend logout endpoint) | Required | P0 | Explain nothing about server revocation since none exists |

## 10. Informational / static screens

Content is authored/approved by the product owner; these are **not** backed by APIs (same as web static pages: About, Privacy, Terms, Support, Security, Careers). Mobile v1 includes:

| ID | Screen | Content | Priority | Notes |
|---|---|---|---|---|
| `I-01` | About BookMyTable | Brand story, what the app does, version/build info | P1 | Use approved copy from web where applicable; no web scraping at runtime |
| `I-02` | Help & support | FAQ shortlist, contact email/phone (values to be confirmed by owner ❓ — not hard-code unverified contact details; pull from a single `src/config/appConfig.ts` placeholder pending approval) | P1 | Deep links to `mailto:` / `tel:` |
| `I-03` | Privacy Policy | Approved policy text (render in-app or open a hosted URL — URL to be confirmed ❓) | P1 | Do not invent legal text; if copy/URL unavailable, omit from release rather than ship placeholder legalese |
| `I-04` | Terms of Service | Approved terms | P1 | Same as above |

## 11. Notifications — intentionally NOT built in v1

| Web page | Reality | Mobile decision |
|---|---|---|
| Notifications / CustomerNotifications (static arrays), Rewards wallet, Activity feed | No backend endpoints, mock data only | ❌ No fake screens. No notification centre, no push registration, no rewards wallet, no activity feed in Phase 3. Notification history + push is proposal **BC-01** (awaiting approval). Loyalty shown read-only on `P-01` |

---

## 12. Coverage check against web customer pages

| Web route / page | Mobile equivalent | Status |
|---|---|---|
| `/` home hero | `H-01` (native redesign) | ✅ Mapped |
| `/discover` | `E-01`, `E-02`, `E-05` | ✅ Mapped (unsupported filters removed, BC-03) |
| `/search` | `E-01` | ✅ Mapped |
| `/near-me` | `E-01` Nearby mode, `E-04` map (P2) | ✅ Mapped |
| `/top-rated`, `/new-openings` | Home rails + Explore sort/rails from homepage sections | ✅ Mapped via sections (no dedicated backend list endpoints) |
| `/restaurant/:slug` | `R-01`–`R-05` | ✅ Mapped |
| `/restaurant/:slug/book` | `B-01` | ✅ Mapped |
| `/restaurant/:slug/checkout` | `B-02`–`B-05`, `B-07` | ✅ Mapped |
| `/booking-confirmation/:id` | `B-06` | ✅ Mapped |
| `/booking-history` | `K-01`, `K-02` | ✅ Mapped |
| `/favorites` | `F-01` | ✅ Mapped |
| `/profile/*` (bookings, favorites, rewards, activity, notifications, preferences, settings/contact, update password, deactivate) | `P-01`–`P-08`, `K-*`, `F-01` | ✅ Mapped except Rewards wallet, Activity, Notifications (mock on web → excluded) and unsupported preferences |
| Auth pages | `A-01`–`A-06` | ✅ Mapped |
| Info pages | `I-01`–`I-04` | ✅ Partial (pending approved content/URLs) |
| Partner/brand/owner routes inside web | Out of scope | ❌ Not migrated |

Any screen not listed here is either unsupported by the backend or out of scope; see [MOBILE_API_COMPATIBILITY.md](./MOBILE_API_COMPATIBILITY.md).
