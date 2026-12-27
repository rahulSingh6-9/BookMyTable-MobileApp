# DESIGN_SYSTEM

Status: **Phase 1 specification** (🧭 proposed for implementation; tokens and brand identity are ✅ verified from the production web app and preserved).

Sources (read-only): `Book-My-Table/Bookmytable-Frontend/web/src/index.css`, `tailwind.config.js`, `src/config/brand.js`, `src/components/ui/*`, `src/index.html` (Razorpay theme), customer pages.

Goal: keep the **BookMyTable brand identity** (warm cream canvas, signal red primary, deep ink text, editorial serif accents, generous 16 px-radius cards, soft layered shadows) while redesigning interaction patterns for **native Android** (bottom tabs, bottom sheets, stacked cards, large touch targets, native transitions). This is a native translation — **not** a shrunken desktop website.

---

## 1. Brand foundation

| Element | Value | Status |
|---|---|---|
| Brand name | `BookMyTable` (one word, capital B, M, T) | ✅ |
| Logo | `https://res.cloudinary.com/djgizjh2y/image/upload/v1787488218/Untitled5_20260823175651_thr2kt.jpg` | ✅ |
| Tagline usage | Not fixed in code; product copy uses "Discover. Book. Dine." style lines | 🧭 |
| Voice | Warm, confident, concise, hospitable; sentence case; never shouty (exception: destructive/error wording is plain and specific) | 🧭 |
| App label | Must change from `BookMyTable_App` to `BookMyTable` in `android/app/src/main/res/values/strings.xml` | 🧭 |
| Payment sheet accent | Razorpay checkout theme colour `#e23744` (web `RestaurantCheckout.jsx`); keep for brand continuity in native checkout options | ✅ |

---

## 2. Color tokens

Canonical values are **HSL triplets** copied from `src/index.css` `:root` (light) and `.dark`. Hex is the rounded conversion for React Native (`hsl()` is not supported by RN style props — the app defines hex constants and derives alpha with helper functions).

### 2.1 Light theme (default — the web mounts no theme provider, so light is the real experience)

| Token | HSL | Hex | Usage |
|---|---|---|---|
| `background` | `30 20% 98%` | `#fbfaf9` | App canvas (warm cream) |
| `foreground` | `222 47% 11%` | `#0f1729` | Primary text, icons, headings |
| `card` | `0 0% 100%` | `#ffffff` | Cards, sheets, inputs surface |
| `cardForeground` | `222 47% 11%` | `#0f1729` | Text on cards |
| `popover` / `popoverForeground` | `0 0% 100%` / `222 47% 11%` | `#ffffff` / `#0f1729` | Menus, dropdowns, snackbars |
| `primary` | `4 82% 48%` | `#df2316` | Primary CTA, active tab, links/accents on light |
| `primaryForeground` | `30 20% 98%` | `#fbfaf9` | Text/icons on primary |
| `secondary` | `30 15% 93%` | `#f0edea` | Secondary buttons, chips, subtle fills |
| `secondaryForeground` | `222 47% 11%` | `#0f1729` | Text on secondary |
| `muted` | `210 40% 96%` | `#f1f5f9` | Skeleton, disabled fills, quiet badges |
| `mutedForeground` | `215 16% 47%` | `#65758b` | Secondary text, helper text, inactive icons |
| `accent` | `160 84% 39%` | `#10b77f` | Success / "Open now" / verified / veg-friendly positive hints (use sparingly) |
| `accentForeground` | `0 0% 100%` | `#ffffff` | Text on accent |
| `destructive` | `0 84% 60%` | `#ef4343` | Errors, destructive actions, cancel icon |
| `destructiveForeground` | `0 0% 100%` | `#ffffff` | Text on destructive |
| `border` | `220 13% 91%` | `#e5e7eb` | Hairlines, card borders, dividers |
| `input` | `220 13% 91%` | `#e5e7eb` | Input outlines |
| `ring` | `4 82% 48%` | `#df2316` | Focus rings (primary) |

### 2.2 Dark theme (tokens exist in web but are unused; mobile ships light-first)

