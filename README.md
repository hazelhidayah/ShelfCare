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

When adding a product, enter its printed expiry date and (optionally) the number of months it remains usable after opening. You can mark it opened and set or correct its opening date from the product details. ShelfCare uses the earlier of the printed expiry and calculated opened-life date when showing expiry status and filtering products. Products without a date continue to use the legacy days-left estimate.

Reminder choices are stored per product. Open its details, enable the relevant reminder, and choose **Download calendar reminder**. The `.ics` file includes an all-day event and an alert at 9 a.m. on the calendar day before the expiry date. Add the file to Apple Calendar, Google Calendar, or another phone calendar to receive its alerts. Dates follow the device's current timezone. ShelfCare is a browser app and does not send native push notifications or run scheduled alerts while closed. Opening a product starts its after-opening calculation from the saved opened date.

Local data is stored under namespaced `shelflife.*` browser-storage keys for compatibility with earlier prototypes. Exporting data collects only keys inside that namespace; unrelated browser data is excluded.

The export includes:

- beauty products and favourites;
- routine steps and completion state;
- calendar check-ins;
- saved insights;
- profile and skin preferences.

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
