# EXISTING WEB ARCHITECTURE (Read-only Reference)

Sources inspected (all read-only):
- Backend: `Book-My-Table/Bookmytable-Backend/{package.json, server.js, src/app.js, src/routes/api.router.js, src/config/*, src/middleware/*, src/modules/*, src/models/*}`
- Customer web: `Book-My-Table/Bookmytable-Frontend/web/{package.json, vite.config.js, index.html, tailwind.config.js, src/index.css, src/App.jsx, src/lib/api.js, src/services/*, src/context/*, src/store/*, src/pages/*, src/modules/customer/*, src/config/*, .env.example}`

---

## 1. Backend architecture

### 1.1 Runtime & bootstrapping
| Aspect | Detail |
|---|---|
| Language/module | Node.js, ESM (`"type": "module"`), Express `^5.2.1` |
| Entry | `server.js`: creates HTTP server → `initSocket(server)` → `connectDB()` → `listen(env.PORT || 5000)`; also exports a Vercel handler emitting requests into the same server so Socket.IO keeps working serverlessly |
| Express app | `src/app.js`: `trust proxy`, URL-normalisation shim for edge rewrite, permissive CORS (all origins allowed in current code; credentials true; custom headers `x-branch-id`, `x-user-id`, `x-user-roles`, `x-permissions`, `x-scope`), `express.json({limit:'50mb', verify: saves req.rawBody})` (needed for webhook HMAC), `cookieParser`, `/health` + `/api/health`, `/api` (guarded by DB-connection middleware) → `api.router.js`, 404 handler, `errorHandler` |
| Database | MongoDB + Mongoose `^9.6.1`; `src/config/db.js` caches connection |
| Cache / pub-sub | `ioredis` (`src/config/redis.js`) — optional; Socket.IO cross-instance broadcast pub/sub + staff rate limiter fall back gracefully when absent |
| Deployment shape | Standalone (`server.js`) or serverless (Vercel); Dockerfile (`node:20-alpine`, `npm start`); root `docker-compose.yml` runs backend + web (8080) + admin (8081) |
| Env contract | `src/config/env.js` — `PORT, NODE_ENV, MONGO_URI|MONGODB_URI, REDIS_URL|KV_URL, JWT_SECRET, GATEWAY_SECRET, WEB_URL, ADMIN_URL, EMAIL_USER/PASS, CLOUD_NAME/API_KEY/API_SECRET, GOOGLE_CLIENT_ID, GEMINI_API_KEY, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET (fallback key secret), BOOKING_HOLD_DURATION_MINUTES (default 10)` |

### 1.2 Module map (mounted in `src/routes/api.router.js` under `/api`)

| Prefix | Module | Customer-relevant | Notes |
|---|---|---|---|
| `/auth` | `modules/auth` | ✅ | login/web, login/admin, google, signup, forgot/reset password |
| `/verification` | `modules/verification` | ⚠️ | public phone/email OTP send/verify (not bound to a user; defects — see audit) |
| `/users` | `modules/user` | ✅ | profile, avatar, password, phone/email change, deactivate, favorites |
| `/discovery` | `modules/discovery` | ✅ | homepage-sections, search, nearby, cities, areas, `/:id`, `/:id/menu`, reservation limit |
| `/restaurants` | `modules/restaurant` | ✅ public subset | `GET /` all approved, `GET /nearby`; rest is owner/staff |
| `/settings` | `modules/settings` | ✅ GET | `GET /:restaurantId` public → `{openingHours, settings}` |
| `/availability` | `modules/availability` | ✅ | `GET /:branchSlug?date&guests&tableType` |
| `/booking` **and** `/bookings` | `modules/booking` | ✅ | identical router mounted twice (legacy alias): hold, release-hold, my, `/:id`, `/:id/cancel`, `/:id/qr`, check-in verify, status |
| `/payments` | `modules/payments` | ✅ | create-order, verify, razorpay/webhook (+ `/webhook` alias) |
| `/reviews` | `modules/review` | ✅ | restaurant public list, submit/get by booking/update/delete, branch staff list |
| `/menu-categories`, `/menu-items` | menu modules | public GETs used via discovery menu | management routes are protected staff-only |
| `/subscriptions`, `/restaurants/subscriptions` | subscriptions | tenant plan limits | affects booking via `PLAN_LIMIT_EXCEEDED` (403) |
| `/staff`, `/brands`, `/tables`, `/layouts`, `/onboarding`, `/business-workspace`, `/logs`, `/pricing`, `/ai`, `/admin`, `/memberships` | partner/admin | ❌ not customer | not part of the mobile customer app |

