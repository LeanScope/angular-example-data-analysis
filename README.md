# LeanScope example: survey data analysis

A dashboard for survey data, built on LeanScope: the user asks an analyst choreo questions about a
dataset (**Fragen**), pins findings to a board (**Dashboard**) and exports them as a **Report**.
The UI is German.

It is an Angular app on the **LeanScope App Kit**
([`@leanscope/app-kit-angular`](https://github.com/LeanScope/leanscope-app-kit)), grown from the
starter [angular-example-quickstart](https://github.com/LeanScope/angular-example-quickstart).

```
 While you build                              While the app runs
 ───────────────                              ──────────────────
 Coding agent (Claude Code, …)                This Angular app
   └─ LeanScope Agent Kit plugin                └─ @leanscope/app-kit-angular
        └─ LeanScope MCP Server                      └─ LeanScope Agent Server (REST + SSE)
             (models, test-runs and reads                 ├─ runs the choreo (the analyst)
              your choreos)                               └─ session MCP gateway → survey data server
```

## How it is opened

| Way | Who creates the session | Login |
|---|---|---|
| Embedded by a host application, in an iframe with `?sessionToken=…` | the host (`POST /api/v1/plugins/run-choreo`, with the data server's token in `mcpTokens`) | none |
| Launched from LeanScope as an app resource (Custom Agentic Session App) | the agent server, for the signed-in user | LeanScope account; a launch from LeanScope brings the login along |
| Local development | the agent server, for the app picked on the start page; or paste a session token at `/?variant=token` | LeanScope account, also with a token |

`/?variant=token` (also `/connect`) joins a running
session: paste its token or its whole address. It asks for a login first. The token never gets onto the app's address.

The survey data (catalog, cross-tabs, sample questions) always comes through the session's MCP
gateway: the session presents the data server's credential, the browser holds none. Only who starts
the session can give it one, in `mcpTokens`. **A launch from LeanScope passes none**, so a data server
that asks for a login answers "Missing Bearer token" there. For such a data server set
`variant = token` on the app resource (agent server 0.220.0): its tile then asks for the token of a
running session, e.g. one a host started.

## What you need

- Node.js 22.22.3+, 24.15+ or 26+ (`nvm use` reads `.nvmrc`)
- LeanScope Agent Server 0.216.0 or later, and a choreo with a survey data MCP server.
- For your coding agent: a LeanScope **personal team-repos access token** (https://app.leanscope.ai/ →
  your avatar, top-right).

## Get started

1. `npm install`
2. Copy `.env.example` to `.env` and fill in the login's URL and anon key yourself, not through the
   agent. `.env` is gitignored, and neither value is a secret.
3. Connect your coding agent: open the folder in Claude Code, accept the Agent Kit plugin, enter
   your token when it asks and start a new session. Other clients: see below.
4. `npm start` and open http://localhost:4202. The port is this app's own, so it runs next to the
   quickstart (4200) and the group discussion example (4201). After
   the login it lists the app resources that open at this address: those whose own theme has
   `uiBaseUrl = http://localhost:4202/` (agent server 0.224.0). An app resource with `variant = token`
   goes on to the page for a session token. `/apps` lists the apps of every address.

A choreo without an app resource runs locally when `.env` also names it
(`LEANSCOPE_CHOREO_SCENARIO_GUID`, `LEANSCOPE_REPOSITORY_ID`); `/` then always opens this choreo.
`/setup` lists what the login still needs.

Hosting on a (sub)domain of its own and installing it as an app resource:
[docs/hosting-apps.md](docs/hosting-apps.md), [docs/apps-contract.md](docs/apps-contract.md).

## Analyse view

On desktop, the panel button at the top left of **Fragen** hides or shows the **Datensatz**
column with an animated transition. Its search and expanded question stay intact when it is
closed. On smaller screens the column stays hidden. Reduced-motion settings disable the animation.
All-uppercase variable labels are displayed in title case; their original values remain unchanged.

The catalog matches questionnaire questions to columns in all dataset partitions. It supports
the data server's extracted pipe-table and tab-separated spreadsheet formats; other layouts may
need additional parsing. Cross-tabs join the necessary partitions using the server's join column.
Spreadsheet questions with multidimensional columns, numeric fields or unresolved external
answer lists are not offered in the cross-tab builder, but remain available in the catalog.

## Brand colours

The default brand uses `#c51a1b` as its primary colour, expressed as
`oklch(52.693% 0.202279 27.67732)`; `centigrade` shows a second brand (OEM branding). The `--brand-lightness`, `--brand-chroma` and `--brand-hue`
primitives of the app kit's design tokens (`@leanscope/app-kit-angular/styles/tokens`) can be overridden by the
[brand packs](public/brands/). Hover, soft tint, focus and chart/section colours remain derived
from the tokens; components do not need their own colour overrides.
Disabled buttons remain faded; enabled primary buttons use the full primary colour.

## Project layout

```
.env.example                   names of the settings; copy to .env (gitignored) and fill in
.claude/settings.json          enables the LeanScope Agent Kit plugin for Claude Code
AGENTS.md, CLAUDE.md           instructions and workflow for coding agents
docs/                          apps contract, hosting, session binding
public/brands/                 brand packs: default, centigrade
src/environments/environment.ts  agent server URL (committed); settings from .env at build time
src/app/features/
  analysis/                    the page: composer, answers, board, cross-tab builder, catalog, state
  report/                      the report and its PDF export
  shared/                      charts, cross-tabs, data MCP client, session opener
  login/, launch/              sign-in, the start page's guard, where an app opened directly starts
src/app/pages/                 /setup and the debug session view
```

The generic code (session, login, launch, session MCP gateway, session LED, design system) is not
in this repository: it is the package `@leanscope/app-kit-angular`.

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Dev server on http://localhost:4202 |
| `npm test -- --watch=false` | Unit tests (Vitest) |
| `npm run build` | Production build, laid out in `dist/site` |
| `npm run connect:claude` | Optional: stores your coding agent's token in the Agent Kit plugin in Claude Code, if you keep it in `.env` (`LEANSCOPE_PERSONAL_TEAM_REPOS_ACCESS_TOKEN`) |
| `npm run update:plugin` | Pulls the newest Agent Kit plugin into every coding agent that has it: Claude Code, GitHub Copilot in VS Code, Cursor (Copilot CLI and Codex: prints the command). `-- --clients vscode` limits it to one |

## Security

The app holds no secret: no LeanScope token, no LLM key, no MCP token. A user signs in with their
LeanScope account, or a host hands over a `sessionToken`, which authorizes the session's routes
including the MCP gateway. Everyone who can open a session spends the agent server's LLM keys.

## Other coding agents

The plugin setup above is for Claude Code. For other clients, run the Agent Kit's setup script:

```sh
npx -y github:leanscope/leanscope-agent-kit --clients vscode        # GitHub Copilot in VS Code
npx -y github:leanscope/leanscope-agent-kit --clients copilot-cli
npx -y github:leanscope/leanscope-agent-kit --clients codex
npx -y github:leanscope/leanscope-agent-kit --clients cursor
```

To diagnose a connection: `npx -y github:leanscope/leanscope-agent-kit --check --clients <client>`.
Details are in the [Agent Kit README](https://github.com/leanscope/leanscope-agent-kit).

To update the plugin later, run `npm run update:plugin`. VS Code and Cursor don't update it on
their own.

## License

[MIT](LICENSE)