| Token | HSL | Hex |
|---|---|---|
| `background` | `222 47% 6%` | `#080c16` |
| `foreground` | `30 20% 98%` | `#fbfaf9` |
| `card` / `popover` | `222 47% 9%` | `#0c1322` |
| `primary` | `4 82% 53%` | `#e93225` |
| `primaryForeground` | `30 20% 98%` | `#fbfaf9` |
| `secondary` / `muted` | `222 47% 14%` | `#131d34` |
| `secondaryForeground` | `30 20% 98%` | `#fbfaf9` |
| `mutedForeground` | `215 20% 65%` | `#94a3b8` |
| `accent` | `160 84% 39%` | `#10b77f` |
| `accentForeground` | `0 0% 100%` | `#ffffff` |
| `destructive` | `0 63% 31%` | `#811d1d` |
| `destructiveForeground` | `30 20% 98%` | `#fbfaf9` |
| `border` / `input` | `222 47% 16%` | `#16213c` |
| `ring` | `4 82% 53%` | `#e93225` |

> 🧭 **Decision gate:** implement the theme object with light + dark token maps from day one, but **only light ships in Phase 3** (no theme toggle) to mirror the web and avoid unfinished dark-mode QA. Dark mode can be enabled later by switching the active token map; no component hard-codes hex values.

### 2.3 Semantic colors derived from tokens

| Semantic | Light | Notes |
|---|---|---|
| Overlay / scrim | `rgba(15, 23, 41, 0.45)` (foreground @ 45 %) | Bottom sheets, modals, image gradients start `rgba(15,23,41,0.55)` → transparent |
| Glass surface | `rgba(255,255,255,0.8)` bg, `rgba(255,255,255,0.5)` border, 12 px blur | Floating chips on hero images; Android blur via `expo-blur`-equivalent or translucent white fallback (no BlurView dependency required — use 90 % white if blur unavailable) |
| Success / open | `accent` `#10b77f` (+ 12 % tint background) | |
| Warning | `#d97706` (amber-600, 🧭 added; web has no warning token) on `#fef3c7` tint | Hold expiry countdown, "pending payment" |
| Info | `#2563eb` on `#dbeafe` tint (🧭 added) | Neutral tips |
| Skeleton shimmer | `muted` base, `#e8edf4` highlight | |
| Price / rating star | Star filled `#f59e0b`; rating text `foreground` | Star colour matches common web usage of `fill-amber-400 text-amber-400` |

### 2.4 Contrast guardrails

- `primary` `#df2316` on `#fbfaf9` ≈ 4.3:1 — acceptable for ≥18 px semibold/bold CTA text and icons; for **body-size** red text on cream prefer `#b91c0f` (🧭 dark red, ≈ 5.9:1) to meet WCAG AA.
- `mutedForeground` `#65758b` on `#ffffff` ≈ 4.6:1 — fine for secondary text ≥ 14 px.
- Never place `mutedForeground` text over `primary` or on busy imagery; use `foreground`/`primaryForeground` with gradient scrims.

---

## 3. Typography

### 3.1 Families (verified from `index.css`)

| Role | Stack in web | Mobile choice 🧭 |
|---|---|---|
| UI sans / display | `Inter`, `Plus Jakarta Sans`, `Public Sans`, system UI | **Inter** (variable or static weights 400/500/600/700), system Android fallback |
| Editorial serif | `Newsreader`, `Cormorant Garamond`, `Playfair Display`, Georgia | **Newsreader** (or Playfair Display) only for large editorial display moments (welcome/onboarding headlines, confirmation hero title, section "story" headlines) |

Rules from web CSS carried over: headings weight **600**, letter-spacing **-0.035 em** (≈ `-0.02em` to `-0.035em` depending on size), balanced wrapping; body line-height **1.6**; `text-wrap: pretty` equivalent not available in RN (manual copy). Avatar/initials use sans 600.

### 3.2 Type scale (🧭 native remap of Tailwind sizes)

