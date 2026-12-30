# Release notes

## 0.16.4 — 2026-12-30

- **The page no longer moves when dragged past its edge**, on a phone or with a trackpad.
- The app installs `@leanscope/app-kit-angular` and `@leanscope/app-kit-utils` 1.0.0-rc.16.

## 0.16.3 — 2026-12-30

- **The session countdown no longer stops at 0:00 while the session runs.** Launching the app again restarts
  the session's clock, and the countdown follows it. That needs agent server 0.226.0; with an older one the
  countdown disappears at 0:00 when the session goes on.
- **The app notices when it missed the session's end**, e.g. while the device slept, and says that it is over.
- The app installs `@leanscope/app-kit-angular` and `@leanscope/app-kit-utils` 1.0.0-rc.15.

## 0.16.2 — 2026-12-30

- **The account is the right-most item of the top bar**, after the LeanScope logo, smaller and on white.
- **The session light's hover tip shows its QR code again**; in production builds it was an empty square.
- **A sideways swipe on a trackpad no longer leaves the app.**
- The app installs `@leanscope/app-kit-angular` and `@leanscope/app-kit-utils` 1.0.0-rc.14.

## 0.16.1 — 2026-12-29

- **The list of apps moves while it is read**: the brand's busy line, as in the chat, stands before the
  text (`@leanscope/app-kit-angular` 1.0.0-rc.12).

## 0.16.0 — 2026-12-29

- **Opened directly, the app lists the apps that open at its own address** after the login, and starts the
  one picked. For local testing, give an app resource of its own the theme setting
  `uiBaseUrl = http://localhost:4202/`.
- **For the data:** an app resource with `variant = token` still goes on to the page for a session token, as
  a session started here has no login for a survey data server that asks for one. The list links to that
  page, too (`/?variant=token`).
- Needs agent server 0.224.0. With an older one no app matches, and "Alle Apps zeigen" lists every app.
- The list is the kit's `AppsPage`; `/apps` uses it for the apps of every address.
- The app installs `@leanscope/app-kit-angular` and `@leanscope/app-kit-utils` 1.0.0-rc.11.

## 0.15.0 — 2026-12-29

- **Opened directly, the app asks for the token of a running session** after the login. It used to list
  every app of every repository the user reaches. Opening it from LeanScope is unchanged. The list is
  still at `/apps` for local development, but nothing links there.
- **"Home" and the logo stay in the open session**: they lead to "Fragen". They used to leave it.
- **`/setup` asks only for the login's two values.**
- The app installs `@leanscope/app-kit-angular` and `@leanscope/app-kit-utils` 1.0.0-rc.10.

## 0.14.1 — 2026-12-29

- **`.env.example` lists only what the app needs**: the login's URL and anon key, and optionally the
  brand and another agent server. Gone are the choreo guid and the repository id (the session names
  both), and the token and LLM keys of the coding agent (the app never read them).
- An existing `.env` keeps working. For local development it may still name a choreo and a
  repository, and `npm run connect:claude` still reads the token and keys from it.

## 0.14.0 — 2026-12-29

One frame for this app and the group discussion; it comes from the App Kit.

- **New top bar**: logo, breadcrumb, the session's light without a text (its meaning is in the hover
  tip), the user's picture with "Abmelden", and the LeanScope logo, which links to leanscope.ai. It is
  hidden inside a host's iframe. The picture is the user's Gravatar, or else the initials.
- **"Home" leads to `/apps`**, and picking another app there opens that app's session.
- **A login is always needed**, also with the token of a running session: pasted at `/?variant=token`,
  scanned as a QR code, or on the address. The session then opens right away. Only inside a host's
  iframe is the token still enough.
- **Launched from LeanScope, the app takes the login along** (agent server 0.222.0): no second login.
  It lasts about an hour. The session goes on after that; opening another app then asks for a login.
- The tabs keep their place in every view, and one white pill slides between them.
- **The warm gradient is the background everywhere**, also behind the report, and no box shows around
  the question field.
- The PDF of the report no longer ends with an empty page.
- The app installs `@leanscope/app-kit-angular` and `@leanscope/app-kit-utils` 1.0.0-rc.9.

## 0.13.0 — 2026-12-28

- **`/?variant=token` opens the page that joins a running session**, `/?variant=login` the login
  (unless the user is signed in already). An app resource in LeanScope can set `variant` (agent
  server 0.220.0): its tile then starts with that page, not with the session of the launch.
