# MOBILE_NAVIGATION_ARCHITECTURE

Status: 🧭 Proposed for implementation (Phase 2–3). Screen IDs refer to [MOBILE_SCREEN_INVENTORY.md](./MOBILE_SCREEN_INVENTORY.md).

Library: **React Navigation 7** — `@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs` (with `react-native-screens`, `react-native-gesture-handler`, `react-native-safe-area-context`). Typed with `NativeStackScreenProps` / `CompositeScreenProps`; all route params declared in `src/navigation/types.ts`.

---

## 1. Navigation tree

```
RootNavigator (NavigationContainer — decides Auth vs Main from auth store)
│
├── AuthStack (native stack, headerShown: false)
│   ├── Welcome            (A-01)
│   ├── Login              (A-02)
│   ├── Signup             (A-03)
│   ├── ForgotPassword     (A-04)
│   └── ResetPassword      (A-05)  params: { token?: string }
│
├── MainTabs (bottom tabs: Home · Explore · Bookings · Profile)
│   │
│   ├── HomeTab (native stack)
│   │   ├── Home                  (H-01)
│   │   ├── RestaurantDetail      (R-01)  params: { slug: string; discoveryId?: string }
│   │   ├── RestaurantMenu        (R-02)  params: { slug: string; name: string }
│   │   ├── RestaurantReviews     (R-03)  params: { restaurantId: string; name: string }
│   │   ├── RestaurantInfo        (R-04)  params: { slug: string; branchId?: string; name: string }
│   │   ├── Gallery               (R-05)  params: { images: string[]; index: number }
│   │   └── Booking               (B-01)  params: { slug: string; name: string; coverImage?: string }
│   │
│   ├── ExploreTab (native stack)
│   │   ├── Explore               (E-01)  params: { initialQuery?: string; mode?: "list"|"nearby"|"map" }
│   │   ├── (shared restaurant/booking screens registered in a shared stack group — see §2)
│   │   └── MapBrowse             (E-04)  [P2]
│   │
│   ├── BookingsTab (native stack)
│   │   ├── MyBookings            (K-01)
│   │   ├── BookingDetail         (K-02)  params: { bookingId: string }
│   │   ├── QrPass                (K-03)  params: { bookingId: string }
│   │   └── (review screens live in RootModals)
│   │
│   └── ProfileTab (native stack)
│       ├── Profile               (P-01)   — signed out renders P-00 inline
│       ├── EditProfile           (P-02)
│       ├── PhoneVerification     (P-03)  params: { returnTo?: "checkout" }
│       ├── EmailChange           (P-04)
│       ├── ChangePassword        (P-05)
│       ├── Favorites             (F-01)
│       ├── MyReviews             (P-06)
│       ├── DeactivateAccount     (P-07)
│       ├── About / Help / Privacy / Terms (I-01..I-04)
│       └── (shared restaurant screens for F-01 → R-01)
│
└── RootModals (native stack, presentation: "modal" / "formSheet" / "transparentModal")
    ├── CheckoutReview      (B-03)  params: { slug: string }
    ├── PhoneVerification   (B-04)  [checkout gate variant, returns to B-03]
    ├── PaymentInProgress   (B-05)  params: { bookingId: string; orderId: string; amount: number; currency: string; keyId: string; holdExpiresAt: string }
    ├── BookingSuccess      (B-06)  params: { bookingId: string }
    ├── CancelBookingSheet  (K-04)  params: { bookingId: string; restaurantName: string; date: string; time: string; policyMinutes?: number }
    ├── WriteReview         (K-05)  params: { bookingId: string }
    ├── EditReview          (K-06)  params: { reviewId: string; bookingId: string; initial: ReviewDraft }
    └── LocationPickerSheet (L-01)  [transparentModal]
```

`Booking` (B-01) is reachable from **HomeTab** and **ExploreTab** (and via `R-01` inside either). To avoid duplicate screen registrations and wrong-tab back behaviour, both Home and Explore stacks register the same shared screen components from `src/features/restaurant/` and `src/features/booking/` (helpers, not copies). `R-01` pushed from a rail on Home pops back within Home; pushed from Explore pops within Explore.