### 1.3 Response & error conventions
- Success envelope: `{ success: true, message?, data: ... }` (list/search may add `pagination`, `count`, etc.).
- Error envelope: `{ success: false, message, code?, errors?: [{field,message}] }`; Joi validation failures return `400 { success:false, message:"Validation error", errors:[...] }`.
- Domain-specific codes used by the client: `PHONE_VERIFICATION_REQUIRED` (403), `AUTHENTICATION_REQUIRED` (401), `TABLE_UNAVAILABLE` (409), `PLAN_LIMIT_EXCEEDED` (403), `BOOKING_ACCESS_DENIED` (403), `INELIGIBLE_STATUS` (400), `BOOKING_NOT_FOUND` (404), `PAYMENT_VERIFICATION_FAILED` (400), `PAYMENT_AMOUNT_MISMATCH`, `PAYMENT_CURRENCY_MISMATCH`, `TABLE_UNAVAILABLE_REFUND_PENDING`.
- ⚠️ Not every route sets `code`; some throw plain `Error` → `errorHandler` returns `500` with the message (e.g. duplicate signup email).

### 1.4 Socket.IO (`src/config/socket.js`)
| Direction | Event | Payload / room | Notes |
|---|---|---|---|
| Client → server | `join_restaurant(restaurantId)` | joins `restaurant_<id>` and resolves aliases (branch id ⇄ discovery id ⇄ slug) | used by booking screens |
| Client → server | `leave_restaurant(restaurantId)` | leaves room | |
| Client → server | `join_user(userId)` | joins `user_<userId>` | used after login |
| Server → client | `table:availability_changed` | `{restaurantId, date, time, tableIds, status: "held"\|"available"\|"booked", timestamp}` → room `restaurant_<id>` | invalidate availability query |
| Server → client | `booking:created` | safe booking subset → restaurant room + `user_<userId>` | emitted after hold creation |
| Server → client | `booking:confirmed` | safe booking subset → restaurant room + `user_<userId>` | emitted after payment reconciliation |
| Server → client | `booking:cancelled` | `{bookingId, tableIds, date, time, status:"cancelled"}` → restaurant room + `user_<userId>` | |

⚠️ Socket server does **not** authenticate the handshake (`token` passed by the web client is ignored server-side); rooms are joined by arbitrary id. Treat socket events as hints (refetch via authenticated REST), never as authorization.

### 1.5 Booking + payment lifecycle (authoritative logic — must be preserved)
```
[availability]  GET /api/availability/:branchSlug?date&guests  → tables[] with availableSlots[]
[hold]         POST /api/booking/hold (auth + phone verified)
                 ├ validates branch (branch id | discovery id | slug), settings, plan limits
                 ├ validates each table (branch, isActive), capacity ≥ guests
                 ├ computes price server-side: tablePriceTotal + foodTotal, tax = 5%, grandTotal
                 ├ atomic conflict check (confirmed bookings OR payment_pending/pending with holdExpiresAt > now, overlapping slot+occupancy)
                 ├ creates Booking(status "payment_pending", holdExpiresAt = now + holdMinutes) + TableLock(active) per table
                 ├ creates Razorpay order (amount = max(100, round(grandTotal*100)) paise)
                 ├ creates Payment(status "created"), links razorpayOrderId/paymentId
                 └ emits table:availability_changed("held") + booking:created
               → data { bookingId, orderId, amount(paise), amountDisplay(INR), currency, keyId, holdExpiresAt }
[checkout]     Client opens Razorpay with keyId + orderId + amount
[verify]       POST /api/payments/verify (auth) { bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
                 └ HMAC-SHA256(order_id|payment_id, RAZORPAY_KEY_SECRET) signature check
                 └ reconcilePayment(): idempotent, amount/currency check, expired-hold re-check,
                    confirms booking, creates QR token, marks Payment paid, TableLocks converted,
                    increments usage, sends confirmation email once, emits availability "booked" + booking:confirmed
[webhook]      POST /api/payments/razorpay/webhook (HMAC X-Razorpay-Signature, raw body)
                 handles order.paid / payment.captured / payment.failed; dedupes by event id in WebhookEvent
[dismiss/fail]  Client calls POST /api/booking/release-hold {bookingId} → booking "expired", locks expired, payment "failed", emits "available"
```
Cancellation: `PATCH /api/bookings/:id/cancel {reason}` — owner check, restaurant `cancellationAllowedBeforeMinutes` policy (default 60), sets `cancelled`, expires locks, emits events. QR pass: `GET /api/bookings/:id/qr` (owner, only for non-pending/expired/failed/no_show/cancelled statuses) returns raw token + `checkInState` (`AVAILABLE` from 30 min before to 60 min after scheduled time, `NOT_STARTED`, `CHECKED_IN`, `EXPIRED`).

