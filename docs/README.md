# BookMyTable — Customer Android App · Documentation

Phase 0 (Discovery & Audit) and Phase 1 (Documentation) deliverables for the **BookMyTable Customer Android application** (`BookMyTable_App`).

All content was produced by **read-only inspection** of the two in-scope folders:

| Path | Role |
|---|---|
| `Book-My-Table/Bookmytable-Backend` | Production backend (read-only reference) |
| `Book-My-Table/Bookmytable-Frontend/web` | Production customer web app (read-only reference, design source) |
| `BookMyTable_App` | Target React Native Android project (only place where files are written) |

No file inside `Book-My-Table` was modified. No backend change has been made or is implied — every backend change is isolated in `BACKEND_CHANGE_PROPOSALS.md` and awaits explicit approval.

## Status legend (used in all documents)

| Marker | Meaning |
|---|---|
| ✅ Verified | Confirmed directly in source code (file reference given) |
| ⚠️ Quirk | Exists but has a caveat / limitation / suspected defect found during inspection |
| ❌ Missing | No backend or existing support found in the inspected source |
| 🧭 Proposed | Recommendation / design decision for the mobile app (not yet built) |
| ❓ Unverified | Could not be confirmed from source alone (needs runtime / production check) |

## Document index

| # | Document | Contents |
|---|---|---|
| 1 | [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | Product, scope, current state of both projects, headline findings |
| 2 | [EXISTING_WEB_ARCHITECTURE.md](./EXISTING_WEB_ARCHITECTURE.md) | How the existing backend + web app are built, customer flows, real-time |
| 3 | [BACKEND_API_AUDIT.md](./BACKEND_API_AUDIT.md) | Every customer-relevant endpoint, envelopes, auth, models, quirks |
| 4 | [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) | Exact production design tokens + how they translate to mobile |
| 5 | [MOBILE_SCREEN_INVENTORY.md](./MOBILE_SCREEN_INVENTORY.md) | Complete customer screen inventory mapped to backend support |
| 6 | [MOBILE_NAVIGATION_ARCHITECTURE.md](./MOBILE_NAVIGATION_ARCHITECTURE.md) | Navigation tree, tabs, stacks, modals, deep links, back handling |
| 7 | [MOBILE_API_COMPATIBILITY.md](./MOBILE_API_COMPATIBILITY.md) | Feature-by-feature API compatibility matrix, workarounds, gaps |
| 8 | [BACKEND_CHANGE_PROPOSALS.md](./BACKEND_CHANGE_PROPOSALS.md) | Additive, backward-compatible proposals — **awaiting approval** |
| 9 | [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) | Milestones Phase 2 → 5, test gates, release/distribution plan |
| 10 | [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) | Phase 2 architecture: folder structure, dependencies, state, testing |
| 11 | [ENVIRONMENT_CONFIG.md](./ENVIRONMENT_CONFIG.md) | Build-time environment injection, debug/release rules, what is not configured (D7) |
| 12 | [spikes/razorpay.md](./spikes/razorpay.md) | Limited Razorpay RN 0.89 / New Arch compatibility spike (D3) |
| 13 | [PROJECT_STATUS_REPORT.md](./PROJECT_STATUS_REPORT.md) | Current milestone status report: what is built, verified, fixed, blocked and next gates |
| 14 | [PHASE_0_2_AND_PHASE_3_REPORT.md](./PHASE_0_2_AND_PHASE_3_REPORT.md) | Combined Phase 0 + Phase 1 + Phase 2 report and explanation of upcoming Phase 3 |
| 15 | [DEVELOPMENT_WORKFLOW.md](./DEVELOPMENT_WORKFLOW.md) | Single-Metro workflow, port-conflict resolution, physical-device build/install commands |
| 16 | [RUNTIME_FIXES_REPORT_2026_12_19.md](./RUNTIME_FIXES_REPORT_2026_12_19.md) | 19 Dec fixes: navigation crash, production API config, launcher icon, shared back button, Metro, device verification |
| 17 | [SOCKET_IO_PRODUCTION_INVESTIGATION_2026_12_21.md](./SOCKET_IO_PRODUCTION_INVESTIGATION_2026_12_21.md) | 21 Dec Socket.IO production investigation: tested endpoints/handshake, 404 upgrade result, client/backend comparison, proposed backend fixes awaiting approval |

## Audit snapshot (top findings)

1. ✅ **A mature backend already exists.** Auth (JWT), discovery/search/nearby, availability, atomic table holds, Razorpay order + signature verification + webhook reconciliation, booking lifecycle, cancellation policy, QR check-in, reviews, favorites and profile management are all implemented and are reused as-is by the mobile app.
2. ✅ **The React Native project is already initialized** (RN 0.89.1, React 19.3, New Architecture + Hermes enabled, TypeScript configured) but contains only the template (`App.jsx` renders "hello bhaiyo"). No navigation, no theme, no API layer yet.
3. ⚠️ **Phone verification is mandatory before booking/payment** (`POST /api/booking/hold` and `/api/payments/create-order` return `403 PHONE_VERIFICATION_REQUIRED`). The user-facing OTP verification routes exist (`/api/users/me/phone/request|verify|resend`), **but no SMS gateway is integrated** — `notificationService.sendPhoneOTP` only logs the OTP to the server console (`src/modules/notification/notification.service.js`). This must be resolved before real customers can complete a booking.
4. ❌ **Customer notifications center and push (FCM) have no backend.** The web "Notifications" page is static mock data. Socket.IO only emits live events. Proposal BC-01.
5. ⚠️ **Email verification at signup is not implemented** and `/api/verification/verify-email-otp` has defects (calls a non-existent service function; OTP stored by `email` but looked up by `phone`). Proposal BC-02.
6. ⚠️ **Search filtering is limited**: `/api/discovery/search` supports `q, city, area, cuisine, page, limit` only. Price/rating/sort filters on the web are UI-only/mocked. Proposal BC-03.
7. ❌ **No saved addresses, no user "my reviews" list endpoint, no token refresh/revocation.** Reviews per booking are available (`GET /api/reviews/booking/:bookingId`), and `/api/bookings/my` embeds the populated `review`.
8. ✅ **Design identity is fully extractable** from `Bookmytable-Frontend/web/src/index.css` + `tailwind.config.js` (cream `hsl(30 20% 98%)`, red `hsl(4 82% 48%)`, Inter display type, 1rem radius, soft card shadows).
9. ⚠️ **Android release build is not production-configured yet**: `release` build type is signed with the **debug keystore**, `applicationId` is `com.bookmytable_app`, and the app label is `BookMyTable_App`. Distribution is planned as a signed APK via GitHub Releases (no Play Store).

## Next step

Phase 1 + Phase 2 documents are ready for review. **Before Phase 3 implementation starts**, please review:
- `BACKEND_CHANGE_PROPOSALS.md` (especially BC-01 notifications and the SMS/OTP delivery gap),
- `IMPLEMENTATION_PLAN.md` (dependency choices, notably maps and Razorpay SDK on RN 0.89 / New Architecture).