---

## 2. Stack composition helpers (no duplication)

```
src/navigation/
  types.ts                 // RootStackParamList, MainTabParamList, HomeStackParamList, ...
  RootNavigator.tsx        // switches AuthStack vs MainTabs + hosts RootModals
  AuthStack.tsx
  MainTabs.tsx
  stacks/
    HomeStack.tsx
    ExploreStack.tsx
    BookingsStack.tsx
    ProfileStack.tsx
  modals/
    RootModals.tsx
  linking.ts               // deep link config
```

Shared screen factories:

- `registerRestaurantScreens(Stack)` adds `RestaurantDetail`, `RestaurantMenu`, `RestaurantReviews`, `RestaurantInfo`, `Gallery` and (optionally) `Booking` — used by Home, Explore and Profile stacks. Param lists are composed with `CompositeScreenProps` so `navigation.navigate("Booking", {...})` is type-safe from any of them.
- Routes that must be openable from any stack **and** from deep links are also mirrored in `RootModals` where a modal presentation matters (checkout, payment, review, cancel sheet, location picker).

---

## 3. Auth gating & session state machine

```
type AuthStatus = "bootstrapping" | "signedOut" | "signedIn";
```

| Phase | Behaviour |
|---|---|
| App launch | `S-00` splash. Read JWT from Keychain (`react-native-keychain`). If present → optimistic `signedIn` with cached user (if any) and fire `GET /users/me` in background. `401`/`403` → purge session → `signedOut`. Network error → stay signed in using cached profile; protected screens show offline/error states. |
| Login / Signup success | Store token in Keychain; set user from response then refresh `GET /users/me`; reset navigation to `MainTabs` (Home tab); connect socket & `join_user(user._id)`; invalidate queries. Do **not** leave AuthStack in the back stack. |
| Logout (`P-08`) | Call `queryClient.clear()` (or remove user-scoped queries), clear stores (favorites, booking draft, recent searches keep if not sensitive), disconnect socket, `Keychain.resetGenericPassword()`, set `signedOut`. |
| Deactivate account (`P-07`) | Same local teardown as logout after `POST /users/me/deactivate` succeeds. |
| 401 from any authenticated request | Global Axios response interceptor triggers `sessionExpired()` once (deduped): clear session, show toast "Your session has expired. Please sign in again.", navigate to AuthStack. Background queries failing with 401 must not trigger a navigation storm. |
| Token lifetime | 7 days, no refresh token (BC-05 deferred). No silent renewal; expiry = sign-in again. |
| Protected screens when signedOut | Main tabs remain browsable for public screens (Home, Explore, Restaurant detail/menu, Reviews, Booking availability). Actions needing auth (favorite, checkout, Bookings tab, Profile actions) present `A-02 Login` as a pushed screen with an `onSuccess` return intent, NOT by tearing down the tabs. Exception: tapping the **Bookings** or **Profile** tab while signed out shows `P-00` inline signed-out prompt and offers Login/Signup pushes. |

Auth-required route guard: a small `useRequireAuth()` hook / `ProtectedAction` wrapper that checks `authStore` and either runs the action or navigates to `Login` with `{ redirect: { screen, params } }` stored in a lightweight intent store (not serialized into navigation state for nested navigators).

`Login` params (all optional, set by the requester):

```
Login: { onSuccessAction?: "return" | "goCheckout" | "openTab"; tab?: keyof MainTabParamList }
```

The intent store (`authIntentStore`) holds: the booking draft (in Zustand) and an optional pending action id; after successful auth the requester effect (or login screen) resumes the flow:

| Trigger | Signed-out behaviour | After login/signup |
|---|---|---|
| Tap **Book a table** on `R-01` | Opens `B-01` (public) | — |
| Tap **Review booking** on `B-01` | Push `Login`; draft stays in booking draft store | Pop back to `B-01` with selections intact; continue to `B-03` |
| Tap **Hold table & pay** on `B-03` while unauthenticated | Not possible — checkout requires auth; route through Login first | Resume `B-03` |
| `403 PHONE_VERIFICATION_REQUIRED` on hold | Open `B-04` Phone verification modal | On verified → auto-return to `B-03`, user taps pay again |
| Tap favorite heart while signedOut | Push `Login` | Resume and apply the favorite toggle |
| Bookings / Profile tab while signedOut | Inline `P-00` | Login → stays on tab, shows content |

---

## 4. Tab bar specification

| Tab | Label | Icon (lucide) | Initial route | Notes |
|---|---|---|---|---|
| 1 | Home | `Home` | `Home` | Tapping active tab while scrolled → scroll to top; while deep in stack → pop to root |
| 2 | Explore | `Search` (or `Compass`) | `Explore` | Focuses search field only on a second tap? Keep simple: pop to Explore root |
| 3 | Bookings | `CalendarCheck` | `MyBookings` | Badge dot when any `payment_pending` hold is active (client-derived, optional) |
| 4 | Profile | `UserRound` | `Profile` | — |

Options: `tabBarHideOnKeyboard: true`, labels always visible, `headerShown: false` on stacks that provide custom headers (every root screen owns its header component for large-title styling), `animation: "none"` or default for tab switches.

Tab bar hidden inside full-screen flows: `Gallery`, `QrPass` (optional immersive; keep visible only when pushed, native stack always covers tab bar), `Booking` (covers tabs → keeps user focused; system back returns).

---

## 5. Screen options & visual navigation

- Native stack defaults: `headerShown: false` for root screens with custom large-title headers; `headerShown: true` with themed header for secondary screens (restaurant menu/reviews/info, edit profile, change password, etc.) using `headerBackButtonDisplayMode: "minimal"` / Android back arrow, `headerShadowVisible: false`, `headerStyle: { backgroundColor: colors.background }`, `headerTintColor: colors.foreground`.
- `contentStyle: { backgroundColor: colors.background }`.
- Modal presentations: `presentation: "modal"` for checkout/review, `"transparentModal"` for bottom sheets (LocationPicker, Cancel sheet) — bottom sheets themselves are `@gorhom/bottom-sheet` overlays so the sheet content can animate and be dismissed by drag; navigation entry is used where a full-screen modal is simpler.
- `animation: "slide_from_right"` (Android default feel) for stack pushes; `"fade"` for auth stack transitions where appropriate; `"slide_from_bottom"` for modals.
- Header buttons: minimum 44×44 hit area, `hitSlop={8}`; favorite/heart in `R-01` header.

---

## 6. Deep links

Scheme: `bookmytable://` (app config; Android intent filters in `AndroidManifest.xml` — implementation detail for Phase 3). Universal/App Links are out of scope because domain ownership is unverified ❓.

| Link / intent | Resolves to | Requires auth / notes |
|---|---|---|
| `bookmytable://restaurant/:slug` | `RestaurantDetail` (in current tabs; if not signed in, still public) | Public. If app cold-starts, mount inside HomeTab (or ExploreTab) then push detail |
| `bookmytable://restaurant/:slug/menu` | `RestaurantMenu` | Public |
| `bookmytable://restaurant/:slug/book` | `Booking` | Browse public; checkout needs auth |
| `bookmytable://booking/:bookingId` | `BookingDetail` | If signedOut → Login then open; if owner mismatch/403 → friendly "Booking unavailable" |
| `bookmytable://booking/:bookingId/qr` | `QrPass` | Requires auth; only for confirmed/checked-in/completed (server enforces) |
| `bookmytable://reset-password?token=...` | `ResetPassword` (AuthStack) | Public. Works signed-out; if signed-in, show it in AuthStack still (reset while logged in is allowed) |
| `bookmytable://explore?q=...&city=...&area=...&cuisine=...` | `Explore` with initial params | Public |
| `bookmytable://verify-email?token=...` | `EmailChange` (verify step prefilled) | Requires auth; if signedOut → Login then resume |
| `bookmytable://profile/...` | `Profile` sub-screens | Auth required |

