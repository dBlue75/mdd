# MDD landing page: build spec

Status: ready to build
Design source: the "MDD Landing Page Mood Board" canvas. The two `.dc.html` files in this folder are exports of it.

## 1. Goal and scope

Build a public landing page for MDD (Merchant Due Diligence) in the existing React app (`frontend/`). It explains the product to compliance and risk teams at Indian banks, payment aggregators and acquirers. It gives them two actions: **Log in** (existing users) and **Request access** (new prospects).

In scope:
- A new `LandingPage` at `/` for visitors who are not logged in
- The routing change that makes that work (section 3)
- New design tokens in `theme.js` (section 4)
- Restyling `LoginPage` to the new palette and descriptor, so the step from the landing page to the login screen looks consistent
- `index.html`: title, favicon colour, font links
- Tests (section 10)

Out of scope:
- Restyling the rest of the app (check, cases, dashboard, admin). These keep the teal tokens for now.
- Any backend change. There is no sign-up flow. Accounts are created by an admin.
- A working "Request access" form. It is a link to an external destination (section 6).

## 2. Reference files in this folder

| File | What it is |
|---|---|
| `heroDirection.dc.html` | The nav, hero and "How it works" sections at 1440 px. Match its layout, spacing and copy. |
| `moodBoard.dc.html` | The palette, type, imagery motifs, sample report card, button styles and the decisions. |

Both are plain HTML with inline styles, wrapped in a design-tool template (`<x-dc>`, `<helmet>`, a `support.js` script tag). Read them for values only. **Do not copy the template syntax into the app**, and do not try to open them standalone: `support.js` is not included, so they will not render outside the design canvas.

## 3. Routing

The current `/` is a protected route that redirects to `/check`. Change `App.jsx` so that:

- `/`: if logged in, redirect to `/check` (the same as today). If logged out, render `LandingPage`.
- `/login`: unchanged.
- The app routes (`/check`, `/cases`, `/cases/:id`, `/dashboard`, `/admin`) keep their URLs. Move them under a pathless layout route wrapped in `ProtectedRoute`, so `Layout` still wraps them.
- `ProtectedRoute` still sends logged-out users to `/login`, not to the landing page.
- The catch-all `*` still redirects to `/`.
- While auth is loading at `/`, show the existing loading state. Do not flash the landing page for logged-in users.

Also replace the hardcoded `#028090` and `#F5F5F5` in the loading states in `App.jsx` with theme tokens.

## 4. Design tokens