- The links to that page lead to `/?variant=token`, so reloading it works on a web host that serves
  only `/`. `/connect` still works.
- **Corrected:** the README and `AGENTS.md` said that a launch from LeanScope gets the data server's
  credential from the choreo's MCP Server resource. It does not: only a host that starts the session
  passes one (`mcpTokens`). For the tile of the app, set `variant = token` on the app resource.
- The app installs `@leanscope/app-kit-angular` and `@leanscope/app-kit-utils` 1.0.0-rc.8.

## 0.12.1 — 2026-12-28

- **Nothing here is made for Netlify any more.** `netlify.toml` is gone, and so is `APP_BASE_PATH`
  (building for a path on a shared domain). The build still puts the app into `dist/site`, for any
  static host; `docs/hosting-apps.md` says what the host has to do.
- The app installs `@leanscope/app-kit-angular` and `@leanscope/app-kit-utils` 1.0.0-rc.7.

## 0.12.0 — 2026-12-28

- **Connect to a running session at `/connect`.** A masked field takes the token, or the whole
  address, of a session that is already running; no login is needed. The token never gets onto the
  app's address. The login page, `/apps` and `/setup` link to it.
- `/setup` no longer has a field of its own, which showed the token and put it on the address.
- `?sessionToken=…` works as before.
- The app installs `@leanscope/app-kit-angular` and `@leanscope/app-kit-utils` 1.0.0-rc.6.

## 0.11.4 — 2026-12-25

- **The answer card's frame and the thinking card come from the library.** `app-answer-card`
  puts its finding into `ls-chat-answer-card`, and the card while an answer is worked on is
  `ls-chat-thinking-card` (`@leanscope/app-kit-angular/chat`, 1.0.0-rc.5), which also counts
  the seconds. Two things change: the icon before a question is in the accent colour, and screen
  readers no longer hear the seconds tick.
- The app installs `@leanscope/app-kit-angular` and `@leanscope/app-kit-utils` 1.0.0-rc.5.

## 0.11.3 — 2026-12-25

- **The question field is the library's.** `app-ask-bar` is now a thin wrapper around
  `ls-chat-composer` (`@leanscope/app-kit-angular/chat`, 1.0.0-rc.4), which gained the context
  chip ("Bezieht sich auf: …") and the drop target. What stays here is what a dropped answer
  value does to the question. Nothing is meant to change on the screen.
- The app installs `@leanscope/app-kit-angular` and `@leanscope/app-kit-utils` 1.0.0-rc.4.

## 0.11.2 — 2026-12-25

- **The example questions and the loading line come from the library.** The example cards, their
  drawer and the loading line were copies this app shared with the group discussion. They are
  now `ls-chat-examples` and `ls-chat-examples-drawer` (`@leanscope/app-kit-angular/chat`)
  and `ds-loading-line` (`…/design-system`). Nothing changes on the screen. The question field
  stays here: it also takes answer values dragged from the catalog.
- The app installs `@leanscope/app-kit-angular` and `@leanscope/app-kit-utils` 1.0.0-rc.3.

## 0.11.1 — 2026-12-25

- **The build scripts come from a package.** The copies in `scripts/` (`run-ng`, `sync-env`,
  `check-brand`, `check-token`, `update-plugin`) are gone; the app installs
  `@leanscope/app-kit-utils` and its npm scripts call the commands `leanscope-ng`,
  `leanscope-env`, `leanscope-check-brand`, `leanscope-check-token` and
  `leanscope-update-plugin`. `npm start`, `npm run build`, `npm test` and
  `npm run connect:claude` work as before. To see which names `.env` sets, run
  `npx leanscope-env` (names only, never values).
- The app installs `@leanscope/app-kit-angular` 1.0.0-rc.2 (no change in the library itself).

## 0.11.0 — 2026-12-24

The dashboard as it grew in a private fork is back in this repository, and it now runs on the
LeanScope App Kit. (The entries below, 0.5.0 to 0.10.6, were made in that fork.)

- **On the package.** The copied generic code (`src/app/leanscope/`, `src/app/design-system/`) is
  gone; the app installs `@leanscope/app-kit-angular` 1.0.0-rc.1. What the dashboard had added to
  its copy (session lifetime and failure cause, session MCP gateway, session LED, chart theme)
  went into the package.
- **Two more ways to open it.** Besides a host that embeds it with `?sessionToken=…` (unchanged),
  the app is now a LeanScope app resource: `?repo=…&app=…` launches it for the signed-in user, and
  `/apps` lists the app resources after login. In local development it runs the choreo in `.env`.
  `SessionOpener` is the one place that decides.
