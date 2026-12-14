<div align="center">

# ShelfCare

### Know what you own. Use what you love.

A calm, mobile-first companion for makeup, skincare, routines, and better beauty habits.

![Next.js](https://img.shields.io/badge/Next.js-16.4-383838?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-F6D6CF?style=flat-square&logo=react&logoColor=383838)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-F6CAA0?style=flat-square&logo=typescript&logoColor=383838)
![Tests](https://img.shields.io/badge/tests-passing-F4DCC7?style=flat-square&logo=checkmarx&logoColor=383838)
![Mobile first](https://img.shields.io/badge/mobile-first-F8EDEB?style=flat-square&logo=pwa&logoColor=383838)

</div>

---

## What is ShelfCare?

**ShelfCare** is a play on *self care*: “shelf” represents the products a person already owns, while “care” represents the routines and habits built around them.

The app brings product tracking, expiry awareness, daily skin notes, and routines into one friendly space. It is designed to help people buy more thoughtfully, use products before they expire, and understand what works for their skin over time.

## Highlights

| | Feature | What it does |
|---|---|---|
| **Beauty shelf** | Organises skincare, makeup, haircare, and bodycare in cards or a compact list. |
| **Barcode lookup** | Looks up product details from a barcode, with manual entry as a fallback. |
| **Expiry tracking** | Tracks printed expiry dates and use-after-opening shelf life separately. |
| **Calendar reminders** | Exports selected product expiry reminders as calendar files you can add to your phone calendar. |
| **Daily check-ins** | Records skin condition, mood, products used, routine progress, and notes. |
| **Routine builder** | Keeps separate morning and night routines with up to 15 editable steps each. |
| **Insight notebook** | Saves useful daily insights for later reference. |
| **Calendar history** | Shows saved diary check-ins over time. |
| **Local data export** | Downloads a portable JSON backup containing only ShelfCare data. |

## Product principles

- **Local-first:** every feature works without creating an account.
- **Truthful storage:** the interface clearly explains that data stays in the current browser and can be exported.
- **Low-friction:** quick actions keep scanning, adding products, and daily logging close at hand.
- **Accessible:** visible focus states, readable contrast, labelled controls, and keyboard alternatives accompany touch gestures.
- **Resilient:** storage is versioned, service operations return typed results, and limits are enforced in both the interface and service layer.

> [!NOTE]
> The current build stores data only in the browser. Use Data & backup to download a portable copy before clearing browser storage or changing devices.

## Design language

ShelfCare uses warm, low-saturation colours with charcoal text and restrained elevation. Oat Inktrap gives headings personality; Lora keeps longer text comfortable to read.

| Token | Colour | Use |
|---|---|---|
| Soft Pink | `#F8EDEB` | Page foundation |
| Blush Pink | `#F6D6CF` | Interactive cards and selected states |
| Peach Orange | `#F6CAA0` | Highlights and calls to action |
| Cream Orange | `#F4DCC7` | Information surfaces |
| Paper | `#F9F9F9` | Inputs and raised content |
| Charcoal | `#383838` | Primary text and icons |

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

No application secrets or runtime database bindings are required. Cloudflare supplies `CF_PAGES_URL` during the build, so generated social metadata uses the correct production or preview address. ShelfCare data remains local to each browser origin; export existing data before moving between deployment hostnames.

### Quality checks

```bash
npm run lint
npx tsc --noEmit
npm test
npm audit --omit=dev
```

`npm test` creates a production build before running the architecture and rendered-output checks.

## Data and privacy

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

Product dates are stored as local calendar dates and are calculated using the device's current timezone. Calendar import and alert behavior can vary by calendar app and its notification settings. ShelfCare does not request calendar access, create calendar events directly, or send native push notifications; reminders are managed by the calendar app after you import the file. If you later change a product's dates or reminder choices, download and import an updated calendar file. Remove any old event in your calendar app to avoid duplicate alerts.

Ingredient lists can be added or edited after a product is on the shelf. Open the product and choose **Review ingredient notes** to open its ingredient page. Choose **Add list** or **Edit list** there and enter one ingredient per line. ShelfCare saves the list on the device and refreshes the ingredient notes from the saved list.

### Local storage and backups

ShelfCare stores data on the current browser origin. IndexedDB is the primary store for app records and product-image blobs, with local storage as a fallback. On first use, compatible legacy values under the `shelflife.*` namespace are migrated into IndexedDB. Product records use the `shelflife.products.v5` schema; the product service upgrades supported earlier product records while preserving existing product fields. Storage schema upgrades are versioned and applied sequentially.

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

- production authentication and encrypted cloud sync;
- real barcode/product catalogue integrations;
- push notifications for expiry and routine reminders;
- backup import and account migration;
- expanded accessibility and device testing;
- optional personalised recommendations with transparent controls.

---

<div align="center">

Built around a simple idea: a kinder beauty routine starts with caring for what is already on your shelf.

</div>
