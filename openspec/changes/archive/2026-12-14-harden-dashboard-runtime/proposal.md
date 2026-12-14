# Proposal

## Why

A full repository review of the source, tests, build, CI, and documentation found several defects that the current spec scenarios do not cover. The most important are: the family cache-hit rate silently treats an unavailable cache-write counter as zero; event handlers refresh sessions outside the displayed agent family; malformed model pricing entries can throw and take down the sidebar; and the Go limits block disappears when the newer client alias exists without a `limits` function. The review also found host-promise and skill-picker cleanup paths that can leave unhandled rejections or stale state, plus verification drift: plain `npm test` skips the 17 render tests, and the release workflow uses that command.

## What Changes

- Make the family cache-hit rate fail closed. When the aggregated input, cache-read, or cache-write counter is unavailable, show an unavailable rate instead of substituting zero for cache writes.
- Scope automatic refreshes to the displayed agent family. Events for unrelated sessions must not sync, invalidate, load history for, or refresh form data of those sessions. The displayed root and its known subagents keep refreshing as today.
- Harden model pricing. Malformed model cost entries (including `null` entries and missing fields) must produce unavailable savings, unavailable model details, and unchanged rendering instead of throwing.
- Resolve the Go limits client through both supported paths. Use `client.experimental.usage.limits` when present, fall back to `client.usage.limits` when the newer alias exists without a usable `limits` function, and hide the block only when neither works.
- Keep dashboard interactions exception-safe. Catch rejected `dialog.alert` promises, and make the skill-insertion setup/teardown safe when a focus callback fires synchronously before the timeout exists or when a frame callback was never registered.
- Reduce duplication and dead code: share one `locationKey` helper and one five-minute cache-window constant, remove or reuse the unused `getContextFill` and `getModelName` producers, drop the duplicated `loadedSkills` row field, and translate the remaining German test skip messages to English.
- Fix verification drift: add a full test script that runs the build plus the `--conditions=browser --experimental-ffi` test command, document it in the README, and use it in the release workflow.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `oc-session-control`: add requirements for fail-closed family cache rates, family-scoped automatic refreshes, malformed pricing resilience, Go limits API fallback, and exception-safe dashboard interactions and skill-insertion cleanup.

## Impact

- `src/usage.mjs`, `src/dashboard.tsx`: family cache rate and Go limits fallback.
- `src/session-tracker.ts`: active-family refresh guard.
- `src/models.mjs`, `src/model-details.mjs`: malformed pricing handling.
- `src/tui.tsx`: skill-insertion setup/teardown safety; remove dead location helper.
- `src/agents.mjs`, `src/view-model.mjs`: shared helpers and dead-code cleanup.
- `src/dashboard.test.mjs`: English skip messages.
- `package.json`, `README.md`, `.github/workflows/release.yml`: full test command and documentation.
- Tests: `src/usage.test.mjs`, `src/session-tracker.test.mjs`, `src/models.test.mjs`, `src/model-details.test.mjs`, `src/dashboard.test.mjs`.
