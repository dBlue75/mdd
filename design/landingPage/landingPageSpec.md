# MDD design spec: landing page and app

Status: part A (landing page, sections 1 to 11) is built. Part B (the app restyle, section 12) is ready to build.
Design source: the "MDD Landing Page Mood Board" canvas. The `.dc.html` files in this folder and in `design/app/` are exports of it.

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
- Restyling the rest of the app. This was out of scope for part A; it is now part B (section 12).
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

## 11. Decisions made while building, and open questions

### Decisions made

- **Copy corrections** (approved), made in sections 7.4 and 7.6 above:
  - The AI's verdict is tightened by rules, so the sentence now says "Rules can only tighten the AI's verdict, never loosen it". The original said the AI could do it.
  - "Indian address and GST" became "Indian address and GST disclosure" so it cannot be read as a registry lookup (section 9).
  - The manipulation sentence says "Known attempts", because detection is a deliberately narrow phrase list.
- **Request access:** hidden until `VITE_REQUEST_ACCESS_URL` is set (a `mailto:` address or an http(s) URL). Any other scheme is ignored.
- **Fonts:** loaded from Google Fonts with the link in section 5. Self-hosting was considered and not chosen.
- **Tests:** vitest, @testing-library/react and jsdom were installed as dev dependencies (approved). `npm test` in `frontend/` runs them.
- **Login page:** first restyled as a card with the new palette. It was later rebuilt as the split screen in `design/app/login.dc.html` (Part B reference), with labels connected to their inputs, a logo link back to the home page, and no card-network names (section 9).
- **Not added:** "by dBlue" in the nav or footer, and the dBlue wordmark. The shield mark stays.

### Open questions

- The Request access destination: a `mailto:` address or a form URL. Until it is set in `frontend/.env`, the link is not shown.
- Whether to show "by dBlue" in the nav or footer, and whether to use the dBlue wordmark in place of the shield.
- Whether the in-app check descriptions should also drop the card-network names ("Visa/Mastercard MCC"). Not required: the rule in section 9 is for the public page.

## 12. Part B: app restyle

Goal: the logged-in app uses the same design language as the landing page and the login screen. Behaviour, data, the API and the route URLs do not change. This is a visual and copy change only.

### 12.1 Reference files in `design/app/`

| File | What it shows |
|---|---|
| `appHeader.dc.html` | The shared header. Every screen below uses it. |
| `newCheck.dc.html` | New check: the form card and the 16-point framework list |
| `caseHistory.dc.html` | Case history: search, status filter and the table |
| `caseDetail.dc.html` | Case detail: the KPI row, the report column and the decision side panel |
| `dashboard.dc.html` | Dashboard: three groups of stat cards |
| `login.dc.html` | Log in. The login page is already built to this design (split screen); the rest of the app is not. |
| `appComponents.dc.html` | The component sheet: buttons, fields, case status, risk, check result, recommendation, the table pattern and the shell and copy rules |

The same rules as section 2 apply: read these files for values only, and do not copy the template syntax. All merchant names, domains and numbers in them are samples. The app keeps showing real data.

There is no Admin board. Build Admin from the component sheet: page title, a form card with labelled fields, and tables in the table pattern.

### 12.2 Tokens

Move every app page and component from the teal `THEME` colours to `BRAND` (section 4). Add these to `theme.js`:

