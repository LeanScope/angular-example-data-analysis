# Handoff: long-running sessions with a login JWT (leanscope-agent-server)

Temporary file. Take it to `leanscope-agent-server`; delete it here once the change is on dev, then raise `SESSION_TTL_MS` in this app to 8 h.

> **Goal:** long-running sessions (hours or days, with `expiresAt`) that a browser app starts with
> a user's login JWT, and that keep LeanScope read/write access for their whole lifetime.
> Base: `origin/dev` 0.143.0.

1. **Minted tokens live as long as the session.**
   - `mintAccessToken` (`src/controller/access-token-minter.ts`) already takes `expireDate`; the
     default is `now + 1h`.
   - In `session-provisioner.ts`, when the request has `expiresAt`, mint all roles with
     `expireDate = expiresAt + 5 min`, capped by a server max (env `LEANSCOPE_MAX_MINT_TTL`,
     default 7 d).
   - Without `expiresAt`, keep 1 h, or consider 24 h, as the `MintAccessTokenInput` doc comment
     says.
   - Do the same in `session-resumer.ts` for the respawn path.
2. **Extending on `alreadyLive`.**
   - If `/resume` or `POST /sessions` finds a live engine and the body has an `expiresAt`:
     - re-arm the expiry timer (`session-expiry-scheduler.ts`);
     - if the new deadline is later than the minted tokens' expiry, mint again with the request's
       Bearer and push the new tokens to the engine over IPC (new message `{type:'credentials',
       tokens}`).
   - Return the new deadline in the response (`expiresAt`).
3. **Forward `mcpTokens` on the internal resume path.** `toResumeRequest()`
   (`session-provisioner.ts`) drops them today, so `/resume` and `POST /sessions` behave
   differently.
4. **Optional:** return `expiresAt` in `SessionResponse`/`ResumeResponse`, and document "pinned
   guid + JWT = personal long-running session" in `docs/session-expiry.md`.
5. **Tests:**
   - minted `expireDate` follows `expiresAt` and is capped;
   - `alreadyLive` plus a later `expiresAt` re-arms the timer and re-mints;
   - `mcpTokens` survive the `POST /sessions` resume path.
   - Bump the version and add a release note.