Web URLs: password-reset and email-change emails currently point to `${WEB_URL}/...` (not mobile). The app cannot intercept those `https` links unless App Links are configured for the web domain (unverified). Primary mobile flow for reset password: deep link `bookmytable://reset-password?token=` **or** paste token manually on `A-05`. Primary flow for email change: paste 8-char token on `P-04`. (See BC-02 / BC-05 for optional backend support of app links.)

Linking config: React Navigation `linking.config` mapping URL patterns to nested screens, with `getStateFromPath` defaults landing on AuthStack when signed out and HomeTab when signed in. Unknown links → Home.

---

## 7. Back / gesture handling

- Android hardware back is handled by React Navigation stacks by default (pops stack → switches to previous tab? React Navigation default on Android: back pops current stack; at tab root, back navigates to the first tab (Home) or exits when on Home root).
- Unsaved-changes guards: `usePreventRemove` (React Navigation 7) on `B-03` after a hold exists (prevent leaving without explicit "Release hold & leave"), on `WriteReview` / `EditReview` with dirty form, on `EditProfile` with dirty fields → confirm sheet "Discard changes?".
- While `PaymentInProgress` (`B-05`) is active, block back gesture/hardware back (`usePreventRemove`) until Razorpay sheet closes and outcome is handled (`verify` success, failure, or released).
- Stripe-like edge swipe not used on Android; predictive back gesture is respected by native stack (do not disable `gestureEnabled` globally).
- After booking success (`B-06`): back should not return to checkout/payment. Use `navigation.reset`/`popTo` so `BookingsTab → BookingDetail` (or Home) is the parent; B-03/B-05 are removed from the stack.
- After login: `AuthStack` is replaced by `MainTabs`; back exits app from Home root.
- Cancel/deactivate/logout: close sheets before resetting navigation.

---

## 8. State-driven navigation rules

| Event | Navigation effect |
|---|---|
| `403 PHONE_VERIFICATION_REQUIRED` (hold or create-order) | Open `PhoneVerification` modal (`returnTo: "checkout"`); after verify re-fetch `/users/me`, close modal, show toast "Phone verified — you can book now" |
| `409 TABLE_UNAVAILABLE` on hold | Close payment overlay, pop to `B-01`, invalidate availability query, show banner "Those tables were just taken. Please choose again." |
| Razorpay `ondismiss` / `payment.failed` (client-side) | Call `POST /booking/release-hold {bookingId}`; clear hold state; return to `B-03` (or `B-01` if hold expired) with message |
| `POST /payments/verify` success with `status === "confirmed"` | Navigate `replace("BookingSuccess", { bookingId })`; invalidate `["bookings"]` and `["booking", bookingId]`; invalidate availability for that restaurant/date |
| `payments/verify` success but `status !== "confirmed"` | Stay on payment screen "Confirming your booking…" and poll `GET /bookings/:id` (3 attempts, 2 s apart; then show `BookingDetail` with pending status & refresh) |
| `payments/verify` failure (signature/network) after Razorpay sheet closed | **Do not** release hold immediately (payment may have succeeded). Show "We're confirming your payment" state; poll `GET /bookings/:id`; if still `payment_pending` offer retry verify (same Razorpay ids) or "Contact support"; eventually hold expires or webhook reconciles |
| Hold countdown reaches zero in `B-05` | Attempt payment only if Razorpay sheet still open? Razorpay sheet handles itself; when it finishes, server reconciliation decides. On dismiss, `release-hold` and inform "Hold expired — please search again" |
| Session 401 | Any screen: session cleared → AuthStack; deep-link/redirect intent lost unless resumable (booking draft in memory survives only while process lives) |
| Socket `booking:confirmed` / `booking:cancelled` for current user | Invalidate `["bookings"]` and `["booking", id]`; if on `BookingDetail`/`QrPass`/`MyBookings`, UI refreshes automatically via Query. No automatic navigation jumps |
| Socket `table:availability_changed` | While `Booking` screen focused for that restaurant/date → invalidate availability query (debounced ~500 ms); selected tables that disappear are unselected with a toast |
| Deep link to protected screen while signedOut | Store pending intent `{type:"deepLink", path}` → push Login → after auth replay navigation |

