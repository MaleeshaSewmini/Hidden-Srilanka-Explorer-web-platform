# Hidden Lanka Explorer

**Hidden Lanka Explorer** is a full-stack travel and community platform for discovering, planning, and sharing hidden places across Sri Lanka. It combines destination discovery, interactive maps, trip planning, community features, and AI-powered recommendations.

> Live application and source: [Hidden-Srilanka-Explorer-web-platform](https://github.com/MaleeshaSewmini/Hidden-Srilanka-Explorer-web-platform)

---

## Table of Contents

- [Features](#features)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Secrets Management](#secrets-management)
- [Code Quality and Type Safety](#code-quality-and-type-safety)
- [Supabase Setup](#supabase-setup)
- [Gemini AI Setup](#gemini-ai-setup)
- [Available Scripts](#available-scripts)
- [Application Routes](#application-routes)
- [Database](#database)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)

---

## Features

### Destination Discovery

- Browse Sri Lankan destinations and lesser-known places.
- Filter or search places by location and interests.
- View detailed place pages with destination information.
- Explore destinations using an interactive Leaflet map.
- Browse curated demo and published destination data.

### Interactive Map Experience

- Explore destinations on a responsive map interface.
- View place markers and spatial information.
- Access location-oriented discovery directly from the map page.
- Use map components built with React Leaflet and Leaflet.

### Trip Planning

- Create and manage personalized trips.
- Add destinations to trip plans.
- Organize an itinerary and trip activities.
- View and update saved trips from the dashboard.
- Keep trip state available through the application context.

### AI Travel Guide

- Ask the AI Guide travel-related questions.
- Receive destination recommendations grounded in approved Supabase data.
- Get guidance based on the available destination fields.
- Avoid unsupported guesses when fees, facilities, safety details, or other facts are unavailable.
- Configure the Gemini model and API key through environment variables.

### Authentication and Accounts

- Sign in and sign out through Supabase authentication.
- Connect users to profiles and protected account areas.
- Support authentication callback handling.
- Access personalized dashboard and profile features.

### User Profiles

- View and manage a traveler profile.
- Connect user activity with trips and community participation.
- Organize account information in one dedicated profile area.

### Community and Social Features

- Share and explore community activity.
- Review and discover places through the community experience.
- Follow community participation and engagement features.
- Read community guidelines before contributing.

### Reviews and Ratings

- View place-related reviews.
- Share travel opinions and destination experiences.
- Connect reviewed places with destination discovery.

### Gamification and Badges

- Earn badges for travel and community activity.
- Discover badge requirements and progression logic.
- Represent achievements in user-facing profile experiences.

### Notifications

- Display notification components for user activity.
- Keep account and community updates accessible in the interface.

### Dashboard

- View a central summary of trips and traveler activity.
- Navigate quickly to destinations, trips, community, map, and profile areas.
- Use a personalized area for signed-in travelers.

### Responsive and Accessible Interface

- Responsive layouts for desktop, tablet, and mobile screens.
- Reusable UI components for consistent design.
- Tailwind CSS styling with custom global styles.
- Lucide and React Icons for interface iconography.

---

## Technology Stack

| Area | Technology |
|---|---|
| Frontend framework | Next.js 16 (App Router) |
| UI library | React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS 4 and CSS |
| Authentication and database | Supabase |
| Maps | Leaflet and React Leaflet |
| AI recommendations | Google Gemini API via `@google/genai` |
| Email | Resend |
| Icons | Lucide React and React Icons |
| Linting | ESLint 9 |

---

## Project Structure

```text
Hidden-Srilanka-Explorer-web-platform/
├── README.md
└── hidden-lanka-explorer/
    ├── app/                  # Next.js routes, pages, layouts, and API handlers
    ├── components/           # Reusable and feature-specific React components
    ├── lib/                  # Supabase clients, queries, types, AI, trips, and badges
    ├── public/               # Static assets and images
    ├── supabase/migrations/  # PostgreSQL/Supabase database migrations
    ├── .env.example          # Example environment configuration (safe placeholders only)
    ├── .gitignore            # Ignores local secrets, dependencies, and build output
    ├── eslint.config.mjs     # ESLint configuration
    ├── tsconfig.json         # TypeScript compiler settings, including strict mode
    ├── package.json          # Dependencies and npm scripts
    └── next.config.ts        # Next.js configuration
```

---

## Getting Started

### Prerequisites

- Node.js 20 or newer
- npm
- A Supabase project
- A Google Gemini API key for AI recommendations

### Installation

1. Clone the repository:

```bash
git clone https://github.com/MaleeshaSewmini/Hidden-Srilanka-Explorer-web-platform.git
cd Hidden-Srilanka-Explorer-web-platform/hidden-lanka-explorer
```

2. Install dependencies:

```bash
npm install
```

3. Create local environment configuration:

```bash
cp .env.example .env.local
```

4. Add your Supabase and Gemini values to `.env.local`.

5. Start the development server:

```bash
npm run dev
```

6. Open [http://localhost:3000](http://localhost:3000).

---

## Environment Variables

Create `.env.local` inside `hidden-lanka-explorer` using `.env.example` as a template:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public URL of your Supabase project. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public/anonymous Supabase publishable key. |
| `GEMINI_API_KEY` | Server-side Google Gemini API key. Never prefix this value with `NEXT_PUBLIC_`. |
| `GEMINI_MODEL` | Gemini model identifier used for AI recommendations. |

`.env.example` is a template containing placeholder values, not real credentials. Copy it to `.env.local` for local development and replace the placeholders with your own values.

---

## Secrets Management

- Never commit `.env.local`, real API keys, passwords, database credentials, or private tokens.
- The project `.gitignore` ignores `.env*` files while explicitly allowing `.env.example` to be committed. Keep that example limited to variable names and safe placeholders.
- Treat every variable prefixed with `NEXT_PUBLIC_` as browser-visible. Only use that prefix for values intended to be public. Supabase Row Level Security (RLS) policies must protect data; a publishable key is not a substitute for authorization.
- Keep `GEMINI_API_KEY` server-side and out of client components, browser code, logs, and error messages. Do not expose it through a `NEXT_PUBLIC_` variable.
- For production and preview deployments, configure credentials in your hosting provider's environment-variable/secret settings (for example, Vercel Project Settings → Environment Variables), not in source files. Limit each secret to the environments that need it.
- If a credential is accidentally committed or exposed, revoke/rotate it with its provider immediately. Removing it in a later commit does not make the exposed credential safe.

---

## Code Quality and Type Safety

The project includes configuration for common TypeScript and Next.js code-quality checks:

- **ESLint:** `eslint.config.mjs` uses the Next.js Core Web Vitals and TypeScript configurations. Run `npm run lint` before opening a pull request or deploying.
- **TypeScript:** `tsconfig.json` enables `strict` mode. Run `npx tsc --noEmit` from `hidden-lanka-explorer` to check types without generating output.
- **Git ignore rules:** `.gitignore` excludes dependencies, generated Next.js/build files, logs, and local environment files while keeping `.env.example` tracked.

There is no separate Prettier configuration in the project at this time. ESLint provides linting, but it is not a replacement for a dedicated code formatter. If the team adopts Prettier, add its configuration and scripts here so contributors can use the same formatting rules.

---

## Supabase Setup

1. Create a Supabase project.
2. Open the SQL editor or Supabase CLI.
3. Apply the SQL migrations from:

```text
hidden-lanka-explorer/supabase/migrations/
```

4. Configure authentication redirect URLs for local development and production.
5. Add the Supabase project URL and publishable key to `.env.local`.
6. Add or publish destination records before testing AI recommendations.

The application uses Supabase for authentication and server/client data access. Only approved or published destination records should be used to ground AI responses.

---

## Gemini AI Setup

1. Create a Google AI Studio API key.
2. Add `GEMINI_API_KEY` to `.env.local`.
3. Optionally set `GEMINI_MODEL` to a supported Gemini model.
4. Restart the Next.js development server.

The Gemini key is used by the server-side API route and must remain private.

Example questions:

- “Suggest an easy hike.”
- “What are the entrance fees?”
- “Find a quiet place for a family visit.”
- “What facilities are available near this destination?”

---

## Available Scripts

Run these commands from `hidden-lanka-explorer`:

| Command | Description |
|---|---|
| `npm run dev` | Start the Next.js development server. |
| `npm run build` | Create a production build. |
| `npm run start` | Run the production build locally. |
| `npm run lint` | Run ESLint checks. |
| `npx tsc --noEmit` | Check TypeScript types without emitting files. |

---

## Application Routes

| Route | Purpose |
|---|---|
| `/` | Home and destination discovery entry page. |
| `/places` | Browse and explore destinations. |
| `/map` | Interactive map-based destination exploration. |
| `/trips` | Create and manage trip plans. |
| `/community` | Community activity and social discovery. |
| `/community-guidelines` | Community participation rules. |
| `/dashboard` | Personalized traveler dashboard. |
| `/profile` | User profile and account information. |
| `/auth` | Authentication pages and callbacks. |
| `/terms` | Terms and legal information. |

API routes are located under `app/api/`.

---

## Database

The project includes PostgreSQL migrations for Supabase under:

```text
hidden-lanka-explorer/supabase/migrations/
```

Typical application data includes destinations, profiles, trips, reviews, community activity, badges, and notification-related records. Review the migrations before making schema or data changes.

---

## Deployment

### Vercel

1. Import this GitHub repository into Vercel.
2. Set the project root directory to `hidden-lanka-explorer`.
3. Configure:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` if needed
4. Configure Supabase authentication redirect URLs for the deployed domain.
5. Build and deploy the application.

### Production Checks

- Use environment-specific Supabase projects or credentials.
- Configure an allowed production callback URL in Supabase.
- Keep private server keys out of browser-exposed variables.
- Run `npm run lint`, `npx tsc --noEmit`, and `npm run build` before deploying.

---

## Contributing

1. Fork the repository.
2. Create a feature branch:

```bash
git checkout -b feature/your-feature-name
```

3. Make and test your changes.
4. Run lint, type, and build checks:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

5. Commit your changes and open a pull request.

Please keep features accessible, responsive, and consistent with the existing Next.js and Supabase architecture.

---

## License

Add a license file to the repository if you want to define reuse and distribution terms clearly. No license is currently declared in the repository metadata.
