# IMPLEMENTATION_PLAN (Phase 2 Architecture)

Status: 🧭 **Proposed architecture — awaiting review.** Nothing in this plan has been built. It defines how `BookMyTable_App` will be implemented from Milestone 2.1 onward. Screen IDs and flows are in [MOBILE_SCREEN_INVENTORY.md](./MOBILE_SCREEN_INVENTORY.md) and [MOBILE_NAVIGATION_ARCHITECTURE.md](./MOBILE_NAVIGATION_ARCHITECTURE.md); milestones are in [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md).

---

## 1. Architectural principles

1. **TypeScript-first**, strict mode, no `any` in feature code (`unknown` + narrowing at API boundaries).
2. **Feature-first structure**: each business capability owns its screens, hooks, API calls and components; shared UI lives in `src/components/ui`.
3. **Server state ≠ client state**: TanStack Query owns all remote data; Zustand holds only small client/session/draft state. No duplicating server data into stores.
4. **API layer is the single contract boundary**: typed functions per domain, one Axios instance; screens never call Axios directly.
5. **Authoritative backend rules**: prices, eligibility, availability, hold expiry, cancellation policy and QR windows come from the server. Client computations are display-only estimates and are labelled as such.
6. **No fake data, no placeholder features**: mock/static web pages are not ported; missing backend capabilities are surfaced as proposals and omitted or disabled with honest copy.
7. **Reuse existing Android project**: keep the RN 0.89.1 template config, New Architecture + Hermes + edge-to-edge; add only what is needed.
8. **Security by default**: JWT only in Keychain; no secrets in repo; release signing via external properties; cleartext HTTP allowed only in debug builds.
9. **Testable core**: pure functions for mapping/selection/formatting, hooks for data access, thin screens.

---

## 2. Dependencies (proposed — Gate D1)

Versions are **major-range targets**; exact versions must be resolved at install time against RN **0.89.1** / React **19.3.0** / TypeScript **6.0.3** (already in `package.json`). Any library that fails the Milestone 2.2 compatibility spike is replaced before feature work starts.

### 2.1 Runtime dependencies

| Package | Purpose | Notes / risk |
|---|---|---|
| `@react-navigation/native` (7.x), `@react-navigation/native-stack` (7.x), `@react-navigation/bottom-tabs` (7.x) | Navigation | Core; requires `react-native-screens`, `react-native-gesture-handler`, `react-native-safe-area-context` (already present ^5.5.2) |
| `react-native-screens`, `react-native-gesture-handler` | Native navigation & gestures | New Arch compatible versions resolved via RN 0.89 peer ranges |
| `@tanstack/react-query` (5.x) | Server state, caching, retries | Matches web stack |
| `zustand` (5.x) | Client stores (auth session mirror, location, favorites, booking draft, toast) | Matches web stack |
| `axios` (1.x) | HTTP client singleton + interceptors | Matches web stack |
| `react-native-keychain` (10.x) | JWT storage | Biometric/secure storage; must work with New Arch; never store token in AsyncStorage |
| `@react-native-async-storage/async-storage` | Non-sensitive prefs (selected city/area, recent searches, cached profile display fields, app flags) | Never tokens/OTP/payment data |
| `react-hook-form` (7.x) + `zod` (4.x or 3.x pinned to resolver compatibility) + `@hookform/resolvers` | Forms & validation | Zod schemas mirror backend rules; verify resolver/Zod major compatibility at install |
| `socket.io-client` (4.8.x) | Realtime refetch hints | Same major as backend |
| `react-native-qrcode-svg` + `react-native-svg` | QR pass rendering | Pure JS/SVG, low native risk |
| `lucide-react-native` | Icons | Same icon family as web; requires `react-native-svg` |
| `@gorhom/bottom-sheet` (5.x) + `react-native-reanimated` (4.x or 3.x per RN 0.89 template guidance) + `react-native-worklets` (if required by Reanimated 4) | Bottom sheets | Reanimated is the main New Arch version risk — verify with RN 0.89 in spike; fallback: `@gorhom/bottom-sheet` pinned version supported by RN 0.89, or RN `Modal` sheet fallback |
| `@react-native-community/netinfo` | Offline banner, connectivity-aware retries | Standard |
| `date-fns` (4.x) | Date formatting/manipulation | Pure JS; for local `YYYY-MM-DD` handling |
| `react-native-image-picker` (or `react-native-image-crop-picker`) | Avatar selection | Permissions: photo library / camera; keep to gallery first |
| `react-native-linear-gradient` (optional) | Image scrims/gradient overlays | Optional; can be replaced by semi-transparent Views |
| `react-native-razorpay` | Native Razorpay checkout | ⚠️ **Spike required**: New Arch/RN 0.89 build; fallback = small custom native module wrapping `com.razorpay:checkout` Android SDK with `NativeModules` + `TurboModule` interop |
| `react-native-maps` (optional, P2) | Map browse / preview | Requires Google Maps API key in `AndroidManifest.xml`; default decision may be "defer maps" with external Google Maps link (`geo:` / `https://www.google.com/maps/search/?api=1&query=lat,lng`) |
| `react-native-keep-awake` + `@react-native-community/slider` or `react-native-system-setting`-equivalent (optional) | QR pass screen brightness/awake | Screen awake important; brightness boost optional and must restore original value on blur |
| `react-native-haptic-feedback` (optional) | Subtle haptics | Optional, nice-to-have |
| `@shopify/flash-list` (optional) | High-performance lists for Home rails / bookings if FlatList perf is insufficient | Add only if profiling shows need |