- **Routes.** The analysis is at `/` (old `/analyse` and `/report` links still work). The token
  field moved from the start page to `/setup`, which also lists what is missing.
- **Its own port:** 4202, next to the quickstart (4200) and the group discussion example (4201).
- **Built for a (sub)domain of its own** (`dist/site`, optional path with `APP_BASE_PATH`).
- **Brands.** The brand's logo, wordmark and busy line come from the brand pack; nothing in the
  code names a brand. The bundled packs are `default` and `centigrade`.
- Renamed: the package is `angular-example-data-analysis`; `features/analyse` is
  `features/analysis`, its `ask/` is `composer/`.
- Needs LeanScope Agent Server 0.216.0 or later.

## 0.10.6 — 2026-12-22

- Fix: the thinking card no longer shows raw tool names. A tool without a German label shows its
  own title if it has one, otherwise "Arbeitet".
- Fix: the Fragen tab now follows the latest turn. A new question and then its answer scroll to
  their top. A history opened after a reload lands at its end.

## 0.10.5 — 2026-11-17

- **Clear the answer stream in the Fragen tab.** "Verlauf leeren", centered between the two
  buttons above the question field, removes every answer from the stream and brings back the
  welcome screen. In the same place, "Verlauf wiederherstellen" brings them back until the next
  answer arrives. Cleared answers stay hidden after a reload (kept in the browser per session).
  The session and the agent's memory of earlier questions don't change, and pinned answers stay on
  the dashboard.

## 0.10.4 — 2026-11-16

- **LeanScope logo in the top bar.** The logo sits next to the session LED, as in the group
  discussion app.

## 0.10.3 — 2026-11-16

- **Derived variables appear in the Datensatz catalog.** Columns named after a questionnaire
  question's label (such as `Segmente`) are matched to that question even when the column does not
  use the question code.
- **Cut-off finding blocks remain useful.** The app recovers complete fields, including charts,
  from a finding block truncated by the answer length limit. The analyst prompt now keeps answers
  shorter and puts the large table last to reduce truncation.

## 0.10.2 — 2026-11-11

- **`npm run update:plugin` works for every coding agent, not only Claude Code.** It finds each
  client that has the Agent Kit plugin and updates it: Claude Code through its CLI, GitHub Copilot
  in VS Code and Cursor by pulling their plugin clone. For Copilot CLI and Codex it prints the
  command to run. `npm run update:plugin -- --clients vscode` limits it to one client.

## 0.10.0 — 2026-11-08

The dashboard, its saved versions and the saved segments belong to the project now. Switching to
another project in mindline shows that project's own dashboard instead of the last one.

- **One dashboard per project.** Pins, tile layout, edited texts, versions and segments are saved
  in the browser under the project's key: the table name the data server reports
  (`get_table_schema`), which mindline sets once per project.
- **Old pins are kept.** Whatever was saved before this release moves to the first project that
  is opened afterwards. Open the project they belong to first.
- **No pin gets lost.** A pin made while the project is still loading waits until it is known.
  While the data server can't be reached, pins work but aren't saved.

## 0.9.0 — 2026-11-07

Answer values from the Datensatz sidebar can be dragged into the question field to narrow the
question.

- **Drag a value, shape the question.** Open a single-choice variable and drag one of its answers
  (e.g. "weiblich") onto the question field. With an empty field the app starts a new question
  ("Wie viele Befragte haben bei Geschlecht (S1) „weiblich“ angegeben?"); more values of
  that variable join its list („Bayern“, „Berlin“ oder „Brandenburg“). With a typed question it
  adds a clause before the "?": "… zusammen [bei Geschlecht (S1): weiblich]?". A second value of
  the same variable is joined with "oder", another variable is added after ";". A value that is
  already there, or one that would push the question past 200 characters, is rejected with a short
  shake.
- **Clear drop target.** As soon as a drag starts, the question field gets a dashed accent frame
  and a "Hier ablegen" label. An open cross-tab drawer closes so the field is visible.
- **Without a mouse.** A "+" button next to each value does the same as dropping it.

## 0.8.0 — 2026-11-07

The status tooltip shows how long the session still runs, and takes the session to a phone.

- **Countdown with a ring.** Hovering the status shows a small ring that drains over the
  session's lifetime, next to "Sitzung endet in 12:05 min". It needs a session started with an
  `expiresAt`: the mindline host now sends its session TTL to `run-choreo`, and the agent server
  (0.149.0+) accepts it there and reports `startedAt` on `GET …/config`. Without `startedAt` the
  ring stays full until the deadline.