---

## 2. Customer web frontend architecture

| Aspect | Detail |
|---|---|
| Stack | Vite 6, React 18.3, React Router 6.30, TanStack Query 5, Zustand 5, Axios 1.15, Tailwind 3.4 + shadcn/Radix, lucide-react icons, sonner toasts, framer-motion + GSAP/barba, `socket.io-client`, `qrcode.react` |
| API base | `import.meta.env.VITE_API_URL` (default `http://localhost:5000/api`), timeout 15 s (`src/lib/api.js`) |
| Interceptor | attaches `Authorization: Bearer <localStorage token>`; normalises errors to `Error{message,status,data}`; on 401 clears token & redirects protected pages to `/login`; toasts `PLAN_LIMIT_EXCEEDED` |
| Auth state | `AuthContext` — token in `localStorage`, bootstraps via `GET /users/me`, connects socket, `join_user(user._id)` |
| Favorites | `useFavoritesStore` (Zustand) — optimistic toggle, initialised from `GET /users/favorites`; persisted nothing (re-fetch on load) |
| Location | `useLocationStore` (Zustand + persist `localStorage`) `{city, area, lat, lng, isAutoDetected}`; browser geolocation gives lat/lng only (reverse geocoding is a TODO — city/area are manual) |
| Cart/booking draft | `CartContext` (in-memory) `{cartItems, reservationDetails:{date,time,guests,selectedTables,specialRequests}}` — lost on refresh |
| Routing | `src/App.jsx` — public layout, standalone restaurant layout (`/restaurant/:slug`, `/book`, `/checkout`), protected routes, customer profile routes (`src/modules/customer/routes/customer.routes.jsx`) |
| Styling | HSL CSS variables in `src/index.css`, mapped in `tailwind.config.js`; shadcn `components/ui/*`; light theme by default, `.dark` variables exist but no theme provider is mounted (❓ dark mode effectively unused) |

### 2.1 Customer journeys implemented in web
1. **Home** (`pages/Index.jsx`): cinematic WebGL hero (three.js) + story section, pulling `GET /discovery/homepage-sections` for featured restaurants. (Not directly portable — replaced with a mobile-native home.)
2. **Discover / search** (`pages/Discover.jsx`): `GET /discovery/homepage-sections` (location-filtered) + `GET /discovery/search` when a query/cuisine/city is active; static cuisine chips; **price filters are mocked UI**, min-rating applied client-side only.
3. **Near me / Top rated / New openings** (`NearMe.jsx`, `TopRated.jsx`, `NewOpenings.jsx`): use `GET /discovery/nearby?lat&lng&radius&cuisine&minRating&sort` and homepage sections.
4. **Restaurant detail** (`RestaurantDetail.jsx`): `GET /discovery/:slug`, `GET /discovery/:slug/menu`, public reviews `GET /reviews/restaurant/:id`.
5. **Booking** (`RestaurantBooking.jsx`): `GET /discovery/:slug` + `GET /availability/:slug?date&guests`; filters tables by capacity and `availableSlots.includes(time)`; subscribes to socket room `restaurant_<slug>` and invalidates availability on `table:availability_changed` / `booking:*`; stores selection in `CartContext`.
6. **Checkout** (`RestaurantCheckout.jsx`):
   - step `auth_check` → login required;
   - step `phone_verification` → if user not phone-verified, link to `/profile/settings/contact-verification`;
   - step `review` → summary + payment method → `POST /booking/hold`;
   - opens **`window.Razorpay`** (Checkout.js from `index.html`) with `{key: keyId, amount, currency, order_id, name:"BookMyTable", theme.color:"#e23744", prefill, handler, modal.ondismiss, payment.failed}`;
   - `handler` → `POST /payments/verify` → success screen; `ondismiss` / `payment.failed` → `POST /booking/release-hold`.