| Token | Size / line-height | Weight | Letter spacing | Usage |
|---|---|---|---|---|
| `displayHero` | 34 / 40 | 600 (serif optional) | -0.03em | Onboarding / confirmation hero |
| `h1` | 28 / 34 | 700 | -0.03em | Screen hero titles (restaurant name) |
| `h2` | 22 / 28 | 600 | -0.025em | Section headings |
| `h3` | 18 / 24 | 600 | -0.02em | Card titles, sheet titles |
| `title` | 16 / 22 | 600 | -0.01em | List row titles, buttons |
| `body` | 15 / 24 | 400 | 0 | Paragraphs, descriptions |
| `bodyMedium` | 15 / 22 | 500 | 0 | Form inputs, primary body labels |
| `label` | 14 / 20 | 500 | 0 | Field labels, tabs, chips |
| `caption` | 13 / 18 | 400 | 0 | Helper text, metadata |
| `overline` | 11 / 16 | 600 | +0.08em uppercase | Section eyebrows, badges |
| `button` | 15 / 20 | 600 | 0 | All buttons (web `text-sm font-medium` is too small for touch; 15–16 px is the mobile minimum) |
| `price` | 16 / 22 | 700 | -0.01em | ₹ amounts |

Line-length rule: no body paragraph wider than the screen minus 40 px horizontal padding; long descriptions clamp to 3 lines with "Read more".

### 3.3 Android font scaling

Allow system font scale; use `maxFontSizeMultiplier={1.3}` on tab bar labels, buttons and badges only; never disable scaling on body content.

---

## 4. Layout, spacing, radius

### 4.1 Spacing scale (dp, 4-pt grid)

`1=4, 2=8, 3=12, 4=16, 5=20, 6=24, 8=32, 10=40, 12=48, 16=64`.

| Context | Value |
|---|---|
| Screen horizontal padding | 20 |
| Screen top content gap after safe area | 12 (stack header) / 16 (large-title screens) |
| Card inner padding | 16 |
| Gap between cards | 12 |
| Gap between list rows | 8–12 (divider style optional) |
| Section spacing | 24–28 |
| Bottom sticky CTA bar | 12 top, 12 bottom + safe-area inset, 16 horizontal; content behind gets 96–112 dp bottom padding |
| Bottom sheet padding | 20 horizontal, 16 top (with grabber), 16 + safe-area bottom |
| Minimum touch target | **48 × 48 dp** (visual element may be 40 dp, hit slop extends to 48). Web's 40 px buttons are too small |

### 4.2 Radius (from `--radius: 1rem`)

| Token | Web mapping | Value |
|---|---|---|
| `radius.lg` | `var(--radius)` | **16** |
| `radius.md` | `calc(var(--radius) - 4px)` | **12** |
| `radius.sm` | `calc(var(--radius) - 8px)` | **8** |
| `radius.full` | pills, avatars, badges | 999 |
| Cards | `rounded-lg` → 16 | 16 |
| Buttons, inputs | `rounded-md` → 12 | 12 |
| Small chips | `rounded-full` or 8–10 | 999 / 10 |
| Bottom sheets | top corners 24, bottom 0 | 24 top |
| Images inside cards | 12 (or 16 when edge-to-edge card) | 12–16 |
| FAB (if used) | 18 rounded-square or full | 18 |

### 4.3 Elevation & shadows (verified values)

| Token | Value |
|---|---|
| `shadow.card` | `0 0 0 1px rgba(0,0,0,0.04), 0 2px 4px rgba(0,0,0,0.02), 0 8px 16px rgba(0,0,0,0.04)` |
| `shadow.elevated` | `0 0 0 1px rgba(0,0,0,0.04), 0 4px 8px rgba(0,0,0,0.04), 0 16px 32px rgba(0,0,0,0.06)` |
| Glass | bg `rgba(255,255,255,0.8)`, border `1px rgba(255,255,255,0.5)`, backdrop blur 12 (fallback translucent white) |
| Gradient text | `linear-gradient(135deg, hsl(4 82% 48%), hsl(4 82% 58%))` → `#df2316` → `#e8473c` (use sparingly: hero wordmark/CTA emphasis) |
| Android note | RN `elevation` is Android-native and single-layer; use `elevation: 2` for cards + `borderWidth: StyleSheet.hairlineWidth, borderColor: border` to replicate the crisp 1 px ring. For elevated sheets use `elevation: 8`. Shadows are only for light mode. |

