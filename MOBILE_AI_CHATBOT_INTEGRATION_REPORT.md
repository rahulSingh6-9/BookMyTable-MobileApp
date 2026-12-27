# BookMyTable — Mobile AI Chatbot Integration Report

**Date:** 2026-12-27  
**Status:** IMPLEMENTED, TYPECHECKED & UNIT-TESTED (Live production deploy of Express `/api/ai/*` routes required before device E2E chat works against Vercel)

---

## 1. Existing Architecture Reused (No New Service / No New Key)

```text
BookMyTable_App (React Native 0.89.1 / Hermes)
  → Express Backend Proxy (/api/ai/chat, /api/ai/chat/stream, /api/ai/conversations/:id)
    → Existing FastAPI Recommendation Service (LangGraph / RAG / Gemini)
```

- **No** Gemini API key in mobile code.
- **No** direct mobile-to-Gemini or mobile-to-FastAPI calls.
- **No** new dependencies added.
- **No** files modified outside `BookMyTable_App/` (and no changes needed in `Book-My-Table/`).

---

## 2. Backend Endpoints & Contracts Used

Verified directly against `Book-My-Table/Bookmytable-Backend/src/modules/ai/`:
- `POST /api/ai/chat` — JWT protected, Joi strict `.unknown(false)`, body: `{ message, conversationId?, clientContext?: { city?, area? } }`.
- `POST /api/ai/chat/stream` — JWT protected, `Accept: text/event-stream`, SSE events: `status`, `restaurant`, `token`, `done`, `error`.
- `GET /api/ai/conversations/:id` — JWT protected, owner-verified upstream (helper wired in `ai.api.ts`).
- `DELETE /api/ai/conversations/:id` — JWT protected, owner-verified upstream (helper wired in `ai.api.ts`).
- `GET /api/ai/health` — JWT protected.

**Important live production finding (probed 2026-12-27):**
- `POST /api/ai/chat` → HTTP **`404`** on `https://book-my-table-server-two.vercel.app`
- `POST /api/ai/chat/stream` → HTTP **`404`** on `https://book-my-table-server-two.vercel.app`
- `GET /api/ai/health` → HTTP **`404`** on `https://book-my-table-server-two.vercel.app`

The Express AI proxy files (`chat.service.js`, `chat.controller.js`, `ai.joi.js`, updated `ai.routes.js`) exist locally as uncommitted changes in `Book-My-Table/Bookmytable-Backend/` and have **not yet been deployed to Vercel**.

---

## 3. Files Created / Modified

### Created (`BookMyTable_App/`)
- `src/features/ai/types.ts` — Request/response DTOs, SSE event types, recommendation target resolver, constants & friendly error messages.
- `src/features/ai/sseParser.ts` — Incremental SSE parser (`parseAiSseFrame`, `SseStreamParser`) handling partial chunks, CRLF/LF, multiple frames per read, heartbeats/comments, and malformed JSON.
- `src/features/ai/ai.api.ts` — Authenticated `POST /api/ai/chat`, `GET`/`DELETE /api/ai/conversations/:id`, and React Native / Hermes compatible XHR progressive SSE client for `POST /api/ai/chat/stream` with `token` index deduplication and `AbortSignal` cancellation.
- `src/features/ai/aiChatStore.ts` — In-memory Zustand store scoped strictly per `ownerUserId` (clears on logout/account switch; no chat content saved to AsyncStorage).
- `src/features/ai/components/AiRecommendationCard.tsx` — Native card displaying only backend-provided fields (`name`, `image`, `cuisines`, `average_rating`, `total_reviews`, `cost_for_two`, `area`/`city`, `reason`, `matched_preferences`) with "View details" and "Book a table" actions.
- `src/features/ai/components/ChatMessageBubble.tsx` — User/assistant bubbles, timestamps, failed/retry UI, degraded response notice, recommendation cards, and clickable follow-up suggestion chips.
- `src/features/ai/AiChatScreen.tsx` — Full native chat screen (signed-out gate, suggested prompts empty state, `KeyboardAvoidingView`, safe-area handling, auto-scroll, duplicate-submit guard, stop button, graceful fallback from SSE to `POST /api/ai/chat`, unmount abort cleanup).
- `__tests__/aiChat.test.tsx` — 10 unit/component tests.

### Modified (`BookMyTable_App/`)
- `src/navigation/types.ts` — Added `AiChat: undefined` to `RestaurantStackParamList`.
- `src/navigation/MainTabs.tsx` — Registered `AiChat` in `HomeStack`, `ExploreStack`, and `ProfileStack`.
- `src/features/home/HomeScreen.tsx` — Added native "Ask AI Dining Assistant" entry card beneath the search bar.

### Dependencies Added
- **None.**

---

## 4. SSE Implementation Details & Honest Limitations

- React Native Android/Hermes does not guarantee `ReadableStream` via `fetch().body.getReader()`, so `sendAiChatMessageStream` uses `XMLHttpRequest` progressive `onprogress` reads fed into `SseStreamParser`.
- Handles `status`, `restaurant`, `token`, `done`, and `error` events; deduplicates repeated `token.index` values and duplicate recommendations.
- **Backend streaming limitation:** As previously verified, the current backend SSE `token` events are application-level chunks generated from completed response text — **NOT** genuine provider-side Gemini token streaming.
- **Cancellation limitation:** Tapping Stop aborts the mobile XHR request (client-side cancellation, labeled "Stopped waiting for response on this device") and triggers Express disconnect handling; it does not guarantee Gemini stops generating upstream.
- If the stream transport fails before any token arrives (excluding 400/401/404/429/abort), the screen falls back to `POST /api/ai/chat`.

---

## 5. Booking & Security Guarantees

- **No independent AI booking:** "View details" routes to existing `RestaurantDetail`; "Book a table" routes to existing `BookTable` (enforcing phone verification, availability checks, 10-min backend hold, and Razorpay server-side verification).
- **Identity & Privacy:** Uses existing Bearer JWT via `tokenStore` / `apiClient`. Never sends `user_id`. Switching users or logging out immediately clears `useAiChatStore`. Zero chat content stored in AsyncStorage or logs.

---

## 6. Verification & Exact Results

| Check | Command | Result |
|---|---|---|
| Mobile TypeScript | `npm run typecheck` (`tsc --noEmit`) | **PASS (exit 0, 0 errors)** |
| Mobile AI Jest Tests | `npx jest --runInBand --watchAll=false __tests__/aiChat.test.tsx` | **PASS (10/10 passed, 19.267 s)** |
| Connected Android Device | `adb devices -l` | `10MF68FG300002G` (`V2437`) detected |
| Live Backend AI Routes | HTTPS probes to `book-my-table-server-two.vercel.app` | **HTTP `404`** (not yet deployed on Vercel) |

### Remaining Steps for Live Device E2E
1. Deploy the updated `Book-My-Table/Bookmytable-Backend` (with `/api/ai/chat`, `/api/ai/chat/stream`, `AI_SERVICE_URL`, `AI_INTERNAL_SECRET`) to your hosting environment.
2. Reload the app bundle on `10MF68FG300002G` (`V2437`) and verify live chat, multi-turn context, recommendation cards, and restaurant/booking navigation end-to-end.