---

## 9. Socket lifecycle (navigation-aware)

- Single socket manager module (`src/services/socket/socketClient.ts`) created on sign-in/bootstrap, `autoConnect: false` until first listener.
- On `MainTabs` mount (signed-in or browsing): connect, emit `join_user(user._id)` if signed in.
- `Booking` screen: on focus `emit("join_restaurant", slug)`, register listeners; on blur/unmount `emit("leave_restaurant", slug)` and remove listeners (listener cleanup only; socket stays connected).
- `R-01` detail: optional join for availability hints (not required for v1; data refresh on focus is enough).
- AppState: on `background` → optionally `disconnect()` after idle to save battery; on `active` → reconnect + `queryClient.invalidateQueries()` for active user-visible queries (`AppState` listener in `App.tsx` root).
- Reconnect: `reconnectionAttempts: 20`, exponential backoff via default manager; on `connect` re-emit `join_user` and current `join_restaurant`.
- Never derive authoritative state from socket payloads; always invalidate REST queries.

---

## 10. Query invalidation map (React Navigation × TanStack Query)

| Mutation / event | Invalidate query keys |
|---|---|
| Login / signup / logout / deactivate | `queryClient.clear()` on logout/deactivate; on login `["me"]`, `["favorites"]`, `["bookings"]` |
| Favorite add/remove | Optimistic update `["favorites"]`; invalidate `["favorites"]` on settle; `["restaurant", id]` favorite status is derived from favorites store |
| Hold created | `["availability", slug, date, guests]` (after release/expire or confirmed) |
| Hold released / expired | `["availability", slug, date, guests]`, `["bookings"]` |
| Payment verified | `["bookings"]`, `["booking", id]`, `["availability", slug, date, guests]`, `["qr", id]` |
| Booking cancelled | `["bookings"]`, `["booking", id]`, `["qr", id]`, `["availability", …]` |
| Review submitted/updated/deleted | `["booking", bookingId]`, `["review", "booking", bookingId]`, `["reviews", restaurantId]`, `["bookings"]`, `["my-reviews"]` (derived) |
| Phone verified / email verified / profile updated | `["me"]` |
| Socket `table:availability_changed` | `["availability", slug, date, guests]` (only if screen focused) |
| Socket `booking:*` (user room) | `["bookings"]`, `["booking", bookingId]`, `["qr", bookingId]` |

---

## 11. Navigation-related risks

| Risk | Mitigation |
|---|---|
| Duplicate restaurant screens registered in multiple stacks can cause wrong-stack `navigate` | Shared factory + composite typed props; navigation calls always target current stack's route names; modals for cross-stack flows |
| Predictive back / hardware back bypassing guards | `usePreventRemove` on payment & dirty forms; test on Android 14+ predictive back |
| Razorpay activity lifecycle (app backgrounded during checkout) | Handle in `B-05` state machine; on resume re-check `GET /bookings/:id`; never auto-release a possibly-paid hold |
| Deep link into protected screen before auth bootstraps | Buffer pending intent until `AuthStatus !== "bootstrapping"` |
| Socket rooms never left for alias ids (server quirk Q-18) | Always call `join_restaurant`/`leave_restaurant` with the same canonical slug used by `GET /availability/:slug`; treat events as hints |
| Tab state memory growth | `unmountOnBlur` not used globally (keeps scroll/query state); stack `detachInactiveScreens` default; screens lazy-load via `lazy: true` on tabs |