---

## 5. Component conventions (native translation of shadcn primitives)

The web uses shadcn/ui (Radix) on Tailwind. Mobile defines its own primitives in `src/components/ui/` using the same token names.

### 5.1 Buttons

| Variant | Surface | Text | Border | Height |
|---|---|---|---|---|
| `default` (primary) | `primary` `#df2316` | `primaryForeground` | none | 48 (lg 52 for checkout CTA) |
| `secondary` | `secondary` `#f0edea` | `foreground` | none | 44–48 |
| `outline` | `card` / transparent | `foreground` | 1 px `border` | 44–48 |
| `ghost` | transparent (pressed `muted`) | `foreground` | none | 44 |
| `destructive` | `destructive` `#ef4343` | white | none | 48 |
| `link` | none | `primary` | none | 44 min hit |
| `disabled` | `muted` | `mutedForeground` at 70 % | none | — |

- Radius 12, text `button` (15–16/600), horizontal padding 20, icon gap 8, icon 18–20.
- Pressed state: opacity 0.9 + scale 0.98 (no hover states).
- Loading state: inline spinner replaces label, button disabled, fixed width to avoid layout jump.
- Full-width buttons in forms and sticky bottom bars; auto-width in headers/cards.

### 5.2 Inputs & forms

- Height 48 (single line), radius 12, `background: card`, border 1 px `input`; focus: 2 px `ring` with 20 % primary tint outer glow; error: 1.5 px `destructive` + caption text below in `destructive`.
- Label above input (`label`, `foreground`), helper text below (`caption`, `mutedForeground`).
- Phone input: prefix `+91` fixed segment (country picker out of scope unless added later) with 10-digit numeric keypad (`keyboardType="phone-pad"`, `maxLength=10`), value sent to backend as `+91XXXXXXXXXX`.
- OTP input: 6 single-digit boxes (48×56, radius 12, gap 8), auto-advance, SMS autofill (`autocomplete="sms-otp"` / `textContentType="oneTimeCode"` on RN Android via `autoComplete="sms-otp"`), paste support, 60 s resend cooldown UI.
- Password: secure entry with visibility toggle (44 dp hit), strength/requirement helper (min 6 chars per backend, recommend 8+ in helper copy only if backend accepts — it does, backend only enforces ≥6).
- Validation: Zod schemas mirror backend rules; errors shown inline on blur/submit; server field errors mapped by `field` from `{errors:[{field,message}]}`.
- Search field: pill (radius 999 or 12), height 48, leading search icon, clear button, `returnKeyType="search"`, debounce 350 ms.

### 5.3 Cards

- Recipe: `card` background, radius 16, `shadow.card`, 16 padding; press → opacity 0.92/scale 0.99. No nested cards beyond subtle `secondary`/`muted` blocks.
- **Restaurant card (vertical, full width)**: cover image 16:9 (radius 16, aspectRatio 16/9) with top-left pill badges (e.g. "Top rated") and bottom-left glass chip (distance / area); below: name (`h3`, 1 line) · rating pill (star + `4.5` + `(128)`, `secondary` bg) · cuisine + cost-for-two (`caption`, `mutedForeground`, 1 line) · area/city + open-now indicator (`accent` dot + text).
- **Horizontal carousel card**: width `min(72% screen, 280 dp)`, image 16:10, title + meta; used on Home sections and "Similar nearby".
- **Compact list row**: 72×72 rounded image, title, 2 meta lines, trailing chevron/heart.
- **Booking card**: restaurant name + image thumb, status badge (colored per status), date/time/guests row with icons, table & total row, primary contextual action ("View QR pass", "Complete payment", "Cancel", "Rate your visit").

### 5.4 Badges & chips