Do **not** add: Redux, Apollo/GraphQL, Storybook, Expo modules (bare RN project), FCM (`@react-native-firebase/messaging` — only after BC-01 approval), notification libraries, mock-data libraries.

### 2.2 Dev dependencies

| Package | Purpose |
|---|---|
| `@testing-library/react-native` (13.x) | Component/screen tests; verify peer compatibility with React 19.3 / `react-test-renderer` 19.3 at install |
| `axios-mock-adapter` or `msw` (pick one; `axios-mock-adapter` is lighter) | API test mocking at the HTTP boundary |
| `jest` (existing ^29.6.3), `@types/jest` | Test runner (keep template version) |
| `eslint` (existing ^8.19), `@react-native/eslint-config` 0.89.1, `prettier` 2.8.8 | Existing lint/format setup; add `eslint-plugin-testing-library` optional |
| `@testing-library/jest-native` or built-in matchers (RNTL 13 includes matchers) | Accessibility/state matchers — prefer built-in |
| `typescript` ^6.0.3 (existing) | Type checking |

Scripts to add in `package.json`: `typecheck: "tsc --noEmit"`, `test: "jest"`, `test:watch`, `lint`, `android:release` helper docs, `format`.

---

## 3. Folder structure

```
BookMyTable_App/
├── App.tsx                          # Root component (replaces App.jsx)
├── index.js                         # RN entry (registerComponent)
├── android/ …                       # Existing native project; signing/permissions/branding edits in Phases 2 & 5
├── docs/ …                          # This documentation set
├── __tests__/                       # Smoke tests only (App renders); feature tests co-located
└── src/
    ├── app/
    │   ├── AppProviders.tsx         # SafeArea, GestureHandler, QueryClient, BottomSheet, Toast
    │   ├── queryClient.ts           # QueryClient config + defaults
    │   └── bootstrap.ts             # Restore session, hydrate stores
    ├── config/
    │   ├── env.ts                   # API_URL, SOCKET_URL, APP_ENV (from build config)
    │   └── appConfig.ts             # Brand strings, support contacts, static URLs (approved values only)
    ├── theme/
    │   ├── colors.ts                # Light (+dark prepared) token maps, semantic colors
    │   ├── typography.ts
    │   ├── spacing.ts               # spacing, radius, shadows, layout constants
    │   ├── ThemeProvider.tsx        # React context exposing active theme (light)
    │   └── index.ts
    ├── components/
    │   ├── ui/                      # Button, IconButton, Input, TextField, OtpInput, Card, Badge, Chip,
    │   │                            # Avatar, Divider, Skeleton, EmptyState, ErrorState, Snackbar,
    │   │                            # BottomSheet, ConfirmSheet, ScreenHeader, StickyBottomBar, StarRating,
    │   │                            # RemoteImage, StatusBadge, SegmentedControl, Stepper, LoadingOverlay
    │   └── layout/                  # Screen, ScrollScreen, KeyboardAwareView, OfflineBanner
    ├── navigation/
    │   ├── RootNavigator.tsx
    │   ├── AuthStack.tsx
    │   ├── MainTabs.tsx
    │   ├── stacks/{HomeStack,ExploreStack,BookingsStack,ProfileStack}.tsx
    │   ├── modals/RootModals.tsx
    │   ├── registerRestaurantScreens.tsx
    │   ├── linking.ts
    │   └── types.ts
    ├── services/
    │   ├── http/
    │   │   ├── apiClient.ts         # Axios instance + interceptors
    │   │   ├── ApiError.ts          # Normalized error class + type guards
    │   │   ├── tokenStore.ts        # Keychain read/write/clear + in-memory cache
    │   │   └── sessionEvents.ts     # unauthorized emitter (deduped)
    │   ├── socket/socketClient.ts   # connect/disconnect/listeners/rooms
    │   ├── storage/storage.ts       # AsyncStorage JSON helpers with namespaced keys
    │   └── location/locationService.ts # Permission + getCurrentPosition wrapper
    ├── api/
    │   ├── auth.api.ts
    │   ├── users.api.ts
    │   ├── discovery.api.ts
    │   ├── availability.api.ts
    │   ├── booking.api.ts
    │   ├── payments.api.ts
    │   ├── reviews.api.ts
    │   ├── settings.api.ts
    │   ├── types.ts                 # DTO types (User, DiscoveryRestaurant, Booking, Review, …)
    │   └── queryKeys.ts
    ├── stores/
    │   ├── authStore.ts
    │   ├── locationStore.ts
    │   ├── favoritesStore.ts
    │   ├── bookingDraftStore.ts
    │   └── toastStore.ts
    ├── hooks/
    │   ├── useRequireAuth.ts
    │   ├── useSessionBootstrap.ts
    │   ├── useSocketConnection.ts
    │   ├── useAppStateRefresh.ts
    │   ├── useDebouncedValue.ts
    │   └── (feature hooks live in each feature's hooks/ folder)
    ├── features/
    │   ├── auth/
    │   │   ├── screens/{WelcomeScreen,LoginScreen,SignupScreen,ForgotPasswordScreen,ResetPasswordScreen}.tsx
    │   │   ├── components/…
    │   │   ├── hooks/{useLogin,useSignup,useForgotPassword,useResetPassword}.ts
    │   │   └── schemas.ts
    │   ├── phone-verification/
    │   │   ├── components/PhoneVerificationForm.tsx
    │   │   └── hooks/{useRequestPhoneOtp,useVerifyPhoneOtp,useResendPhoneOtp}.ts
    │   ├── home/
    │   │   ├── screens/HomeScreen.tsx
    │   │   ├── components/{HomeHeader,LocationChip,SectionRail,CuisineChips}.tsx
    │   │   └── hooks/useHomeSections.ts
    │   ├── explore/
    │   │   ├── screens/{ExploreScreen,MapBrowseScreen}.tsx
    │   │   ├── components/{SearchBar,FilterChips,FilterSheet,RestaurantList,NearbyControls,RecentSearches}.tsx
    │   │   ├── hooks/{useRestaurantSearch,useNearbyRestaurants,useInfiniteSearch}.ts
    │   │   └── searchParams.ts      # pure param builder + validation
    │   ├── location/
    │   │   ├── LocationPickerSheet.tsx
    │   │   └── hooks/{useCities,useAreas,useDeviceLocation}.ts
    │   ├── restaurant/
    │   │   ├── screens/{RestaurantDetailScreen,RestaurantMenuScreen,RestaurantReviewsScreen,RestaurantInfoScreen,GalleryScreen}.tsx
    │   │   ├── components/{RestaurantHeader,RatingSummary,ReviewCard,MenuItemRow,HoursTable,MapPreviewCard}.tsx
    │   │   ├── hooks/{useRestaurant,useRestaurantMenu,useRestaurantReviews,useSettings}.ts
    │   │   └── utils.ts             # ids helper: discoveryId / branchId / slug, openNow, price formatting
    │   ├── favorites/
    │   │   ├── screens/FavoritesScreen.tsx
    │   │   └── hooks/{useFavorites,useToggleFavorite}.ts
    │   ├── booking/
    │   │   ├── screens/{BookingScreen,BookingDateStrip,BookingSummaryBar}.tsx
    │   │   ├── components/{GuestStepper,SlotGrid,TableCard,TableSelectionSummary}.tsx
    │   │   ├── hooks/{useAvailability,useAvailabilitySocket,useBookingDraft}.ts
    │   │   ├── bookingRules.ts      # pure selection/capacity/slot rules + estimate
    │   │   └── schemas.ts
    │   ├── checkout/
    │   │   ├── screens/{CheckoutReviewScreen,PaymentOverlay,BookingSuccessScreen,BookingFailedScreen}.tsx
    │   │   ├── hooks/{useCreateHold,useReleaseHold,useVerifyPayment,useRazorpayCheckout}.ts
    │   │   ├── paymentFlow.ts       # pure state machine transitions
    │   │   └── razorpay.ts          # native wrapper/isolation (fallback module plugs in here)
    │   ├── bookings/
    │   │   ├── screens/{MyBookingsScreen,BookingDetailScreen,QrPassScreen}.tsx
    │   │   ├── components/{BookingCard,StatusBanner,CancelBookingSheet,PriceBreakdown}.tsx
    │   │   ├── hooks/{useMyBookings,useBooking,useCancelBooking,useBookingQr,useMyBookingsSocket}.ts
    │   │   └── bookingStatus.ts     # pure grouping + labels + action gating
    │   ├── reviews/
    │   │   ├── screens/{WriteReviewScreen,EditReviewScreen,MyReviewsScreen}.tsx
    │   │   ├── components/{StarRatingInput,ReviewSummary}.tsx
    │   │   ├── hooks/{useBookingReview,useSubmitReview,useUpdateReview,useDeleteReview,useMyReviewsDerived}.ts
    │   │   └── eligibility.ts       # reason → copy mapping
    │   ├── profile/
    │   │   ├── screens/{ProfileScreen,EditProfileScreen,EmailChangeScreen,ChangePasswordScreen,DeactivateAccountScreen}.tsx
    │   │   ├── components/{ProfileHeader,LoyaltyCard,SettingsRow}.tsx
    │   │   └── hooks/{useMe,useUpdateProfile,useUploadAvatar,useChangePassword,useEmailChange,useDeactivate}.ts
    │   └── info/
    │       ├── screens/{AboutScreen,HelpScreen,PrivacyScreen,TermsScreen}.tsx
    │       └── content.ts           # approved static copy (gate D8)
    └── utils/
        ├── format.ts                # currency ₹ Indian grouping, date/time from YYYY-MM-DD + HH:mm, distances
        ├── dates.ts                 # local YYYY-MM-DD helpers, timezone-safe scheduling
        ├── phone.ts                 # +91 input ↔ E.164
        ├── validation.ts            # shared Zod primitives
        ├── retry.ts
        └── test-utils/              # render helpers, query wrapper, fixtures (used only in tests)
```