```js
// Result of one check. Labels are sentence case; no glyphs inside the badge.
export const CHECK_STATUS = {
  PASS:         { label: 'Pass',          text: '#17703D', bg: '#EDF7F2', border: '#BFE3CD' },
  CAUTION:      { label: 'Caution',       text: '#8A5A0E', bg: '#FEF8EC', border: '#F3D9A4' },
  FAIL:         { label: 'Fail',          text: '#A33D39', bg: '#FDF1F1', border: '#EBC0BE' },
  CRITICAL:     { label: 'Critical fail', text: '#FFFFFF', bg: '#A33D39', border: '#A33D39' },
  INFO:         { label: 'Info',          text: '#004AAD', bg: '#E8F0FB', border: '#C7D8F3' },
  NOT_ASSESSED: { label: 'Not assessed',  text: '#4A5A78', bg: '#EEF1F6', border: '#D6E0F0' },
};

// Overall risk. Replaces RISK_COLOR. Keys match the backend values.
export const RISK_LEVEL = {
  LOW:          { label: 'Low',        text: '#17703D', bg: '#EDF7F2', border: '#BFE3CD' },
  'MEDIUM-LOW': { label: 'Medium-low', text: '#17703D', bg: '#FFFFFF', border: '#BFE3CD' },
  MEDIUM:       { label: 'Medium',     text: '#8A5A0E', bg: '#FEF8EC', border: '#F3D9A4' },
  HIGH:         { label: 'High',       text: '#A24A07', bg: '#FDF0E6', border: '#F2C9A8' },
  CRITICAL:     { label: 'Critical',   text: '#FFFFFF', bg: '#A33D39', border: '#A33D39' },
};

// Where a case is in processing. Shown as a dot and a word, never a chip.
export const CASE_STATUS = {
  completed:  { label: 'Completed',  text: '#17703D', dot: '#17703D' },
  processing: { label: 'Processing', text: '#004AAD', dot: '#4F8DF5' },
  pending:    { label: 'Pending',    text: '#4A5A78', dot: '#AFC4E6' },
  failed:     { label: 'Failed',     text: '#A33D39', dot: '#A33D39' },
};

// Recommendations and manager decisions. Ink text plus a dot. Replaces REC_COLOR.
export const DECISION = {
  APPROVE:                   { label: 'Approve',                 dot: '#17703D' },
  APPROVED:                  { label: 'Approved',                dot: '#17703D' },
  'APPROVE WITH CONDITIONS': { label: 'Approve with conditions', dot: '#004AAD' },
  APPROVE_WITH_CONDITIONS:   { label: 'Approve with conditions', dot: '#004AAD' },
  ESCALATE:                  { label: 'Escalated',               dot: '#C28A1E' },
  DECLINE:                   { label: 'Decline',                 dot: '#A33D39' },
  DECLINED:                  { label: 'Declined',                dot: '#A33D39' },
};
```

- Check the status keys in `CASE_STATUS` against the values the backend actually returns, and match their case.
- Where a value is unknown, show the raw value in neutral grey (`NOT_ASSESSED` styling). Never show an empty badge.
- When nothing imports the teal keys (`teal`, `mint`, `cream`, `tealText`, `mintText`, `slate`, `slateText`) any more, remove them from `THEME`. Do not remap them to blue: the names would lie.
- Replace `STATUS_MAP`, `RISK_COLOR`, `REC_COLOR` and `scoreColor` in `checks.js` with the new tokens. Keep `statusFor()` and `isNotAssessed()`, returning `CHECK_STATUS` entries.

### 12.3 Shared shell (`Layout.jsx`, `GlobalStyles.jsx`)

- **Header:** an ink (`BRAND.ink`) bar, 64 px, with content at a max width of 1200 px.
  - Left: the shield mark (a blue circle), "MDD", and "Merchant Due Diligence" under it.
  - Nav links: "New check", "Case history", "Dashboard", and "Admin" for admins only. Inactive links are `onInkMuted`. The active link is white with a 2 px `onInkLabel` underline. No pill.
  - Right: the user's name, their role as a small chip (`inkChip` background, `onInkMuted` text), and "Log out" as a text link in `onInkLabel`.
  - Remove the "Live · India BFSI" badge.
- **Page:** `BRAND.paper` background, `BRAND.body` text, Inter for body text, IBM Plex Sans 600 for headings. Content sits at a max width of 1200 px with 24 px side padding and 40 px top padding.
- **Footer:** a white bar with a 1 px top border in `line`. It shows "MDD · Merchant Due Diligence" on the left and the computed year on the right. Remove "MDD Trust Score · Smart Detection · Risk-Based Decisions".
- **Below 640 px:** the nav wraps under the logo, and the name and role chip may be hidden. "Log out" stays.