- Badge: radius 999, horizontal 8–10, vertical 3–4, `text-xs` (11–12) weight 600, uppercase optional. Variants: `default` (primary bg/white text), `secondary` (secondary bg/foreground), `outline` (border), `success` (accent tint + dark green text `#0b7a55`), `warning` (amber), `destructive` (destructive tint + `#b42318` text), `muted`.
- Filter chip: height 36–40 visual (48 hit), radius 999, border 1 px `border`, `card` bg; selected → `foreground` bg with `background` text (web pattern) or `primary` bg/white; leading icon optional; dismiss "×" on active filters.

### 5.5 Bottom sheets (native replacement for web modals/dialogs)

- Used for: filters/sort, date & time picker, guest counter, table selection, cancel-booking reason, review form, QR pass options, logout/deactivate confirm, map location picker.
- Structure: drag handle (36×4, `border` color, radius 999, centered, top 8) → title row (`h3` + close 44 dp) → scrollable content → sticky footer CTA(s) + safe-area bottom inset.
- `@gorhom/bottom-sheet` (Reanimated) preferred; snap points per sheet (e.g. filters 75 %, confirm 35 %, QR 80 %). Backdrop `rgba(15,23,41,0.45)`, tap to dismiss when non-destructive.
- Confirmation dialogs for destructive actions (cancel booking, deactivate account, logout) use a compact sheet/dialog with explicit action labels ("Cancel booking" / "Keep booking"), not just "OK/Cancel".

### 5.6 Feedback & states

| State | Pattern |
|---|---|
| Loading (first load) | Skeleton blocks matching final layout (cards: image block + 2 text lines) with subtle shimmer; no full-screen spinner except auth bootstrap |
| Refreshing | Pull-to-refresh on every scrollable server-driven screen (`RefreshControl` tinted `primary`) |
| Empty | Illustration/icon in `muted` circle, short title (`h3`), one-line guidance, optional CTA (e.g., "Explore restaurants") |
| Error | Inline error state with retry button for screen-level failures; non-blocking toast/snackbar for action failures |
| Offline | Persistent top banner "You're offline — showing saved content" when device offline / network errors; retry on regain |
| Toast / snackbar | Bottom floating pill above tab bar/safe area: radius 12, `foreground` bg, `background` text, 3.5 s; variants success (accent check), error (destructive dot), info. Web uses Sonner — keep the same role, not the same DOM |
| Inline validation | Red border + message below field; scroll to first error on submit |
| Haptic (optional) | Light impact on tab press and booking success (`react-native-haptic-feedback` optional, gated by device setting) |

### 5.7 Navigation chrome

- Top app bar: 56 dp height, transparent/cream bg (`background`), title `h3` or large title `h1` on root screens; back button 44 dp hit (Android hardware back also handled); optional trailing icon buttons (favorite heart, share).
- Bottom tab bar: **4 tabs** — Home, Explore, Bookings, Profile (details in `MOBILE_NAVIGATION_ARCHITECTURE.md`). Height 64 + bottom inset, `card` background, hairline top border, active icon+label `primary`, inactive `mutedForeground`, labels 11–12 px weight 500–600. No floating pill tab bar (keeps clarity and accessibility).
- Edge-to-edge: Android `edgeToEdgeEnabled=true` is on; every screen consumes `useSafeAreaInsets()` (top for headers/hero images, bottom for sticky bars and tab spacing).

### 5.8 Icons

- Library: `lucide-react-native` (web uses `lucide-react`), stroke width 2 (1.75 for large decorative), sizes 16/18/20/24.
- Core set: `Search`, `MapPin`, `Navigation`, `ChevronLeft/Right/Down`, `Heart`, `Star`, `Clock`, `Users`, `Calendar`, `Filter`, `SlidersHorizontal`, `Share2`, `QrCode`, `CheckCircle2`, `AlertCircle`, `Info`, `X`, `Plus`, `Minus`, `Camera`, `Mail`, `Phone`, `Lock`, `ShieldCheck`, `LogOut`, `Trash2`, `Pencil`, `RefreshCw`, `WifiOff`, `CreditCard`, `Wallet`, `Utensils`.
- Decorative icons are `accessibilityElementsHidden`; interactive icon buttons require `accessibilityLabel`.

