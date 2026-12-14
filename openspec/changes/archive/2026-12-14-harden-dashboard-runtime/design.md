# Design

## Context

See `proposal.md` for the review findings and motivation. The relevant current state:

- `src/usage.mjs` derives family counters, cache rates, TTL status, and cache savings. `cacheHitRate(input, cacheRead, cacheWrite = 0)` deliberately treats an omitted third argument as zero for per-call statistics.
- `src/dashboard.tsx` passes the aggregated family counters to `cacheHitRate`; `aggregateUsage` omits a field by returning `undefined` when any session reports an invalid value, so an omitted aggregate counter means “unavailable”, not “zero”.
- `src/session-tracker.ts` subscribes to host events and resolves an event to a root plus child, but `refreshEvent` does not check the currently displayed family.
- `src/models.mjs` and `src/model-details.mjs` assume every cost-catalog entry is an object.
- `src/dashboard.tsx` selects the Go limits client with `experimental.usage ?? usage`, then requires `limits` on the selected object. A present newer alias without `limits` hides the block even when the legacy path works.
- `src/tui.tsx` owns the host-coupled skill-picker flow. Its `stop` closure reads `timer` declared later, and it always removes a frame callback even when registration had not happened yet.
- `package.json` exposes a quick `test` script without the browser conditions and FFI flag. The full command lives only in `.github/workflows/test.yml`, while `README.md` and `.github/workflows/release.yml` use the quick script.

## Goals / Non-Goals

**Goals:**
- Make the family cache rate fail closed without changing the per-call zero-write convention.
- Keep event-driven host work inside the displayed family.
- Make pricing, savings, and model details safe for malformed catalogs.
- Resolve either supported Go limits path while preserving method receivers.
- Make the skill-picker setup/teardown exception-safe and testable without host FFI.
- Remove the small duplications and dead exports found in review.
- Make the full verification command reproducible through one package script.

**Non-Goals:**
- No new dashboard features, configuration, host APIs, or pricing formulas.
- No type-strict migration of the `.mjs` modules or a new lint toolchain.
- No redesign of the native skill picker; the unsupported host dependency remains unsupported.
- No change to the Go meter's 60-second value refresh or its marker cadence.
- No change to the archive/spec history beyond the new delta.

## Decisions

### Strict family rate helper, lenient per-call rate

Add `completeCacheHitRate(input, cacheRead, cacheWrite)` to `usage.mjs`. It returns `undefined` unless all three values are finite and non-negative, then delegates to `cacheHitRate`. The dashboard's “Cache” heading uses it with `usage()?.input`, `usage()?.cacheRead`, and `usage()?.cacheWrite`.

Keep `cacheHitRate`'s existing default for calls and sessions because the host omits `cache.write` for calls with no writes, and the current tests and host fixture pin that convention. The aggregate is different: `aggregateUsage` preserves a real zero and emits `undefined` only when the counter is unavailable.

Alternative: make `cacheHitRate` itself strict. Rejected because it would break the call-level contract and existing fixtures. Alternative: guard only in the component. Rejected because the fail-closed rule then remains untested at the data layer.

### Active-family guard in the event path

`refreshEvent` resolves host work against the active family:

```text
if activeSessionIDs is known:
  affected = unique(flatMap(activeSessionIDs, id => familyEventSessionIDs([id], event)))
else:
  affected = familyEventSessionIDs([rootID], event)
if affected is empty: return
```

Resolving from every active session keeps the existing parent/child pair for an event from the displayed root, lets that root add a brand-new child, and refreshes a displayed subagent whose event carries a parent outside the active family without refreshing that parent. When `activeSessionIDs` is undefined (before the first `sessionFamily` call) the `rootID` fallback still refreshes so the initial render is not blocked.

`trackExecution` already checks `activeSessionIDs`; the change closes the same gap for usage, status, execution, permission, form, created, and forked events.

Alternative: check only the resolved `rootID` against `activeSessionIDs`. Rejected because a displayed subagent's events carry its out-of-family parent as `rootID`, which would drop every refresh for the displayed session. Alternative: refresh the whole family on every event. Rejected because it increases host work and changes the tested parent/child behavior.

Risk: if a host emits a new-subagent event without `parentID`, the guard cannot attribute it to an active parent and ignores it until the next family observation. The existing event contract already relies on `parentID` for that case, and the dashboard's family refresh effect still observes the new family. Tests pin the parent-carrying path and the displayed-subagent path.

### Defensive cost-catalog normalization

Change `getModelCostTiers` to return only object entries:

```text
array cost -> filter(isPlainObjectTier)   // object, not null, not array
object cost -> [cost]                    // non-array objects only
otherwise   -> []
```

`getModelBaseCost` and `formatModelDetails` then see only objects. Also harden `formatModelDetails` for a missing `modelRef` so a future caller cannot crash the dialog. Valid tiers keep their current order and prices.