### 12.4 Components

| Component | Change |
|---|---|
| `Card` | White, 1 px `line` border, 14 px radius. Remove the coloured accent bars on the top or left side. |
| `PageHeader` | H1 32 px, Plex Sans 600, `ink`. Subtitle 14 px `muted`. Optional action slot on the right. |
| `SectionHeading` | Two kinds: a card title (Plex Sans 600, 18 px, `ink`, sentence case) and a group label (12 px uppercase, 0.12em tracking, `muted`). Pick the kind with a prop. |
| `StatusBadge` | Renders `CHECK_STATUS`: 12 px semibold, 4 px by 10 px padding, 6 px radius, 1 px border. No ✓ ! ✕ glyphs. |
| New `RiskChip` | Renders `RISK_LEVEL`, in the same shape as `StatusBadge` at 13 px. Use it in case history, the KPI row and the new-check results. |
| New `CaseStatus` | An 8 px dot plus the label in its text colour. |
| New `DecisionLabel` | An 8 px dot plus the label in `ink`. |
| `StatCard` | Dot and label, the value in Plex Sans 600 at 36 px, and an optional sub line. No accent bar. |
| `ResultKpis` | Three cards. Overall risk uses a `RiskChip` at 20 px. Recommendation is plain ink text at 22 px. MCC is the code in Plex Mono at 22 px with the description under it. |
| `KeyFlagItem` | A tinted row in the status background, with the status word in bold on the left. |
| Buttons | Primary: blue, white text, 8 px radius, at least 44 px high. Secondary: white with a `line` border and ink text. Destructive: the `FAIL` colours. Only one primary button per view. |
| Fields | A label above each field, 44 px high, a `line` border and a 2 px blue border on focus. Domains and IDs are set in Plex Mono. |
| Tables | Header row on `paper` with 12 px uppercase `muted` labels. Rows divided by 1 px `lineSoft`. No zebra striping and no filled teal header. When a whole row links somewhere, make the row the link. Wide tables scroll inside their card. |

### 12.5 Pages

- **New check (`NewCheckPage`):**
  - Remove the teal hero band and its eyebrow ("BFSI fraud mitigation · Smart detection · 360-degree view").
  - The page opens with a white form card containing:
    - H1 "New check"
    - the description line
    - a domain field with a fixed `https://` prefix
    - a "Run check" button
    - the monitoring toggle, labelled "Cache results for ongoing monitoring"
    - "Try:" chips in Plex Mono on `tint`. Keep the app's current example domains.
  - Framework section:
    - Show three columns, headed "Website · 8 checks", "Public signals · 5 checks" and "Additional · 3 checks". The groups are not colour-coded.
    - Each check is a row: the code in Plex Mono, the name, and an "Automated" or "Not assessed yet" tag taken from `frameworkChecks.js`.
    - Selecting a row shows its detail in a panel (an expanding row or a side panel). It does not open a card grid.
  - The results that show after a check runs use the same components as Case detail.
- **Case history (`CasesPage`):**
  - H1 "Case history", with a "{n} cases" subtitle and a primary "New check" button.
  - Search field, with a segmented status filter beside it: All, Completed, Processing, Pending, Failed.
  - Table columns: Merchant (the name in bold, the domain in mono under it), Status (`CaseStatus`), Risk (`RiskChip`, or "Not available" in neutral), Recommendation (`DecisionLabel`, or "—"), Submitted by, and Date (right-aligned).
- **Case detail (`CaseDetailPage`):**
  - A "← Case history" link.
  - H1: the merchant name. Under it: the domain in mono, the case ID, "Submitted by … · date and time", and the `CaseStatus`.
  - "Download report" as a secondary button.
  - The `ResultKpis` row.
  - Main column: Executive summary, Key signals (two columns), one check table per group (Check, Status, Finding), and Conditions for onboarding.
  - Side column, 320 px or wider: Record decision (Approve, With conditions, Escalate, Decline, a note field and "Save decision" as the primary button), Decision history as a timeline, and Review notes.
  - The side column stacks under the main column below 1024 px.
  - The "refreshes automatically" notice and the failed state stay, restyled as an `INFO` or `FAIL` panel.