- **QR code to continue on the phone.** The tooltip shows a QR code of this page with
  `?sessionToken=…`. Scanning it opens the dashboard on the phone, attached to the same session.
  On `localhost` the tooltip warns that a phone can't reach that address. The QR library
  (`qrcode`) loads on first hover only.

## 0.7.0 — 2026-11-06

Errors are visible. If a session fails, at start or later, the analyse page says so and why.

- **The cause, in plain words.** When the agent server reports why a session failed (agent server
  0.148.0+), the banner names it, e.g. "KI-Guthaben aufgebraucht" when the LLM account has no
  credits left, or a rejected key, a rate limit, or a provider that is down. Under "Technische
  Details" it shows the code, the server's message, the time and the end of the session token,
  plus a link to the server log when `agentUiUrl` is set.
- **Failures right at the start.** A window that attaches after the session already failed shows
  the cause too: the server answers `410 session-ended` with the reason instead of "unknown".
- **No more silent ends.** If the event stream closes without saying why, the app asks the
  server once. If it can't learn the reason, it shows "Verbindung beendet" with "Neu verbinden"
  instead of passing it off as a normal end.
- **Each end reason has its own text** (expired, choreo changed, loop guard, …). A normal end
  still reads "Sitzung beendet".
- **Server notices.** `error` frames that don't end the session show as a dismissible hint.

## 0.6.0 — 2026-11-06

The analyse page mirrors the session. The session's steps are the source of truth for questions
and answers.

- **History on attach.** A window that opens a session that is already running shows every
  question and answer asked so far, in order.
- **Windows stay in sync.** Two windows on the same session (e.g. on two ports) show the same
  answers. A question asked in one window shows as "thinking" in the other, and its answer
  appears in both. If both windows ask at the same moment, the one that loses goes back to
  asking and doesn't show an error.
- **Stable answer ids.** An answer's id is its step guid, so dashboard pins match the restored
  answers after a reload.
- **Not synced, per browser as before:** the view and the focused answer, results computed in the
  browser (cross-tab builder), and the dashboard and segments (stored in localStorage, which is
  separate per port).

## 0.5.4 — 2026-11-06

- **Logo-matched primary.** Both the default and mindline brands use `#c51a1b`, including their logos.
- **Full OKLCH branding.** A lightness primitive joins hue and chroma, so the primary matches the
  supplied colour exactly and its hover shade follows the same base.
- **No more raw JSON under answers.** The finding block is also recognised when the model tags it
  `json`/`JSON` or not at all, indents or forgets the closing fence, or leaves trailing commas. A
  broken finding block is hidden and reported instead of shown as code.

## 0.5.3 — 2026-11-06

- **The "Datensatz" column can be closed.** The button at the top left of "Fragen" slides it
  out and back in; its chevron points the way the column moves. Search and the open question
  stay as they were. On small screens the column stays hidden.
- **Leaner header.** The logo and the title "Datenanalyse" are gone.
- **Answer cards fit narrow windows.** Chart, text and buttons shrink with the card instead of
  running past its edge.

## 0.5.2 — 2026-11-04

Ported from `angular-example-data-analysis` (`b76c2a7`), which this fork had missed.

- **Report is a view, not a page.** "Report" in the header switches the view like "Fragen" and
  "Dashboard"; the header stays and no question or answer is lost. The session and the answers
  belong to the app, not the page, so leaving `/analyse` and coming back keeps them too.
- **The view is in the URL** (`?view=board`, `?view=report`), so a reload keeps it; old `/report`
  links redirect there. The PDF export prints only the report pages.

## 0.5.1 — 2026-11-04

Table name per project. Needs the data MCP server version whose `get_table_schema` returns
`{ tableName, columns }`.

- **The table name is no longer hard-coded.** Cross-tabs query the table that `get_table_schema`
  names, so each project's data works. The schema is read once per session token and shared by the
  catalog and the cross-tabs. Table names that aren't plain identifiers never reach the SQL.
- **"Fragebogen" dialog.** The catalog panel shows the questionnaire text the data server read
  from the uploaded document, and you can download it.

## 0.5.0 — 2026-11-03

Data MCP through the session. Plan: `~/.claude/plans/go-ahead-sequential-horizon.md`.
Needs LeanScope Agent Server 0.145.0 or later (session MCP gateway).

