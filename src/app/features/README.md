# Features

One folder per feature. Routes are registered in `src/app/app.routes.ts`.

- `analysis/`: the analysis page with its three views (Fragen, Dashboard, Report): `composer/`
  (the question field and sample questions), `answer/`, `board/`, `builder/` (cross-tabs),
  `catalog/` (the dataset) and `state/` (the analysis machine and its session actor).
- `report/`: the report view and its PDF export.
- `shared/`: charts, cross-tab maths, the data MCP client, the session opener and session token.
- `login/`, `launch/`: the sign-in page and the app picker at `/apps` (local development; nothing links there).
- `brand-check/`: a dev aid that shows two brands side by side.

Run sessions through `LeanScopeSessionService` (`@leanscope/app-kit-angular`), and open the session
only through `shared/session-opener.ts`. Don't call the agent server directly from a feature.
