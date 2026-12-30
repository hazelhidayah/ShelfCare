<div align="center">

# ShelfCare

### Know what you own. Use what you love.

A calm, mobile-first companion for makeup, skincare, routines, and better beauty habits.

![Next.js](https://img.shields.io/badge/Next.js-16.4-383838?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-F6D6CF?style=flat-square&logo=react&logoColor=383838)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-F6CAA0?style=flat-square&logo=typescript&logoColor=383838)
![Tests](https://img.shields.io/badge/tests-passing-F4DCC7?style=flat-square&logo=checkmarx&logoColor=383838)
![Mobile first](https://img.shields.io/badge/mobile-first-F8EDEB?style=flat-square&logo=pwa&logoColor=383838)

<img src="public/og.png" alt="ShelfCare app preview showing the mobile home screen" width="900" />

</div>

---

## What is ShelfCare?

**ShelfCare** is a play on *self care*: “shelf” represents the products a person already owns, while “care” represents the routines and habits built around them.

The app brings product tracking, expiry awareness, daily skin notes, and routines into one friendly space. It is designed to help people buy more thoughtfully, use products before they expire, and understand what works for their skin over time.

## Highlights

| Feature | What it does |
|---|---|
| **Beauty shelf** | Keeps skincare, makeup, haircare, and bodycare products together. Search and filter the shelf, switch between card and compact-list views, and mark favourites. |
| **Add products** | Add products from a barcode lookup result or enter product details manually. The barcode flow is a lookup form; it does not use the camera to scan barcodes. |
| **Product details and ingredients** | Save printed expiry dates, opened dates, shelf life after opening, and ingredient lists. Add or edit ingredients later from the product's ingredient notes page. |
| **Expiry tracking** | Calculates the active expiry from the earliest available printed expiry or use-after-opening date, and shows products that need attention. |
| **Expiry and routine reminders** | Optionally allow push notifications on this device, choose daily morning/night routine times, and select printed-expiry and opened-shelf-life reminders per product. Push requires the separately deployed Cloudflare Worker described below. Calendar-file reminders remain available as an alternative. |
| **Daily skin diary** | Record skin condition, mood, products used, routine progress, and a note for the day. |
| **Morning and night routines** | Maintain separate routines with up to 15 editable steps each, and track which steps you complete. |
| **Ingredient notes** | Review a product's saved ingredients and see notes based on the skin concerns in your profile. Ingredient lists can be entered or edited on that page. |
| **Insight notebook** | Save daily insights to revisit later. |
| **Calendar history** | Browse saved daily check-ins by date. |
| **Local storage and export** | Stores data in the current browser's IndexedDB, with a local-storage fallback. Download a JSON backup of ShelfCare data and saved product photos. |
| **Optional account** | Create an account or sign in with Supabase Auth. Signing in does not sync ShelfCare records; they remain in this browser. |

## Tech stack

| Area | Technology |
|---|---|
| Application | Next.js 16 app structure, React 19, and TypeScript |
| Styling and icons | Tailwind CSS 4, project CSS, and Lucide React |
| Build and local runtime | Vite with vinext |
| Browser data | IndexedDB with a `localStorage` fallback; photos are stored as blobs in the browser |
| Optional authentication | Supabase Auth for account identity and sessions; it does not store ShelfCare records |
| Hosting | Cloudflare Pages or GitHub Pages |
| Optional push reminders | Cloudflare Worker and D1, isolated from product and diary data |
| Quality checks | ESLint, TypeScript, and Node.js test runner |

## Product principles

- **Local-first:** every feature works without creating an account.
- **Truthful storage:** the interface clearly explains that data stays in the current browser and can be exported.
- **Low-friction:** quick actions keep scanning, adding products, and daily logging close at hand.
- **Accessible:** visible focus states, readable contrast, labelled controls, and keyboard alternatives accompany touch gestures.
- **Resilient:** storage is versioned, service operations return typed results, and limits are enforced in both the interface and service layer.

> [!NOTE]
> Product, diary, and routine records stay in the browser. Optional push reminders send the device subscription and reminder schedule to the notification service; push credentials are excluded from backups. Use Data & backup to download a portable copy before clearing browser storage or changing devices.

## Colour palette

ShelfCare uses warm, low-saturation surfaces with terracotta accents and dark, readable text. Sora is used for headings and interface labels; Lora is used for reading text.

| Colour | Hex | Use |
|---|---|---|
| Cream | `#FCFBFA` | Main app and phone surface |
| Paper | `#F9F9F9` | Cards, form controls, and raised content |
| Soft blush | `#F6D6CF` | Selected filters and soft accent panels |
| Peach | `#F6CAA0` | Small highlights and decorative accents |
| Pale rose | `#F6EDEB` | Subtle routine information surfaces |
| Warm neutral | `#F4DCC7` | Pale badges and progress backgrounds |
| Terracotta | `#8F4E49` | Primary accent for actions, labels, and selected navigation |
| Charcoal | `#383838` | Main text and icons |
| Muted taupe | `#5F5958` | Supporting text |
| Light gray | `#E5E5E5` | Borders and dividers |
| Outer page | `#FAF9F8` | Background around the phone app |
| Phone frame | `#2E2E2B` | Phone outline and speaker cutout |

## Architecture

ShelfCare follows a **ports-and-adapters** structure. Each major capability owns a service contract, and feature components depend on those contracts rather than concrete storage implementations.

```mermaid
flowchart LR
  UI[Mobile UI] --> F[Feature modules]
  F --> C[Service contracts]
  C --> P[Product tracking]
  C --> B[Barcode lookup]
  C --> R[Routine service]
  C --> I[Insight service]
  C --> D[Calendar service]
  P & R & I & D --> S[Versioned local storage]
  B --> A[Replaceable adapter]
```

This keeps product tracking, scanning, routines, insights, calendar history, and ingredient analysis independently replaceable. The current adapters are local implementations; remote integrations can be introduced behind the same contracts.

### Project map

```text
app/
├── page.tsx                 # composition and mobile application shell
├── globals.css              # ShelfCare design system and responsive styles
└── manifest.ts              # installable-app metadata

src/
├── core/                    # typed result and error primitives
├── domain/                  # shared models and domain limits
├── features/                # isolated feature UI and hooks
├── platform/                # versioned browser storage
├── services/
│   ├── contracts.ts         # ports between features and infrastructure
│   ├── container.ts         # composition root
│   └── local/               # local service adapters
└── ui/                      # reusable interface assets

tests/                       # rendering, boundary, privacy, and invariant tests
```

## Getting started

### Requirements

- Node.js `22.13.0` or newer
- npm

### Run locally

```bash
git clone https://github.com/hazelhidayah/ShelfCare.git
cd ShelfCare
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Deploy to Cloudflare Pages

Connect this repository to Cloudflare Pages and use these build settings:

```text
Production branch: main
Build command: npm run build:cloudflare
Build output directory: dist/client
Root directory: leave blank
```

The Pages site does not need private application secrets or a database. Cloudflare supplies `CF_PAGES_URL` during the build, so generated social metadata uses the correct production or preview address. Optional push reminders use a separate Cloudflare Worker and D1 database; see the setup below. ShelfCare product and diary data remains local to each browser origin; export existing data before moving between deployment hostnames.

### Configure push reminders

Push delivery uses a Cloudflare Worker with a small D1 database. This is separate from the static Cloudflare Pages and GitHub Pages sites, so the site can still run without it. Without the Worker URL configured at build time, the app reports that push reminders are unavailable. Browser notification permission is requested only after the user chooses **Allow push reminders on this device**. Calendar-file reminders do not require this service.

The Worker stores a random per-device token hash, the browser push subscription, timezone, routine times, and opaque expiry-event IDs with their delivery times. It does not receive product names, ingredients, photos, or notes. Expiry reminders are scheduled for 9 a.m. in the device's timezone on the day before the selected expiry date; reminders with the same date are grouped into one alert. Routine reminders use the times selected in Push reminders settings. The Worker sends generic notification text. Product and diary records remain in that browser's local database.

To configure the service:

1. Create a D1 database and copy its ID into `database_id` in `push-worker/wrangler.jsonc`:

   ```bash
   npx wrangler d1 create shelfcare-push
   ```

2. Generate VAPID keys. Keep the private key secret; never put it in the app build or commit it:

   ```bash
   npm run generate:vapid
   ```

3. Apply the schema and set Worker secrets. Set `ALLOWED_ORIGINS` to the exact site origins, comma-separated, without trailing slashes. Include `http://localhost:5173` and `http://localhost:3000` for local testing, `https://shelfcare.pages.dev`, and `https://hazelhidayah.github.io` as applicable.

   ```bash
   npx wrangler d1 migrations apply shelfcare-push --remote --config push-worker/wrangler.jsonc
   npx wrangler secret put VAPID_PUBLIC_KEY --config push-worker/wrangler.jsonc
   npx wrangler secret put VAPID_PRIVATE_KEY --config push-worker/wrangler.jsonc
   npx wrangler secret put VAPID_SUBJECT --config push-worker/wrangler.jsonc
   npx wrangler secret put ALLOWED_ORIGINS --config push-worker/wrangler.jsonc
   npx wrangler deploy --config push-worker/wrangler.jsonc
   ```

   Use a VAPID subject such as `mailto:you@example.com`. Wrangler prompts for each secret value. The deploy output includes the Worker URL.

4. Set the public build variable `VITE_PUSH_API_BASE` to that Worker URL (for example, `https://shelfcare-push.<your-worker-subdomain>.workers.dev`):
   - In Cloudflare Pages, add it as a production and preview build environment variable, then redeploy.
   - In GitHub, add an Actions variable named `PUSH_API_BASE` under **Settings → Secrets and variables → Actions → Variables**. The Pages workflow maps it to `VITE_PUSH_API_BASE`; run the workflow again after adding it.
   - For local development, put `VITE_PUSH_API_BASE=<Worker URL>` in an ignored `.env.local` file and restart the dev server.

   The Worker allows browser requests only from the origins listed in `ALLOWED_ORIGINS`. GitHub Pages uses the origin `https://hazelhidayah.github.io` even though the app path includes `/ShelfCare/`.

Push notifications require a supported browser and HTTPS (localhost is accepted for development). Browser permission can be revoked in browser settings; users can also turn the subscription off from ShelfCare's Push reminders settings. The Worker runs its scheduler every minute and keeps only device and reminder metadata needed for delivery.

### Quality checks

```bash
npm run lint
npx tsc --noEmit
npm test
npm audit --omit=dev
```

`npm test` creates a production build before running the architecture and rendered-output checks.

## Data and privacy

### Optional sign-in

ShelfCare can be used without an account. Optional email/password sign-in is handled by Supabase Auth; it stores account identity and authentication credentials with Supabase, but ShelfCare does not create Supabase tables or upload products, photos, routines, diary notes, profile details, or ingredient lists. The authentication session is stored separately from ShelfCare records in this browser. Signing out ends the current browser session and leaves local ShelfCare data untouched.

To enable account sign-in:

1. Create a Supabase project and enable email/password authentication.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from the project's Connect/API settings. The publishable key is intended for browser apps; never put a Supabase secret or service-role key in these variables.
3. In Supabase Authentication URL Configuration, set the site URL to your app and allow local and production login redirects, including `http://localhost:3000/**` and `https://shelfcare.pages.dev/**`.
4. Add the same `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as build environment variables in Cloudflare Pages, then rebuild the deployment.

The app includes registration, sign-in, password reset, and sign-out. Password reset and email confirmation links return to `/login`. See the [Supabase email/password guide](https://supabase.com/docs/guides/auth/passwords) and [redirect URL guide](https://supabase.com/docs/guides/auth/redirect-urls) for project configuration.

### Product dates and reminders

ShelfCare keeps two dates separate:

- **Printed expiry date:** the date printed on the product packaging.
- **Use-after-opening date:** the opening date plus the product's stated shelf life in months (for example, 6 months). Month-end dates are clamped to the last valid day of the destination month.

To use product-life tracking:

1. Add a product manually or review a barcode lookup, then enter its printed expiry date and/or shelf life after opening. Shelf life accepts 1–60 months.
2. Once opened, open the product details and choose **Mark opened today**, or enter/correct the opening date yourself. An opening date without a shelf life does not produce an after-opening expiry.
3. ShelfCare calculates the active expiry from whichever available date comes first: the printed expiry or the use-after-opening date. Product cards and expiry filters use that date. If neither date is available, older products continue to use their saved days-left estimate.
4. In product details, choose **Remind me on the printed expiry date** and/or **Remind me when opened shelf life ends**. Each choice creates its own event, so both can produce two alerts on different dates. The opened-life reminder becomes available once both an opening date and shelf life are set.
5. Choose **Add reminders to calendar** to review the file-import explanation, then choose **Download calendar file** to create the `.ics` file. This confirmation appears only when you ask to add reminders. ShelfCare does not request calendar access or add events directly; import the downloaded file into Apple Calendar, Google Calendar, or another calendar app. Each event includes an alert for 9 a.m. on the calendar day before its expiry date.

Product dates are stored as local calendar dates and are calculated using the device's current timezone. Calendar import and alert behavior can vary by calendar app and its notification settings. ShelfCare does not request calendar access or create calendar events directly. Calendar reminders are managed by the calendar app after you import the file. If you later change a product's dates or reminder choices, download and import an updated calendar file. Remove any old event in your calendar app to avoid duplicate alerts. Optional push reminders are separate: after explicit browser permission, the Worker sends generic expiry and routine alerts using the device's subscription and schedule metadata.

Ingredient lists can be added or edited after a product is on the shelf. Open the product and choose **Review ingredient notes** to open its ingredient page. Choose **Add list** or **Edit list** there and enter one ingredient per line. ShelfCare saves the list on the device and refreshes the ingredient notes from the saved list.

### Local storage and backups

On a fresh local run, ShelfCare starts with its included sample shelf and routines. Adding or editing products saves the full shelf, including those samples and the user's changes, to IndexedDB in that browser's profile; uploaded product photos are stored as blobs there too. If IndexedDB is unavailable, ShelfCare falls back to local storage. The app does not write user data into the cloned source-code folder: a browser-hosted app cannot safely write files into that folder, and keeping the data out of the repository prevents personal shelf details from being committed accidentally. This same browser-local storage model is used on localhost, GitHub Pages, and Cloudflare Pages.

On first use, compatible legacy values under the `shelflife.*` namespace are migrated into IndexedDB. Product records use the `shelflife.products.v5` schema; the product service upgrades supported earlier product records while preserving existing product fields. Storage schema upgrades are versioned and applied sequentially.

The app does not sync data between browsers or devices. A different browser, device, or deployment hostname has a separate data store. Export a backup before clearing site data or changing origin. **Data & backup** downloads a portable JSON file containing ShelfCare records and saved product images; unrelated browser data is excluded. Import/restore from backup is not currently supported.

The export includes:

- beauty products and favourites;
- routine steps and completion state;
- calendar check-ins;
- saved insights;
- profile and skin preferences;
- saved product images.

Removing browser storage removes local-only ShelfCare data, so local users should export a backup before clearing their browser or changing devices.

## Reliability safeguards

- Versioned storage envelopes reject incompatible saved data safely.
- Runtime guards validate products, routines, and calendar records.
- Feature modules cannot instantiate concrete adapters directly.
- Routine length is capped at 15 in both UI and service validation.
- Destructive routine actions keep at least one step.
- Product images have graceful fallbacks when a remote image fails.
- Service errors are shown with retry paths where recovery is possible.
- Production dependencies currently pass `npm audit --omit=dev` with zero known vulnerabilities.

## Roadmap

The next major ShelfCare update is a dedicated **Community** tab, making shared routines, product experiences, and recommendations easier to discover.

Future work also includes:

- encrypted cloud sync;
- real barcode/product catalogue integrations;
- backup import and account migration;
- expanded accessibility and device testing;
- optional personalised recommendations with transparent controls.

---

<div align="center">

Built around a simple idea: a kinder beauty routine starts with caring for what is already on your shelf.

</div>
