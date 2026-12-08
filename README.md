<p align="center">
  <img src="./docs/logo.png" alt="Aurum Vault Logo" width="88" height="88" />
</p>

<h1 align="center">AURUM VAULT</h1>

<p align="center">
  <strong>Personal Savings &amp; Intelligence OS — Web (Next.js) &amp; Mobile (Flutter)</strong>
</p>

<p align="center">
  An obsidian-and-gold personal finance workspace for managing monthly salary, bank balance, EMIs, bills, debts, family allowances, daily expenses, savings goals, hobbies, net worth, forecasting, and AI financial guidance across both web and mobile.
</p>

---

## Preview

<p align="center">
  <img src="./docs/screenshots/web-savings-goals.png" alt="Aurum Vault Web Dashboard — Savings Goals &amp; Core Vault" width="100%" />
</p>

---

## Introduction

**Aurum Vault** unifies day-to-day money management with forward-looking wealth intelligence in a single dark-mode experience:

- **Core Vault** handles daily cashflow: live Bank Balance &amp; Salary tracking (with flexible salary credit check-in), 1-tap quick expenses &amp; custom categories, cashback/earnings with instant bank sync, monthly/yearly budgets with rollover &amp; daily safe allowance, EMIs with prepayment/foreclosure simulation, monthly bills, personal debts/receivables, scheduled family home allowances, savings goals with emergency fund runway, and a media-backed hobby tracker.
- **Intelligence OS** turns your ledger into insights: Net Worth tracking &amp; asset holdings, daily/weekly/MoM Expense Analytics with anomaly detection, 3/6/12-month Cashflow Forecasting with low-balance warnings, and an AI Financial Assistant grounded in your real monthly data.
- **Target Invoices &amp; Statements**: Export full monthly PDF &amp; CSV statements as well as individual PDF receipts for Goals, Debts, EMIs, Bills, and Home Allowances.

---

## Mobile App Navigation Architecture (`mobile/`)

Designed specifically for mobile ergonomics without crowding the bottom bar:

- **Minimal Bottom Navbar (4 icons only)**:
  - `Home` (Overview &amp; Pulse)
  - `Expenses` (Daily Spend &amp; 1-Tap Quick Log)
  - `Goals` (Savings Goals &amp; Emergency Runway)
  - `Vault` (Vault &amp; Intelligence Hub for all remaining sections)
- **AppBar Quick Actions**:
  - **Drawer Menu** (full Core Vault + Intelligence OS list, Bank Balance &amp; Salary summary, Full Invoice, Reset Monthly Dues, Server URL, Sign Out)
  - **Month Switcher** (`&lt; MMM yyyy &gt;`)
  - **Quick Add (`+`)** for instant Quick Expense or Quick Earning
  - **AI Assistant** shortcut icon
  - **Invoice / Statement** icon
  - **Salary &amp; Balance** settings icon

---

## Project Structure

```text
AURUM-VAULT-UI/
├── docs/                                # Documentation assets (logo & screenshots)
│   ├── logo.png
│   ├── logo.svg
│   └── screenshots/
│       └── web-savings-goals.png
├── src/                                 # Next.js 16 Web Application (React 19 + Tailwind CSS)
│   ├── app/
│   │   ├── api/[...path]/route.ts       # Same-origin proxy to NestJS backend API
│   │   ├── reset-password/page.tsx      # Password recovery route
│   │   ├── globals.css                  # Obsidian & Gold design tokens
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/                      # All Web UI sections, charts & modals
│   │   ├── SavingsApp.tsx               # Main web shell & sidebar
│   │   ├── OverviewSection.tsx
│   │   ├── ExpensesSection.tsx
│   │   ├── EarningsSection.tsx
│   │   ├── BudgetsSection.tsx
│   │   ├── CommitmentsSection.tsx
│   │   ├── DebtHomeSection.tsx
│   │   ├── GoalsSection.tsx
│   │   ├── HobbyTrackerSection.tsx
│   │   ├── NetWorthSection.tsx
│   │   ├── AnalyticsSection.tsx
│   │   ├── ForecastSection.tsx
│   │   ├── AssistantSection.tsx
│   │   └── ...
│   └── lib/                             # API client, TypeScript types, icons & PDF/CSV invoices
├── mobile/                              # Flutter Mobile Application (Android / iOS / Desktop / Web)
│   ├── pubspec.yaml
│   ├── android/                         # Android manifest & Gradle config
│   ├── ios/                             # iOS runner config
│   ├── test/                            # Flutter widget tests
│   └── lib/
│       ├── main.dart                    # App entry point
│       ├── theme/aurum_theme.dart       # Obsidian & Gold Material 3 theme
│       ├── models/vault_models.dart     # Full API data models
│       ├── services/
│       │   ├── api_service.dart         # REST client, JWT session & configurable Server URL
│       │   └── invoice_service.dart     # PDF & CSV generation/printing/sharing
│       ├── state/vault_controller.dart  # Reactive app state controller
│       ├── utils/icon_mapper.dart       # Dynamic category icon mapping
│       ├── widgets/
│       │   ├── aurum_charts.dart        # CustomPainter Trend, Bar & Donut charts
│       │   ├── aurum_widgets.dart       # Reusable cards, badges, sheets & pickers
│       │   └── modals/                  # Profile, Invoice & Category Manager sheets
│       └── screens/
│           ├── auth_screen.dart         # Sign In, Sign Up, Forgot/Reset Password & Server URL
│           ├── vault_shell.dart         # 4-item Bottom Nav + AppBar Actions + Drawer + Hub
│           └── sections/                # All 12 Core Vault & Intelligence OS screens
├── package.json                         # Web scripts + root mobile convenience scripts
├── next.config.ts
├── tsconfig.json
└── eslint.config.mjs
```