Alternative: add optional chaining at every read. Rejected because it only moves the guards to each consumer and still allows a `null` entry to reach numeric code. Normalizing once is simpler and keeps `pricingForContext` unchanged.

### Resolve the Go limits client by capability, not by alias presence

Add `resolveUsageLimitsClient(client)` to `usage-limits.mjs`. It returns the first object whose `limits` property is a function, preferring `client.experimental.usage`, then `client.usage`, and `undefined` otherwise. The dashboard keeps the returned client object and calls `client.limits({ location: { directory } })`, preserving the method receiver.

Alternative: `experimental?.usage?.limits ?? usage?.limits` then a bare call. Rejected because extracting the function loses `this` if the client method relies on its receiver.

### Testable skill-insertion lifecycle

Extract the picker state machine from `src/tui.tsx` into `src/skill-insertion.mjs` as a factory that accepts a small host adapter:

- `registerFocus(callback)` / `unregisterFocus(callback)`
- `addFrameCallback(callback)` / `removeFrameCallback(callback)`
- `setTimer(callback, ms)` / `clearTimer(handle)`
- `isPromptEditor(editor)`, `isFilterEditor(editor)`, `isDestroyed(editor)`
- `currentRoute()`, `dispatch(command)`, `listSkills(location)`, `warn(message)`

`tui.tsx` keeps the host-specific wiring (`CliRenderEvents`, `InputRenderable`, `context.renderer`, `context.keymap`, `context.ui`) and passes `insertSkill` to the dashboard. The factory owns the idempotent `stop`, the timer handle, the frame-callback registration flag, the route/catalog snapshot, and the normal dispatch sequence. The timer is declared before `stop`; cleanup only removes a frame callback when it was registered; listener registration is wrapped so a synchronous throw cleans up.

This keeps the host adapter small, makes the cleanup scenarios testable without FFI, and leaves the normal insertion sequence unchanged. Alternative: patch `tui.tsx` in place. Rejected because the failure modes are exactly the ones that need regression tests, and a host-coupled TSX module is hard to drive.

### Centralize shared policy and remove dead code

- Put `locationKey` in `agents.mjs` (already imported by the tracker and dashboard) and import it from there in `dashboard.tsx`, `session-tracker.ts`, and `tui.tsx`.
- Add `src/cache-policy.mjs` with `CACHE_FRESH_WINDOW_MS` (five minutes) and `CACHE_AGING_WINDOW_MS` (three minutes). `dashboard-timers.mjs` and `usage.cacheTtlStatus` both use them.
- Remove `getContextFill` (superseded by `contextFillForModel` in `view-model.mjs`) and `getModelName` (unused in production), and update their tests.
- Import `contextFillColor` from `theme.mjs` in `dashboard-components.tsx` instead of through the `agents.mjs` re-export.
- Remove the duplicated `loadedSkills` row field; consumers use `loadedSkillOrder.length`.
- Remove the unused `skillSummary.totalCount`, or use it in the heading; keep one source for “total visible skills”.
- Translate the two German skip messages in `dashboard.test.mjs` to English.

Alternative: leave the cleanup out. Rejected because these are the exact duplication points that caused the review findings and the repository is small enough to keep them singular.

### One full verification entry point

Add a package script such as `test:full` containing the browser conditions and FFI flag, and a `verify` script that runs build, full tests, and check in the documented order. Use `test:full` in `.github/workflows/test.yml` and `.github/workflows/release.yml`. Document the order in `README.md`. Keep `test` as the quick unit-only script so contributors without the FFI runtime still have a fast loop, but state that it skips the render tests.

Alternative: change `test` itself to the full command. Rejected because it would fail on Node versions that do not accept the experimental flag; the repository pins Node 26.4 in CI, but the quick script is still useful.

## Risks / Trade-offs

- Stricter family rate → Some previously numeric headings become `—` when a counter is genuinely unavailable. This is the required fail-closed behavior.
- Active-family guard can delay a new subagent whose event lacks `parentID` → The family refresh effect still observes the new family; add a regression test for the parent-carrying path and document the assumption.
- Skill-insertion extraction touches a host-coupled flow → Keep the dispatch sequence byte-for-byte equivalent, test normal insertion plus the three cleanup failure modes, and do not claim new host compatibility.
- Removing exports → `getContextFill` and `getModelName` are internal modules not exposed by `package.json`; update all tests in the same change.
- `test:full` requires Node 26.4+ → Document the requirement and keep the quick script for other environments.
- Go limits fallback still polls per location → No change to polling; only client resolution changes.

## Migration Plan

No data or configuration migration. The change is additive behavior and internal refactoring. Rollback is reverting the commit; the dashboard keeps working with either client path and the previous per-call cache convention.

## Open Questions

None. The per-call zero-write convention is intentionally preserved; the new strict rule applies only to the aggregated family counter.