7. **Booking confirmation** (`BookingConfirmation.jsx`): `GET /bookings/:id`.
8. **My bookings** (`modules/customer/pages/CustomerBookings.jsx`): `GET /bookings/my`; tabs Upcoming / Pending / Completed / Cancelled; Cancel via `PATCH /bookings/:id/cancel`; QR modal via `GET /bookings/:id/qr` (renders QR of `qr.token`, check-in state messages); review entry point.
9. **Favorites** (`CustomerFavorites.jsx` / `Favorites.jsx`): `GET /users/favorites`, optimistic add/remove.
10. **Profile & settings** (`CustomerLayout`, `CustomerPreferences`, `ContactVerification`, `UpdatePassword`, `DeactivateAccount`): `GET/PATCH /users/me`, avatar upload `PATCH /users/me/avatar` (field `avatar`), `PUT /users/change-password`, phone change (`/users/me/phone/request|verify|resend`), email change (`/users/me/email/request|verify`), `POST /users/me/deactivate {password}`.
11. **Auth pages**: `Login.jsx` (`POST /auth/login/web`), `Signup.jsx` (`POST /auth/signup`, phone required in E.164), `ForgotPassword.jsx` (`POST /auth/forgot-password`), `ResetPassword.jsx` (reads `?token=`; `POST /auth/reset-password`), Google login button (`POST /auth/google` with idToken).
12. **Reviews** (`components/review/*`): submit `POST /reviews {bookingId, ratings:{food,ambience,service}, review}`, edit `PUT /reviews/:reviewId`, delete `DELETE /reviews/:reviewId`, read `GET /reviews/booking/:bookingId`.

### 2.2 Web features that are mock/static (must NOT be copied as if real)
| Page | Reality |
|---|---|
| `pages/Notifications.jsx`, `modules/customer/pages/CustomerNotifications.jsx` | Hard-coded notification arrays; "Mark all read" only local state. **No backend.** |
| `modules/customer/pages/CustomerRewards.jsx` | Rewards/wallet UI is not backed by endpoints (only computed `loyalty` block inside `GET /users/me`). |
| `modules/customer/pages/CustomerActivity.jsx` | Static activity feed. |
| `Discover.jsx` price filters | Comment: "Currently mocked UI, backend doesn't support $ filtering yet". |
| `Discover.jsx` min-rating filter | Client-side filtering of the fetched page only. |
| Home hero / 3D scenes | Desktop WebGL showcase; intentionally not ported 1:1. |

### 2.3 Web-only things the mobile app replaces
- Desktop navbar/footer → mobile bottom tabs + stack headers.
- `localStorage` token → Keychain (`react-native-keychain`).
- Browser geolocation → runtime Android location permission + native location; manual city/area selection always available.
- Razorpay Checkout.js → native Razorpay Android checkout SDK (same backend contract).
- Query-string navigation → typed navigation params + deep links.
- `window.confirm`/toasts → native modal confirmations + in-app toast/snackbar.

## 3. Real-time and offline observations
- Web subscribes to `table:availability_changed`, `booking:confirmed`, `booking:cancelled`, and invalidates TanStack Query caches. The same pattern maps cleanly to React Query `queryClient.invalidateQueries` on mobile.
- Socket.IO reconnection is enabled in web (`reconnectionAttempts: 20`), with resubscribe-on-connect; mobile should mirror this and also refetch on app foreground (`AppState`).
- No service worker / offline cache exists in web; mobile keeps React Query cache in memory + optional AsyncStorage persistence for favourites/last location only.

## 4. Unverified assumptions
- ❓ The production API base URL and Socket URL were not read from `.env.local`; the web code defaults to `http://localhost:5000/api` and has a Vercel fallback (`https://book-my-table-server-two.vercel.app`) in `services/socket.js`.
- ❓ Whether production has `RAZORPAY_KEY_ID/SECRET`, `EMAIL_USER/PASS`, `REDIS_URL`, `GOOGLE_CLIENT_ID` configured — cannot be confirmed from source.
- ❓ Whether the `admin` portal (separate folder) shares any customer session logic — not inspected (admin is out of scope).