- **Dashboard (`DashboardPage`):**
  - H1 "Dashboard" with "Welcome back, {name}" under it.
  - Three groups (Cases, Manager decisions, Activity), each with a group-label heading and a four-column grid of `StatCard`s.
  - Dot colours: Total blue, Completed green, In progress sky, Failed red, Approved green, Approved with conditions blue, Declined red, Escalated `#C28A1E`, High or critical risk red, Last 30 days blue.
- **Admin (`AdminPage`):**
  - H1 "Admin". "Users" and "Audit log" as tabs, with an underline marking the active tab.
  - "Create new user" as a form card. The role select offers Analyst, Manager and Admin. Rename "Temp Password" to "Temporary password".
  - Users and the audit log use the table pattern.
- **`index.html` and `App.jsx` loading states:** already done in part A. Check that nothing still uses `#028090` or `#F5F5F5`.

### 12.6 Copy changes

| Where | Old | New |
|---|---|---|
| Header, footer, tab title | Merchant Intelligence Platform | Merchant Due Diligence |
| Header | LIVE · INDIA BFSI | (removed) |
| Header | LOGOUT | Log out |
| Nav | New Check, Case History | New check, Case history |
| New check | Risk-based decisions for Visa/Mastercard onboarding. AI-powered compliance check, just a domain name. | Enter a merchant's website. MDD reads the site and returns a risk level, a recommendation and a report in about 30 seconds. |
| New check | RUN CHECK → | Run check |
| New check | ENABLE CACHE FOR ONGOING MONITORING | Cache results for ongoing monitoring |
| New check | 16-Point Compliance Framework | The 16-point framework |
| New check | Click any check to learn what MDD looks for. Every merchant URL runs all 16 parameters simultaneously. | Every check runs against all 16 points. 10 are automated today; the other 6 are reported as not assessed until their data sources are connected. Select a check to see what MDD looks for. |
| Framework groups | Domain A — Website (and B, C) | Website, Public signals, Additional |
| Case history | + NEW CHECK | New check |
| Case history | 10 total cases | 10 cases |
| Case history, columns | DOMAIN / MERCHANT, OVERALL RISK | Merchant, Risk |
| Everywhere | Approve w/ conditions | Approve with conditions |
| Badges | ✓ COMPLETED, ✓ LOW, ✕ FAILED, PASS, CRITICAL FAIL | Completed, Low, Failed, Pass, Critical fail |
| Case detail | Record Decision, Analyst Decision, Review Notes, Executive Summary, Key Signals, Conditions for Onboarding | Record decision, Analyst decision, Review notes, Executive summary, Key signals, Conditions for onboarding |
| Footer | MDD TRUST SCORE · Smart Detection · Risk-Based Decisions | (removed) |

General rules: use sentence case for all headings, buttons and badges. Uppercase is only for 12 px table and group labels. Remove the arrows and glyphs from button labels.

### 12.7 Out of scope for part B

- Changing the check logic, the API or what the backend returns.
- Rewriting the long check descriptions in `checks.js`, apart from the label casing.
- New features. Keep the monitoring toggle, the auto-refresh, the PDF report and the role checks exactly as they work today.

### 12.8 Tests

Use the test runner added in part A. Cover:
- The header shows "Merchant Due Diligence" and no "Live" badge, and its nav marks the active route.
- Admin appears in the nav for admins only.
- `StatusBadge` renders the sentence-case label for each `CHECK_STATUS` key, and falls back to neutral for an unknown status.
- `RiskChip` renders all five risk levels and falls back for an unknown value.
- The case history table shows "Approve with conditions" and never "w/".
- The framework list on New check shows 10 "Automated" tags and 6 "Not assessed yet" tags, and the page does not contain "runs all 16".
- Run the existing tests unchanged: role access, decisions and the landing page.