- **The browser holds no MCP token anymore.** Catalog, cross-tabs and sample questions reach the
  survey data server through the agent server's session MCP gateway
  (`/api/v1/sessions/<sessionToken>/mcp/<serverId>`). The session presents the token the host
  passed in `mcpTokens`.
- **`DATA_MCP_URL` / `DATA_MCP_TOKEN` are removed** from `.env`, the build and the home page hints.
  With only a session token, the app has real data.
- **New generic helper** `SessionMcpGateway` (`src/app/leanscope/session-mcp.ts`): lists the
  session's MCP servers and builds their gateway URLs. `DataMcpClient` uses the only listed server,
  or the one that offers `get_table_schema`.

## 0.4.0 — 2026-11-02

BYOK removed: sessions come from the host. Plan: `~/.claude/plans/this-is-a-fork-async-lighthouse.md`.

- **No LLM keys and no LeanScope token in the app.**
  - The mindline application spawns the session with `POST /api/v1/plugins/run-choreo`, which runs
    on the agent server's own keys.
  - It opens this app with `?sessionToken=…`.
  - The app attaches to that session (history, events, pending question, submit) and opens the
    start gate itself. It never calls `POST /api/v1/sessions`.
- **The token survives navigation and reloads.** It is kept in sessionStorage and removed from the
  visible URL (`src/app/leanscope/session-token.ts`).
- **`.env` is smaller.**
  - Removed: the LLM keys (OpenAI, Anthropic, Google, Mistral), ElevenLabs, TypeSafe and
    `LEANSCOPE_CHOREO_SCENARIO_GUID`. The choreo is chosen in the host.
  - `DATA_MCP_URL` / `DATA_MCP_TOKEN` are optional now, for local testing with real data. Without
    them the agent still answers; only the catalog, cross-tabs and data-server sample questions
    stay empty.
  - The LeanScope token is now only for the coding agent (`npm run connect:claude`).
- **Ended sessions.** When a session has ended, the analysis page says to restart it in the mindline
  application. "Neu verbinden" stays for lost connections.
- **Local testing without the host.** Without a session token, the home page shows a field to
  paste one. It takes the token alone or the whole session URL from "Run choreo" in LeanScope.
  `/analyse` sends you there until a token is set.

## 0.3.0 — 2026-11-01 (in progress)

Changes from the first user test. Plan: `~/.claude/plans/okay-i-did-a-indexed-hoare.md`, phases A–D.