Rules: feature folders may import from `src/{components,theme,services,api,stores,hooks,utils,config}` and from other features **only** via their public `index.ts` (e.g., `favorites`' `useToggleFavorite` used by restaurant detail). Screens compose hooks/components; no direct `apiClient` usage inside screens.

---

## 4. Configuration & build flavours

- `src/config/env.ts` exports `{ API_URL, SOCKET_URL, APP_ENV }`. Values come from native build config injected as `BuildConfig` fields (via `build.gradle` `buildConfigField` from gradle properties or CI env) read through a tiny native module or `react-native-config`-equivalent — **decision**: simplest is `react-native-config` (`.env` files git-ignored, `.env.example` committed) or a custom `BuildConfigModule` (no extra native dependency, gradle properties only). 🧭 Recommend gradle `buildConfigField` + tiny `NativeModules.PlatformConstants`/custom module to avoid another native dependency; final choice in Milestone 2.1.
- `API_URL` includes `/api` (e.g., `https://<host>/api`); `SOCKET_URL` is the origin (`https://<host>`) with no `/api`.
- Flavours: debug (dev/staging URL) and release (production URL); never default a release build to `http://localhost`.
- Default timeout 15 s (matches web); upload requests 60 s.
- No secret values in `src/config` — Razorpay `keyId` is returned by `POST /booking/hold` at runtime; maps key lives in `AndroidManifest.xml` via gradle placeholder from local `key.properties`/CI secret.

---

## 5. Theme layer

- `colors.ts` exports `lightColors` and `darkColors` objects with semantic keys (`background, foreground, card, cardForeground, primary, primaryForeground, secondary, secondaryForeground, muted, mutedForeground, accent, accentForeground, destructive, destructiveForeground, border, input, ring, overlay, glassBg, glassBorder, success, warning, warningBg, info, infoBg, star, skeletonHighlight, dangerTextOnTint`). Components consume `useTheme()`; no raw hex in components.
- `spacing.ts`: `spacing = {1:4,2:8,3:12,4:16,5:20,6:24,8:32,10:40,12:48,16:64}`, `radius = {sm:8, md:12, lg:16, xl:24, full:999}`, `touch = {min:48}`, `layout = {screenPadding:20, tabBarHeight:64}`, shadow presets.
- `typography.ts`: text style presets (`displayHero, h1, h2, h3, title, body, bodyMedium, label, caption, overline, button, price`) using `Inter` (+ `Newsreader` for editorial accents if font assets added — 🧭 decision: bundle font files locally rather than relying on network fonts; include only weights 400/500/600/700 for Inter, and 500/600 for the serif to limit APK size).
- Status/navigation bar: light background with dark icons via `react-native` `StatusBar` + edge-to-edge insets handled per screen.

---

## 6. API layer

### 6.1 `apiClient`
- `axios.create({ baseURL: API_URL, timeout: 15000, headers: { Accept: "application/json", "Content-Type": "application/json" } })`.
- Request interceptor: attach `Authorization: Bearer <token>` from `tokenStore` memory cache (never from AsyncStorage).
- Response interceptor success path:
  - If response body is an object with `success === false` → reject with `ApiError` (covers `release-hold` 200-as-false).
  - Else return `response` (typed helpers extract `data`).
- Response interceptor error path: normalise to `ApiError`:
  ```ts
  class ApiError extends Error {
    status: number;          // HTTP status, 0 for network/timeout
    code?: string;           // backend code (or "NETWORK_ERROR" / "TIMEOUT")
    fieldErrors?: { field: string; message: string }[];
    retryAfterSeconds?: number;
  }
  ```
  - Network/timeout → `status: 0, code: "NETWORK_ERROR" | "TIMEOUT"`.
  - 401 on authenticated request → emit `sessionExpired` (single-flight) unless request is `/auth/login/web`, `/auth/signup`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/verify-reset-token`.
  - 503 `DATABASE_UNAVAILABLE` → mapped to a friendly "Service temporarily unavailable" variant.
- Typed helpers: `get<T>(url, config)`, `post<T>(url, body, config)`, `patch`, `put`, `delete`, `getPage<T>` for `{data, pagination}`.

### 6.2 Endpoint modules (1:1 with `BACKEND_API_AUDIT.md`)

| Module | Functions |
|---|---|
| `auth.api.ts` | `loginWeb`, `signup`, `googleLogin`, `forgotPassword`, `resetPassword`, `verifyResetToken` |
| `users.api.ts` | `getMe`, `updateProfile({fullName})`, `uploadAvatar(uri, type, name)` → multipart field `avatar`, `changePassword`, `requestPhoneChange(phone)`, `verifyPhoneChange(otp)`, `resendPhoneOtp`, `requestEmailChange(email)`, `verifyEmailChange(token)`, `deactivateAccount(password)`, `getFavorites`, `addFavorite(restaurantId)`, `removeFavorite(restaurantId)` |
| `discovery.api.ts` | `getHomepageSections(params)`, `searchRestaurants(params)` (returns `{items, pagination}`), `getNearbyRestaurants(params)`, `getCities`, `getAreas(city)`, `getRestaurant(idOrSlug)`, `getRestaurantMenu(idOrSlug)` |
| `settings.api.ts` | `getSettings(branchId)` (fallback only) |
| `availability.api.ts` | `getAvailability(branchSlug, {date, guests, tableType?})` |
| `booking.api.ts` | `createHold(payload)`, `releaseHold(bookingId)`, `getMyBookings`, `getBooking(id)`, `cancelBooking(id, reason?)`, `getBookingQr(id)` |
| `payments.api.ts` | `verifyPayment({bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature})` (webhook & create-order not used by mobile) |
| `reviews.api.ts` | `getRestaurantReviews(branchId, {page, limit, sort})`, `getBookingReview(bookingId)`, `submitReview(payload)`, `updateReview(reviewId, payload)`, `deleteReview(reviewId)` |

Response DTOs are declared in `api/types.ts` from the audit's verified fields; fields not guaranteed by the backend are optional. No runtime schema validation library for responses in v1 (types + defensive rendering); can add Zod parsing selectively later.

### 6.3 Query keys (`api/queryKeys.ts`)

```ts
export const qk = {
  me: () => ["me"] as const,
  homeSections: (p: HomeParams) => ["discovery", "home", p] as const,
  search: (p: SearchParams) => ["discovery", "search", p] as const,
  nearby: (p: NearbyParams) => ["discovery", "nearby", p] as const,
  cities: () => ["discovery", "cities"] as const,
  areas: (city: string) => ["discovery", "areas", city] as const,
  restaurant: (slug: string) => ["restaurant", slug] as const,
  menu: (slug: string) => ["restaurant", slug, "menu"] as const,
  restaurantReviews: (branchId: string, sort: string) => ["restaurant", branchId, "reviews", sort] as const,
  favorites: () => ["favorites"] as const,
  availability: (slug: string, date: string, guests: number, tableType?: string) =>
    ["availability", slug, date, guests, tableType ?? "all"] as const,
  bookings: () => ["bookings"] as const,
  booking: (id: string) => ["booking", id] as const,
  bookingQr: (id: string) => ["booking", id, "qr"] as const,
  bookingReview: (bookingId: string) => ["review", "booking", bookingId] as const,
};
```
Invalidation map is in `MOBILE_NAVIGATION_ARCHITECTURE.md` §10.

### 6.4 Query client defaults
- Queries: `staleTime` per resource (lists 60 s; cities/areas/menu/settings 5 min; restaurant 2 min; bookings/me/qr 0), `gcTime` 10 min, `retry` = 1 for GET (skip if `ApiError.status` in 400–499), `refetchOnWindowFocus` not applicable on RN — replaced by `AppState` active refresh hook, `refetchOnReconnect: true`.
- Mutations: `retry: 0`, explicit invalidation in `onSuccess`; optimistic updates only for favorite toggle (with rollback) and booking cancel/review delete (invalidate-on-settle).

---

## 7. State stores (Zustand)

| Store | Shape | Persistence | Notes |
|---|---|---|---|
| `authStore` | `{status: "bootstrapping"\|"signedOut"\|"signedIn", user: UserProfile \| null, setSession, clearSession, updateUser}` | None in AsyncStorage for token; optional non-sensitive `profileSnapshot` cache (name, email, avatar only) | Token lives in Keychain via `tokenStore`; store holds only in-memory token mirror/existence |
| `locationStore` | `{city?: string, area?: string, lat?: number, lng?: number, source: "gps"\|"manual"\|null, setManual, setGps, clear}` | AsyncStorage key `bmt.location.v1` | Never stores address strings beyond city/area |
| `favoritesStore` | `{ids: Set<string>, hydrated: boolean, toggleOptimistic(id), replaceAll(ids)}` | None (server is source via `GET /users/favorites`) | Seeded on sign-in / Favorites query; reset on logout |
| `bookingDraftStore` | `{restaurantSlug, restaurantName, date, guests, time, selectedTables: SelectedTable[], specialRequests}` + actions | In-memory only (cleared on success/logout); optional non-sensitive persist considered if app-kill recovery needed | Selection invalidation when availability changes |
| `toastStore` | `{toasts: Toast[], show(type, message), dismiss(id)}` | None | Rendered by global `ToastHost` above tabs |

Rule: if data exists on the server, it is **not** stored in Zustand — only IDs, drafts and session metadata.

---

## 8. Auth & secure storage

- `tokenStore`: `saveToken(token)` → `Keychain.setGenericPassword("bmt_token", token, {service: "com.bookmytable.app.auth", accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK})`; `getToken()` caches in memory; `clearToken()` → `resetGenericPassword`. Mirrors web's `localStorage` behavior with OS-backed storage.
- Keychain storage failure → treat as not signed in and show a clear error on login ("Couldn't save your session securely on this device").
- Boot flow (`useSessionBootstrap`): read token → if none → `signedOut`; if token → `signedIn` optimistically (cached profile snapshot), call `GET /users/me`; on 401 → clear session; on network error → keep cached profile and let screens show offline states. If no cached profile and network fails → show a retry screen (still bootstrapping-failed state, not signed out).
- No biometric lock in v1 (optional future).
- Logout/deactivate: `queryClient.clear()`, reset stores, `socket.disconnect()`, `clearToken()`, set `signedOut`.

---

## 9. Forms & validation (Zod + React Hook Form)

| Form | Schema rules (client mirror) |
|---|---|
| Login | `email` valid email (trim/lowercase); `password` required min 6 |
| Signup | `name` 2–50; `email` valid; `password` 6–50; `phoneLocal` exactly 10 digits (becomes `phone: "+91"+digits`); optional terms checkbox (copy approved by owner) |
| Forgot password | `email` valid |
| Reset password | `newPassword` min 6 max 50; `confirmPassword === newPassword`; `token` non-empty |
| Phone request | `phoneLocal` 10 digits → E.164 `+91...` |
| OTP verify | `otp` exactly 6 digits |
| Email change | `email` valid, ≠ current email; token `^[A-Za-z0-9]{8}$` uppercase-normalized |
| Change password | `currentPassword` required; `newPassword` min 6; `confirm` matches |
| Edit profile | `fullName` 2–50 (trimmed) |
| Booking review | `ratings.food/ambience/service` integers 1–5; `review` optional max 2000 |
| Cancel booking | `reason` optional max ~200 |
| Deactivate | `password` required |
| Booking special requests | optional max ~500 (backend stores string; keep UI bounded) |
| Table type / search inputs | free text bounded (e.g., 80 chars) |

Server validation errors (`errors[{field,message}]`) are mapped onto RHF `setError(field, {message})` when fields match; otherwise shown as toast/inline form error.

---

## 10. Booking & payment flow implementation notes (critical path)

### 10.1 Pure rules (`bookingRules.ts`)
- `isTableSelectable(table, guests, selectedTime)`: `table.status !== "reserved"`/inactive AND `table.capacity >= guests` AND `selectedTime != null` AND `table.availableSlots.includes(selectedTime)`; note: tables with `availableSlots.length === 0` are disabled.
- Selection model: multiple tables allowed to satisfy large parties; toggling off; total capacity = Σ `capacity`; "Continue" enabled when `selected.length > 0 && totalCapacity >= guests`.
- When date/guests/time/tableType changes → clear selections; when availability refetch returns, prune selected tables whose `availableSlots` no longer include selected time (toast "A selected table is no longer available").
- `estimate(tablePriceTotal)`: displays table subtotal and `tax = round(5% * subtotal)` with label "Taxes (5%)"; total labelled **"Estimated total — final amount confirmed at payment"**. After hold response, show server `amountDisplay`.

### 10.2 Hold payload builder
```ts
{
  restaurantId: slug,                     // backend resolves slug/branch/discovery id
  tables: selectedTables.map(t => ({
    tableId: t.id, tableName: t.name, tableType: t.type,
    tablePrice: t.price, sectionLabel: t.sectionLabel, floorLabel: t.floorLabel,
  })),
  date: "YYYY-MM-DD", time: "HH:mm", guests: number,
  cartItems: [], specialRequests: specialRequests?.trim() || undefined,
  paymentMethod: "upi",                   // display hint only; backend always creates Razorpay order
}
```
Server ignores client-supplied price fields for computation — sending them is for readability only; totals must come from hold response.

### 10.3 Payment flow state machine (`paymentFlow.ts`)
States: `idle → creatingHold → launchingCheckout → verifying → confirmed | verifyingInDoubt | failed | released`.
- `creatingHold`: disable CTA; on error map `PHONE_VERIFICATION_REQUIRED` / `TABLE_UNAVAILABLE` / `PLAN_LIMIT_EXCEEDED` / generic.
- `launchingCheckout`: call `razorpay.openCheckout({ keyId, orderId, amount (paise), currency, name: "BookMyTable", description: "<restaurant> · <date> <HH:mm> · <guests> guests", prefill: { name, email, contact }, theme: { color: "#e23744" } })`. Exact option names depend on SDK version (spike documents them); the wrapper `razorpay.ts` isolates it so the fallback native module has the same TS interface:
  ```ts
  type RazorpayResult = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
  openCheckout(opts: RazorpayOptions): Promise<RazorpayResult>; // rejects with {code, description} on cancel/failure
  ```
- On success → `verifying`: `POST /payments/verify {bookingId, razorpay_order_id, razorpay_payment_id, razorpay_signature}`.
  - Success → invalidate → navigate `replace("BookingSuccess")`.
  - Signature failure `400 PAYMENT_VERIFICATION_FAILED` → treat as **failed payment attempt, not confirmed**; poll `GET /bookings/:id` once; if still `payment_pending`, show failure with "Try payment again" (rebook path: release hold then return to booking) — never claim success.
  - Network/5xx during verify → `verifyingInDoubt`: poll `GET /bookings/:id` (2 s interval, ~5 attempts) until `confirmed` → success; if still pending → show "We're still confirming your payment" with "Refresh status" and "Contact support"; do not release hold automatically.
- On checkout dismiss/failure → `released`: `POST /booking/release-hold {bookingId}` (best-effort; ignore `success:false`), invalidate availability/bookings, return to `B-03` with toast ("Payment cancelled — your tables were released").
- Hold countdown ticks from `holdExpiresAt`; when it reaches zero while checkout sheet still open nothing is forced client-side (Razorpay owns the sheet); after it returns, normal verify/reconcile applies (server rejects late payments with refund-pending handling via `TABLE_UNAVAILABLE_REFUND_PENDING` — surface as "Payment received after hold expired; refund is being processed").

### 10.4 Android back / lifecycle
- Prevent remove while `B-05` active; on `AppState` background→active during checkout, re-check booking status once (helps when Razorpay activity resumes without callback).
- Ensure Razorpay `CheckoutActivity` result is delivered even after process death only if SDK supports it (spike to confirm; otherwise documented limitation: if OS kills app during payment, webhook still reconciles and booking appears in My Bookings after relaunch).

---

## 11. Socket manager

```ts
createSocket(SOCKET_URL) with autoConnect:false, transports:["websocket","polling"], reconnection:true, reconnectionAttempts:20
connect(token?) → io(SOCKET_URL, { auth: { token } }) // token optional; server ignores today
joinUser(userId) → emit("join_user", userId)
joinRestaurant(slug|id) → emit("join_restaurant", id)
leaveRestaurant(slug|id) → emit("leave_restaurant", id)
on(event, handler) / off(event, handler) — typed event map
```
Hooks: `useSocketConnection` (connect on signed-in / app active, disconnect on logout), `useAvailabilitySocket(slug, date, guests, enabled)` (join on focus, leave on blur, debounce invalidate), `useMyBookingsSocket(userId)` (invalidate bookings on `booking:*`). All handlers refetch via Query; no direct state writes from socket payloads.

---

## 12. Location, maps & external intents

- `locationService.getCurrentPosition()` wraps `PermissionsAndroid` (`ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION`) + `Geolocation.getCurrentPosition` with timeout ~10 s and clear reasons for denial/disabled GPS.
- Manual city/area picker is always available and does not require location permission. GPS gives `lat/lng`; city/area remain whatever the user last picked until a reverse-geocoding capability exists (web has same limitation — no reverse geocoding). UI copy: "Showing results near you" for GPS-driven nearby requests regardless of selected city.
- Android manifest permissions: `INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`; optional `CAMERA` only if avatar camera capture is included (gallery-only avoids camera permission). Photo library via image picker may require `READ_MEDIA_IMAGES` on Android 13+ (picker handles system photo picker on modern versions).
- External links: directions via `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>` or `geo:` intent; phone via `tel:`; email via `mailto:` (all wrapped in `Linking.canOpenURL/openURL` with fallbacks).

---

## 13. Error handling, offline & UX standards

- `getErrorMessage(error)`: mapped `code` → friendly message table (`PHONE_VERIFICATION_REQUIRED`, `TABLE_UNAVAILABLE`, `PLAN_LIMIT_EXCEEDED`, `INELIGIBLE_STATUS`, `PAYMENT_VERIFICATION_FAILED`, `DATABASE_UNAVAILABLE`, `OTP_DISPATCH_FAILED`, `RATE_LIMITED`, review eligibility codes, `ALREADY_REVIEWED`, `BOOKING_ACCESS_DENIED`, `REVIEW_NOT_FOUND`, etc.); else `error.message` from backend if present and non-generic; else generic fallback ("Something went wrong. Please try again.").
- Screens return one of: `loading` (skeleton), `error` (ErrorState with retry), `empty`, `content`. Implemented via a small `QueryStateView` helper to keep consistency.
- Offline detection via NetInfo → `OfflineBanner` at top of every screen stack; mutations blocked with toast "You're offline. Check your connection and try again."; queries serve cached data where present and show error state otherwise.
- Toasts never replace inline errors on forms or destructive confirmations.
- No sensitive data in logs: a tiny `logger` wrapper disabled in release (`if (__DEV__)`), and Axios error logging redacts tokens/headers.

---

## 14. Testing strategy

| Layer | Tool | What |
|---|---|---|
| Pure unit | Jest | `bookingRules`, `bookingStatus` grouping, `searchParams` builder, `format`/`dates`/`phone`, `paymentFlow` reducer, `eligibility` copy mapping, `apiClient` error normalisation (with `axios-mock-adapter`), API modules URL/body shape assertions |
| Hooks | Jest + RNTL `renderHook` | Query hooks with mocked axios + fresh QueryClient (`retry:false`); optimistic favorite toggle & rollback; debounced search |
| Components / screens | RNTL + `renderWithProviders` (theme + QueryClient + navigation wrapper where needed) | Login/Signup validation & error mapping; OTP input behaviour; Booking table selection & capacity logic; QR pass states; Booking card badges; empty/error states |
| Integration (mocked HTTP) | RNTL | Checkout flow: hold → razorpay mock resolve → verify → success navigation; dismiss → release-hold called; 409 bounce |
| E2E smoke | Maestro (recommended; YAML flows) | Against staging: login → browse → book → (staging/test payment) → My Bookings → QR; cancel; review if staging data supports |
| Manual QA | Checklist in roadmap | Physical device regression, accessibility, offline, upgrade |

Test utilities in `src/utils/test-utils/`: `createTestQueryClient()`, `renderWithProviders(ui)`, `fixtures/` (typed sample User, DiscoveryRestaurant, Booking, Review, AvailabilityResponse, HoldResponse in the backend's verified shapes).

Mocks: `jest.setup.js` mocks `react-native-keychain`, `@react-native-async-storage/async-storage`, `@react-native-community/netinfo`, `react-native-razorpay` (TS interface), `react-native-svg`/QR (light stub), `react-native-reanimated` (per its testing guide). Transform ignore patterns updated per RN 0.89 template + added ESM packages.

---

## 15. Quality, conventions & Android specifics

- ESLint (existing config) + Prettier defaults; import order via simple convention (external → internal → relative), no default exports except screens? 🧭 Rule: **named exports everywhere** (easier refactors/tests), except `App.tsx` default required by `index.js`.
- Naming: components `PascalCase.tsx`; hooks `useThing.ts`; API modules `*.api.ts`; pure logic `camelCase.ts`; screens suffixed `Screen`; route names PascalCase.
- Strict TS: `"strict": true`, `noUncheckedIndexedAccess` optional; path alias `@/*`.
- Android config edits (Phase 2 + 5): app label/branding, permissions, `usesCleartextTraffic=false` with debug-only network security config (RN debug uses Metro at `10.0.2.2`/localhost over http — handle via `src/debug/AndroidManifest.xml` or network security config permitting cleartext only in debug), `release` signing config from `key.properties`, `versionCode/versionName` bump process, ProGuard rules for Razorpay/SVG/socket if minification enabled (validate in release smoke test).
- Keep `applicationId com.bookmytable_app` unchanged until owner approves final ID (changing after publishing creates a new app).
- Git hygiene: `.gitignore` already ignores `*.keystore` (except debug), `build/`, `node_modules/` — add `android/key.properties`, `android/app/google-services.json` (if added later), `.env*` (keep `.env.example`), `*.apk`/`*.aab`, `docs/spikes` scratch if needed. Never commit keystore, passwords, API keys, tokens.
- CI (location/repo to confirm — Gate D6): GitHub Actions workflow on PR/push running `npm ci`, `npm run typecheck`, `npm run lint`, `npm test -- --ci`; later a tag-triggered release job producing signed APK using repository secrets and attaching it to a GitHub Release.

---

## 16. Build order for Phase 2 (detailed checklist)

1. **2.1**: `tsconfig` strict + alias; convert `App.jsx`→`App.tsx`; delete stale `__tests__/App.test.tsx`; branding label; env plumbing; lint/format scripts. ✅ typecheck/lint/test.
2. **2.2**: install dependencies in small batches verifying Android build after each (navigation batch → data batch → UI batch → native batch: keychain, svg, netinfo, image-picker, razorpay, reanimated/bottom-sheet). Run Razorpay + Reanimated + bottom-sheet spike in **release** build too. Write `docs/spikes/razorpay.md`. Add signing skeleton.
3. **2.3**: theme + primitives + demo screen; navigation skeleton with tabs & placeholder stacks; providers; offline banner shell; toast host.
4. **2.4**: `apiClient` + `tokenStore` + `ApiError` + unit tests; query client + keys; stores; auth API + hooks + `A-01`–`A-05`; `P-00`/`P-01` minimal; session bootstrap; logout; socket manager; testing infra & CI workflow.
5. **Phase 2 exit review** → proceed to Milestone 3.1.

---

## 17. Open items needing your confirmation before/at Phase 2 start

| # | Question | Default if no preference |
|---|---|---|
| 1 | Approve dependency set (§2) incl. bottom-sheet/Reanimated and image picker choice | Proceed as listed; fall back if spike fails |
| 2 | Maps: Google Maps key now (P2 map view) or defer maps to links only? | Defer maps (`E-04` P2); ship "Open in Google Maps" + address |
| 3 | Google Sign-In now or defer `A-06`? | Defer until backend/Google OAuth confirmation |
| 4 | Final `applicationId` / label / launcher icon assets and GitHub repo + Releases owner for Phase 5 | Keep `com.bookmytable_app` for dev; finalize in Phase 5 gate D6; label becomes `BookMyTable` |
| 5 | Staging/production API base URL and test Razorpay keys for Milestone 2.4/3.3 | Required before 2.4; cannot be guessed |
| 6 | Static copy/URLs for About/Help/Privacy/Terms | Omit those screens from v1 if not supplied (D8) |
| 7 | Bundle fonts locally (Inter + optional serif) vs system font initially | Bundle Inter (400/500/600/700); serif optional |
| 8 | CI/GitHub Actions repo access | Add workflow files; you enable Actions/secrets |
