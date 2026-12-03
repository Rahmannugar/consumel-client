# Consumel Client

Consumel is an infrastructure for usage-based billing. It helps SaaS companies
meter usage, manage customer balances and entitlements, apply pricing rules,
and connect usage data to the payment providers they already use.

This repository contains `consumel.com`, including the public website and the
customer-facing web application.

## Technology

- Next.js 16 and React 19
- TypeScript
- Tailwind CSS 4
- shadcn UI primitives
- ByteDatePicker for date and date-range selection
- Motion and GSAP
- Biome
- Bun 1.4

## Interface Conventions

- Use ByteDatePicker for calendar dates and date ranges. Do not introduce a
  second date-picker library for feature-local convenience.
- Use Recharts through the shadcn chart layer for authenticated product charts.
  Add the dependency with the first real chart workflow rather than carrying an
  unused package.
- Request aggregated time-series buckets from the server. Do not send an
  unbounded event history to the browser for client-side aggregation.
- Keep exact records in tables and use charts for trends and comparisons.
- Every chart must support responsive layouts, Light and Dark modes, accessible
  labels, tooltips where useful, and deliberate loading, empty, and error states.

## Local Development

Install the Bun version declared in `package.json`, then install the locked
dependencies:

```bash
bun install --frozen-lockfile
```

Start the development server:

```bash
bun run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Validation

Run formatting, lint, and TypeScript checks:

```bash
bun run check
```

Build the production application:

```bash
bun run build --webpack
```

Run the complete CI and deployment verification:

```bash
bun run verify:build
```

This runs Biome checks, then one production webpack build with Next.js's
built-in TypeScript checking. GitHub runs this command for pushes to
`development`; pull requests do not start another run. The existing Vercel Git
integration runs the same command for `main` and publishes only after success.
`vercel.json` configures the locked dependency install and build command.
GitHub does not repeat client verification on `main`.

## Contact

[Book a 30-minute meeting with the Consumel team](https://cal.com/rahmannugar/30min).

## License

Licensed under the [Apache License 2.0](LICENSE).