- **Variables read faster (phase A).** Each variable in the list has a leading outline icon (chosen
  by keyword, else by question type) and its code as a pill on the right. The pill colour stands
  for the questionnaire section (one of eight quiet tones derived from the brand hue), and the same
  pill shows up wherever the variable plays a role: in the question line of an answer ("Kreuztabelle:
  A2 × B6"), under the finding title, in filter chips, in "Quelle & Details", next to the chosen
  variable in the cross-tab builder, on dashboard tiles and in the report.
- **Sample questions stay at hand (phase B, 0.3.1).** After the first question, a "Beispielfragen"
  button (left, above the input) opens the sample questions as a drawer. Only one drawer is open at a time ("Kreuztabelle & Segmente" stays on the
  right). A click puts the question into the input (cursor at the end), so it can be changed
  before sending. The questions come from the data server's project setting (`input_examples`) first, then
  Marlene's four guiding questions, without duplicates. The welcome screen uses the same list.
- **The Agent Kit plugin stays up to date** (from the quickstart template 0.2.0).
  `.claude/settings.json` sets `autoUpdate: true` on the `leanscope` marketplace, and
  `npm run update:plugin` pulls a new plugin version right away.
- **Google Gemini keys.** `LEANSCOPE_GOOGLE_API_KEY` in `.env` is sent to the agent server as
  `google`, counts as an LLM key, and `npm run connect:claude` stores it in the plugin.

## 0.2.0 — 2026-10-31

The first MVP of the survey analysis workbench for Marlene (LeanScope repo 2398). Plan:
decisions D1–D9 in the MVP plan; content from scenarios `7124cf25…` and `fcac7b71…`.

- **Ask the survey data in German.** `/analyse` runs the app's own copy of the Mindline choreo
  (`b42fbbbc…`). Each answer arrives as a finding card: chart, key finding, recommendation, base
  (n), weight and source, with the SQL behind it. The original choreo `30339723…` is unchanged.
- **Variable catalog.** The browser reads the questionnaire and schema straight from the data MCP
  and shows every question by section, searchable, with its answer options. From there, a finding
  can be filtered or broken down by another variable ("Vertiefen").
- **Cross-tabs and segments without waiting for the AI.** "Kreuztabelle & Segmente" builds
  weighted cross-tabs in the browser (rows × columns, % per row or column, weight or unweighted,
  filters incl. age groups, multiple choice as "share with a mention") straight on the data MCP.
  Filters can be saved as named segments; "Segmente vergleichen" puts one variable side by side
  across segments, each on its own base. "KI-Vorschlag" asks the choreo for segment ideas.
  Results are findings like the AI's: pin them, refine them, put them in the report.
- **Dashboard.** Pinned findings become tiles on a 12-column grid: drag (or arrow keys), resize,
  name the result block, edit key finding and recommendation. Pinning morphs the card into its
  tile (View Transitions), the reflow is animated (GSAP Flip). Versions are saved locally and can
  be shared as JSON.
- **Report for executives.** `/report` lays out A4 landscape pages (cover, summary, one page per
  finding, method appendix). "Als PDF exportieren" uses the browser's PDF output, so text and
  charts stay vector; each chart also downloads as SVG.
- **OEM branding.** Design tokens in three layers (`src/app/design-system/tokens.scss`); a brand
  is a folder in `public/brands/<id>/` (CSS overrides, `brand.json`, logo), picked with `APP_BRAND`
  in `.env` or `?brand=<id>` in dev. Charts take their colours from the tokens. `npm test` first
  runs a guardrail that fails on hard-coded colours or fonts in components. `/brand-check` (dev)
  shows every component and chart type in two brands side by side.
- **Stack.** XState v5 for the flow (with our own small signals adapter), `@xstate/store` for the
  board, Angular CDK, ECharts 6 (SVG renderer), GSAP, marked + DOMPurify. No UI component library.
- **Update your `.env`:** add `DATA_MCP_URL`, `DATA_MCP_TOKEN` and, optionally, `APP_BRAND`. The
  app sends the data token to the agent server per session (`mcpTokens`), because the choreo's MCP
  server rejects calls without it.

## 0.1.2 — 2026-10-31 (template)

- **The choreo guid moved to `.env`.** Ported from the template: set
  `LEANSCOPE_CHOREO_SCENARIO_GUID` in `.env` instead of editing `src/environments/environment.ts`.
- **MCP tokens per session.** `LeanScopeConfig.mcpTokens` (URL → token) is sent with
  `POST /api/v1/sessions`, for choreos whose third-party MCP server needs a Bearer token.

## 0.1.1 — 2026-10-30

- **The question is no longer shown twice.** The answer form shows only the input; the question is
  the persona's last message in the conversation above it.
- **Your answers read as text.** The conversation unwraps the server's answer envelope
  (`kind` / `schema` / `data`) and shows just what you wrote; a picked choice shows its label.

## 0.1.0 — 2026-10-30

The first version of the template: fork it to build an Angular MVP on a LeanScope choreo.

- **Angular 22 app that runs a choreo.** `LeanScopeSessionService` creates a session on the
  LeanScope Agent Server, follows its event stream and answers its questions; the state is exposed
  as signals. The session page shows the conversation (`ls-transcript`) and a form for each
  question, built from the question's JSON Schema (`ls-pending-step-form`). The home page lists
  what's still missing in the setup.
- **The LeanScope Agent Kit is enabled for Claude Code.** `.claude/settings.json` enables
  `leanscope-agent-kit@leanscope`. Claude Code offers to install it when a session starts in the
  project, with its skills and the three LeanScope MCP servers.
- **A guided workflow for coding agents.** `AGENTS.md` (imported by `CLAUDE.md`) takes the agent
  from connecting to the first MVP screens: pick or model a choreo, test-run it, propose screens,
  build them under `src/app/features/`.
- **One place for your secrets: `.env`.** Copy `.env.example` to `.env` and fill it in; it uses
  the same names as the Agent Kit. `npm start` and `npm run build` hand the values to the app at
  build time. Saving `.env` while `npm start` runs restarts the dev server with the new values.
  `npm run connect:claude` stores the same values in the Agent Kit plugin's settings (OS keychain)
  for the MCP servers. No script ever prints a value.
  - **Development only:** the token and keys end up in the browser bundle. Don't deploy this setup.
- **Works with older Node too.** If the active Node.js is too old for Angular 22, the npm scripts
  use the newest suitable version installed with nvm.
- **CI** runs the tests and the build on every push and pull request, without secrets.