---

## Feature Parity (Web &amp; Mobile)

| Module | Group | Highlights |
| --- | --- | --- |
| **Overview** | Core Vault | Hero Balance &amp; Salary cards, Salary Credited toggle, Cash-Flow Allocation bar, Pending Dues actions, Budget &amp; Intelligence pulses |
| **My Expenses** | Core Vault | 1-Tap Quick Log chips, daily allowance bar, category filter, search, CRUD, custom categories &amp; icon picker |
| **Earnings &amp; Cashback** | Core Vault | 1-Tap cashback presets, instant Bank Balance preview &amp; sync, category filters, CRUD |
| **Budgets &amp; Limits** | Core Vault | Monthly/yearly caps, rollover toggle, month overrides, recommended budget apply, bulk &amp; per-category limits, savings % trend |
| **EMIs &amp; Bills** | Core Vault | EMI tenure progress, Foreclosure &amp; Prepayment simulator, payment history, Bill categories, autopay, PDF receipts |
| **Debt &amp; Home** | Core Vault | Personal debts/receivables with partial repayments, recurring/custom-interval Home Allowance schedules, PDF invoices |
| **Savings Goals** | Core Vault | Emergency Fund 6-month runway tracker, smart recommendations, goal pace ETA, contributions, PDF invoices |
| **Hobby Tracker** | Core Vault | Movies, Travel, Series, Books, Games &amp; Wishlist with live internet media lookup, status cycling &amp; ratings |
| **Net Worth** | Intelligence OS | Net Worth history chart, asset composition donut chart, holdings CRUD (`BANK`, `CASH`, `INVESTMENT`, `GOLD`, `PROPERTY`) |
| **Expense Analytics** | Intelligence OS | Daily/Weekly/6-Month charts, category distribution, MoM comparison &amp; spending anomaly detection |
| **Forecasting** | Intelligence OS | 3M/6M/12M balance &amp; net worth projections, low-balance warnings, pre/post-salary upcoming deductions |
| **AI Assistant** | Intelligence OS | Grounded conversational financial Q&amp;A with quick audit prompts &amp; highlight chips |

---

## Getting Started

### 1. Web App (Next.js)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Configure `API_URL` or `NEXT_PUBLIC_API_URL` to point to your NestJS Aurum Vault backend (defaults to `http://localhost:4000/api`).

Production build &amp; lint:

```bash
npm run lint
npm run build
```

### 2. Mobile App (Flutter)

Prerequisites: Flutter SDK `3.22+` and Dart `3.4+`.

```bash
cd mobile
flutter pub get
flutter run
```

To configure the backend URL at build time:

```bash
flutter run --dart-define=API_URL=https://your-backend-url/api
```

You can also change the backend **Server URL** directly inside the app via the DNS/Server icon on the Sign-In screen or from the Vault Drawer (`http://10.0.2.2:4000/api` is used by default on Android emulators).

### Root Convenience Scripts

```bash
npm run web:dev        # Start Next.js dev server
npm run web:build      # Production build for Next.js web app
npm run mobile:get     # flutter pub get in mobile/
npm run mobile:analyze # flutter analyze in mobile/
npm run mobile:test    # flutter test in mobile/
npm run mobile:run     # Launch Flutter mobile app
npm run mobile:apk     # Build release Android APK
```