### 5.9 Images & media

- Remote images from Cloudinary/CDN with `Image` + `resizeMode="cover"`, neutral `muted` placeholder, fade-in 150 ms optional, error fallback: `muted` block with `Utensils` icon (no broken-image glyph).
- Use the backend's `coverImage`, `images[]`, `logo`, menu item `image`/`imageUrl` fields where present; always render gracefully when missing.
- Image carousels on restaurant detail: full-bleed 16:9 pager with dot indicators (max 8 dots), tap to open full-screen viewer (pinch-to-zoom optional).

### 5.10 Maps (🧭)

- Map pins use `primary` red teardrop with restaurant logo/initial; user location dot `#2563eb`.
- Restaurant detail: embedded map preview card (static/lightweight interactive) with "Open in Google Maps" fallback action — always available even if in-app maps are not configured.

---

## 6. Motion

| Interaction | Spec |
|---|---|
| Screen transitions | Native stack defaults (Android slide/fade); no custom JS transitions |
| Bottom sheet | Spring open (~280 ms), backdrop fade 200 ms |
| Press feedback | Opacity 0.9–0.92 / scale 0.98, 100–150 ms |
| Skeleton shimmer | 1.2 s loop, respect Reduce Motion (disable shimmer → static block) |
| Success confirmation | Subtle scale-in check (`scale 0.95→1`, opacity 0→1, 250 ms) — web has `fade-in`, `fade-in-up`, `scale-in`, `slide-up` keyframes; map only `scale-in`/`fade-in` to RN `Animated`/Reanimated |
| List entrance | No per-item stagger animations on long lists (performance); optional 150 ms fade for first paint |
| Haptics | Optional, light |

No WebGL/three.js hero, GSAP scroll scenes, or barba page transitions — these are desktop showcase artifacts and are intentionally not ported.

---

## 7. Accessibility (Android)

- Minimum touch target 48 dp; visible focus not required for touch but ensure TalkBack labels on all icons and images that convey meaning.
- Color is never the only status signal: booking status badges always include text ("Confirmed", "Pending payment", "Completed", "Cancelled", "Expired").
- Contrast: body text `foreground` on `background`/`card`; interactive red text uses `primary` at ≥16 px semibold or `#b91c0f` for smaller; placeholder text `mutedForeground`.
- Dynamic type: allow up to 1.3× on fixed chrome, full scaling on content.
- Form fields: `accessibilityLabel` = label, `accessibilityHint` where needed, `accessibilityState={{disabled, selected}}` for chips/segmented controls.
- Respect "Remove animations" system setting for shimmer and check animation.

---

## 8. Dark mode stance

- Tokens for dark exist (section 2.2) and should live in the theme module from day one.
- **Not enabled in the first release**: no toggle, no `Appearance` switching. Reason: the production web never mounts a theme provider, so dark surfaces have no real-world verification, and every image/badge contrast would need re-QA. Enabling later is a theme-provider change only.
- Status bar style: light background → dark icons (`barStyle="dark-content"`).

---

## 9. Design QA checklist (used from Milestone 2 onward)

- [ ] No hard-coded hex outside `src/theme/`.
- [ ] Every screen handles loading / empty / error / offline states.
- [ ] Every interactive element ≥ 48 dp and has an accessibility label.
- [ ] Screen works at 360 dp width and with 1.3× font scale; no clipped buttons or overlapping sticky bars.
- [ ] Edge-to-edge insets respected (status bar, gesture nav bar).
- [ ] Backend strings are rendered as-is for errors where no mapped friendly message exists; mapped messages never hide the server's `code`-based meaning.
- [ ] Currency shown as `₹` with Indian digit grouping (e.g., `₹1,250`), from backend `grandTotal`/`amountDisplay` — never client-recomputed totals.
- [ ] Dates shown in device locale with timezone-safe parsing of `YYYY-MM-DD` + `HH:mm` (treat as restaurant-local; do not construct via `new Date("YYYY-MM-DD")` without timezone handling).