Add these to `frontend/src/constants/theme.js`. Keep the existing keys as they are, because the rest of the app still uses them. The palette comes from the dBlue logo (#004AAD).

```js
export const BRAND = {
  blue:      '#004AAD', // logo, primary buttons, links. 8:1 on white, safe for text
  blueDeep:  '#003A8C', // hover and pressed
  ink:       '#0A1F44', // hero and footer background, headings
  sky:       '#4F8DF5', // small accents only, never text on white
  body:      '#33415C', // body text
  muted:     '#4A5A78', // secondary text
  line:      '#D6E0F0', // borders
  lineSoft:  '#E6EBF3', // rules inside cards
  paper:     '#F5F7FB', // page background
  tint:      '#E8F0FB', // chips, highlighted strips, mono snippets
  white:     '#FFFFFF',

  // On the ink background
  onInk:      '#FFFFFF',
  onInkMuted: '#C9D6EE',
  onInkSoft:  '#AFC4E6',
  onInkLabel: '#8DB4FF', // eyebrow labels and links on ink
  inkChip:    '#16305E',
};

// The risk scale. Always shown with its word, never colour alone.
export const RISK = {
  low:      { text: '#17703D', bg: '#EDF7F2' },
  medium:   { text: '#8A5A0E', bg: '#FEF8EC' },
  high:     { text: '#A24A07', bg: '#FDF0E6' },
  critical: { text: '#FFFFFF', bg: '#A33D39' },
};

export const BRAND_FONT = {
  heading: '"IBM Plex Sans", "Segoe UI", system-ui, sans-serif',
  body:    'Inter, "Segoe UI", system-ui, sans-serif',
  mono:    '"IBM Plex Mono", ui-monospace, Consolas, monospace',
};
```

Contrast rules:
- Body text on paper or white: `body` or `muted`.
- Text on ink: `onInk`, `onInkMuted` or `onInkLabel`.
- `sky` is never used for text on light backgrounds.

## 5. Typography and shape

Add to `index.html` `<head>`:

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
```

- Headings: IBM Plex Sans 600. Never 700 or bolder.
- Body: Inter 400 and 500.
- Data such as domains, MCC codes, check counts and step numbers: IBM Plex Mono.
- Sizes on desktop: H1 56, H2 36, H3 20, body large 18, body 15 to 16, small 13, label 12 uppercase with 0.12em tracking. Use sentence case everywhere. Uppercase is only for small labels.
- On mobile (under 640 px): H1 36, H2 28.
- Corners: 8 px on buttons and inputs, 14 px on cards.
- Borders: 1 px `line`. Only the sample report card in the hero gets a shadow: `0 30px 60px rgba(0,0,0,.28)`.
- Content column: max width 1200 px, 24 px side padding.

`index.html`:
- title: `MDD | Merchant Due Diligence`
- favicon: the existing shield, with the fill changed to `#004AAD`
- body background: `#F5F7FB`

## 6. Actions

- **Log in**: a filled button that goes to `/login`. In the nav it is blue (`blue` background, white text). In the hero it is white with ink text.
- **Request access**: a text link with no fill, placed to the left of Log in in the nav, after it in the hero, and again in the closing section.
  - Its destination comes from the env var `VITE_REQUEST_ACCESS_URL`, which can be a `mailto:` or a form URL. Add it to `frontend/.env.example` with an empty value. Never hardcode it.
  - If the variable is empty, do not render the link at all. Never render a link that goes nowhere.
  - If the URL starts with `http`, open it in a new tab with `rel="noopener noreferrer"`.
- Under the hero buttons, add a small note: "Accounts are set up by your administrator."

## 7. Page sections and copy

Use this copy exactly. Section anchors are in brackets.

### 7.1 Nav (on ink)
- Left: the shield mark (an ink circle with the shield outline, as in `heroDirection.dc.html`), then "MDD" (Plex Sans 600, 18) with "Merchant Due Diligence" under it (12, `onInkSoft`).
- Centre: anchor links "How it works" (#how), "Framework" (#framework), "Trust and control" (#trust).
- Right: Request access, then Log in.
- Below 640 px: hide the centre links. Keep the logo, Request access and Log in, and let them wrap.

### 7.2 Hero (on ink)
- Eyebrow (mono, `onInkLabel`): "For card acquiring teams in India"
- H1: "From a domain name to an onboarding decision."
- Paragraph: "Submit a merchant's website. In about 30 seconds MDD returns a risk level, a recommendation and a report your team can file, checked against a 16-point framework built on Indian regulation."
- Actions as in section 6.
- Right column: the sample report card (7.5 has the content). It sits beside the text on desktop and below it on mobile.

### 7.3 How it works [#how] (on paper)
Three numbered cards:
1. "Submit a domain": "That is all the analyst provides."
2. "MDD reads the site": "Homepage, contact, about and policy pages, checked against the 16-point framework."
3. "You get a verdict": "A risk level, a recommendation, the key signals behind it and a printable report."

### 7.4 The 16-point framework [#framework] (on white)
- H2: "A 16-point framework, built for Indian acquiring"
- Intro: "Every merchant is assessed against the same 16 points in three groups. Checks that need a data source we have not connected yet are reported as not assessed, never guessed."
- Three columns, one per group. Each item has a small tag, either "Automated" (`tint` background, `blue` text) or "Coming soon" (`paper` background, `muted` text).

| Group | Item | Tag |
|---|---|---|
| Website (8) | Redirects | Automated |
| | Prohibited content | Automated |
| | Business model | Automated |
| | Card-category fit (MCC) | Automated |
| | Mandatory disclosures | Automated |
| | Counterfeit risk | Automated |
| | Mixed business lines | Automated |
| | Regulatory licences | Automated |
| Public signals (5) | E-commerce rule compliance | Automated |
| | Reviews | Coming soon |
| | Web traffic | Coming soon |
| | Negative news | Coming soon |
| | Domain and IP identity | Coming soon |
| Additional (3) | Indian address and GST disclosure | Automated |
| | Domain age | Coming soon |
| | Stock-photo storefronts | Coming soon |

- Under the columns, add a strip on `tint`: "Indian regulation built in: PECA 2019, COTPA 2003, RBI payment aggregator guidelines, the E-Commerce Rules 2020 and the IT Act."
- Keep the item list in one data array in `constants/`, not hardcoded in the markup, so the tags can be flipped when sources go live.

### 7.5 Sample report (on paper)
- H2: "The report your auditors will read"
- Paragraph: "Each check produces a risk level, a recommendation and the signals behind it, in a report you can print and file."
- A larger version of the hero card, with a shadow-free border:
  - Label "Sample report" and the domain `example-store.in` (mono, blue)
  - A "Medium risk" chip (`RISK.medium`) and "Approve with conditions" (Plex Sans 600)
  - Key signal: "Product range spans two card categories. Confirm the MCC before enabling payments."
  - Check rows: Mandatory disclosures, Pass (green). Card-category fit (MCC), Review (amber). Prohibited content, Pass (green). Negative news, Not assessed (muted).
  - Footnote: "Illustrative values"
- `example-store.in` is a placeholder. Do not replace it with a real merchant's domain.

### 7.6 Trust and control [#trust] (on white)
- H2: "Built to be relied on"
- Five items in a grid. Each has a thin-line icon, a title and one sentence:
  1. "Three independent assessors": "Three AI assessors vote on every case, so one odd answer cannot decide it."
  2. "Hard rules come first": "A critical failure always forces a decline. Rules can only tighten the AI's verdict, never loosen it."
  3. "Resistant to manipulation": "Known attempts to steer the AI are detected and penalised."
  4. "Humans decide": "Analysts run checks and managers record the final decision, with a full audit trail of who, what and when."
  5. "Honest about gaps": "If a check cannot be assessed, the report says so."

### 7.7 Who it's for (on paper)
- H2: "For the teams that sign off on merchants"
- Three cards: "Banks", "Payment aggregators" and "Acquirers". One line under all three: "Compliance and risk teams that must decide whether an online merchant is legitimate before enabling card payments."

### 7.8 Closing call to action (on ink)
- H2: "Onboard merchants on evidence, not guesswork."
- Buttons: Log in (white) and Request access (text link, `onInkLabel`).

### 7.9 Footer (on ink, below a 1 px `inkChip` rule)
- "MDD · Merchant Due Diligence" on the left, and "© {current year}" on the right. Compute the year, do not hardcode it.

## 8. Imagery

- Use inline SVG line icons only: 2 to 2.5 px stroke, round caps, in `blue` with `sky` accents. The motifs are in `moodBoard.dc.html`: shield and check, report document, network lines, data cards.
- Decorative SVGs get `aria-hidden="true"`.
- Do not use photos of people, stock photos, emojis, gradient washes, neon colours or padlock clichés.
- An optional faint network-line pattern can sit behind the hero (`line` colour at low opacity). It must not be animated.

## 9. Claims the page must not make

- Say "16-point framework". Never say "16 automated checks", because 10 of the 16 are automated today.
- Do not claim registry verification. The page must not say that MDD verifies GST or company numbers against official registers.
- Say "about 30 seconds". Never say "instant" or "real-time".
- Do not use the Visa or Mastercard names or logos anywhere on the page.
- There is no sign-up and no free trial. Do not add "Sign up" or "Get started free".

## 10. Build notes and tests

- Follow the existing code style: function components, inline styles from theme tokens, camelCase file names. New files:
  - `frontend/src/pages/LandingPage.jsx`
  - `frontend/src/constants/frameworkChecks.js` (the 16-item array)
  - Small section components under `frontend/src/components/landing/` if `LandingPage.jsx` grows past about 300 lines
- Responsive: the layout must work at 360 px, with no horizontal scroll. Use the existing `BREAKPOINTS` (640, 1024).
- Accessibility: one `h1`, real `<a>` elements for links and buttons that navigate, visible focus styles, and 4.5:1 contrast for all text. Never use colour alone to show status.
- Performance: no new runtime dependencies for the page itself.
- Tests: the frontend has no test runner yet. **Ask before installing** `vitest`, `@testing-library/react` and `jsdom`. Once they are approved, cover:
  - A logged-out visitor at `/` sees the landing page H1.
  - A logged-in user at `/` is redirected to `/check`.
  - Log in links to `/login`.
  - Request access renders with `VITE_REQUEST_ACCESS_URL` set, and does not render with it empty.
  - The framework section renders 16 items: 10 tagged "Automated" and 6 "Coming soon".
  - The page text does not contain "16 automated checks", "instant" or "Visa".

## 11. Decisions made while building

- **Copy corrections** (approved), made in sections 7.4 and 7.6 above:
  - The AI's verdict is tightened by rules, so the sentence now says "Rules can only tighten the AI's verdict, never loosen it". The original said the AI could do it.
  - "Indian address and GST" became "Indian address and GST disclosure" so it cannot be read as a registry lookup (section 9).
  - The manipulation sentence says "Known attempts", because detection is a deliberately narrow phrase list.
- **Request access:** hidden until `VITE_REQUEST_ACCESS_URL` is set (a `mailto:` address or an http(s) URL). Any other scheme is ignored.
- **Fonts:** loaded from Google Fonts with the link in section 5. Self-hosting was considered and not chosen.
- **Tests:** vitest, @testing-library/react and jsdom were installed as dev dependencies (approved). `npm test` in `frontend/` runs them.
- **Login page:** besides the new palette and descriptor, the Visa/Mastercard line was removed from its footer (section 9 applies to the whole product's public face), the form labels are now connected to their inputs, and a "Back to home" link was added.
- **Not added:** "by dBlue" in the nav or footer, and the dBlue wordmark. The shield mark stays.

## 12. Open questions

- The Request access destination: a `mailto:` address or a form URL. Until it is set in `frontend/.env`, the link is not shown.
- Whether to show "by dBlue" in the nav or footer, and whether to use the dBlue wordmark in place of the shield.
- When to move the rest of the app from teal to the new palette.
