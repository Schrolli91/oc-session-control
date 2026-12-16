# Design

## Context

The current `openspec/specs/oc-session-control/spec.md` holds 50 requirements and 945 lines. It combines user-visible dashboard panels (session overview, agent list, skills, cache, OpenCode Go allowance) with cross-cutting concerns (runtime data handling, theme and layout, mouse interaction, update checks). The project uses a flat capability layout under `openspec/specs/` and OpenSpec 2.x, which supports retiring an existing capability only when the change declares `retire_capabilities: true`.

## Goals / Non-Goals

**Goals:**

- Split the specification into cohesive capabilities that can be reviewed and changed independently.
- Preserve all 50 existing requirements and every scenario verbatim, so runtime behavior and tests remain unchanged.
- Keep each capability large enough to own a coherent area, but small enough to navigate in a single review.
- Make the retirement of the old monolithic capability explicit and recoverable through git.

**Non-Goals:**

- No source, test, plugin API, dependency, or runtime behavior changes.
- No rewriting, shortening, or splitting individual requirement text as part of this change.
- No cleanup of pre-existing misplaced or long requirement prose; that belongs in follow-up behavioral/spec edits.
- No nested capability hierarchy; the project's existing flat layout stays in place.
- No edits to archived OpenSpec changes.

## Decisions

### Split into eight capabilities by panel and cross-cutting concern

The capabilities are:

1. `session-overview` — costs, savings, usage overview, bars, context visualization.
2. `agent-list` — agent rows, models, model details, status, ordering, result retention.
3. `skill-panel` — skill list, estimates, collapse, insertion, subagent loaded skills.
4. `cache-panel` — hit rates, stale collapse, live TTL, counter validation.
5. `opencode-go-allowance` — OpenCode Go block, workspace link, meters, markers, client-path resolution.
6. `dashboard-runtime` — plugin availability, transcript loading/refresh scope, lifecycle, host-data resilience.
7. `dashboard-ui` — theme, headings/dividers, truncation, scrollbar gutter, mouse controls.
8. `update-notifications` — asynchronous update checks, update notice, releases link.

Rationale: these boundaries mirror the dashboard's user-visible sections and its two main cross-cutting layers (runtime data flow and common UI behavior). Each capability has 3–9 requirements and 36–162 spec lines including deltas.

Alternative considered: keeping `oc-session-control` as a core capability for plugin loading and shared cross-cutting rules. Rejected because it would remain a catch-all with the same discoverability problem, and its name describes the package rather than a behavior area. Another alternative — one capability per requirement — was rejected because it would create 50 tiny specs and excessive navigation overhead.

### Retire the old capability explicitly

The `oc-session-control` delta contains `REMOVED Requirements` for all 50 requirements, each with a reason and migration pointer. `.openspec.yaml` declares `retire_capabilities: true` so archive deletes the now requirement-less main spec.

Rationale: leaving an empty or partially duplicated capability behind would create drift. Explicit retirement is supported by OpenSpec and avoids silently orphaning requirements. Git history preserves the old file.

### Move requirement blocks verbatim

Requirement headers, descriptions, and scenarios are copied byte-for-byte (line endings normalized) from the current main spec into the new capability deltas. Only new `Purpose` sections and removal metadata are authored.

Rationale: this is a reorganization change; any wording change could alter intent or acceptance criteria. The current main spec already contains four requirement descriptions over 500 characters, so `openspec validate --strict` continues to report those warnings after the move. Normal validation passes and no text is rewritten to silence them.

### Keep the existing capability delta path for removal

The old capability delta lives at `specs/oc-session-control/spec.md`, matching the existing path under `openspec/specs/oc-session-control/`. New capability deltas live at the flat paths listed in the proposal.

## Risks / Trade-offs

- **Archiving deletes the old main spec** → The deletion is authorized explicitly by `retire_capabilities: true`, reviewed before archive, and recoverable from git. Validation must pass before archive.
- **Cross-cutting requirements could fit multiple capabilities** → For example, loaded-skill color lives in `dashboard-ui` while skill-specific display lives in `skill-panel`; malformed model pricing lives in `dashboard-runtime` while cost display lives in `session-overview`. The mapping is documented here and in the proposal, and future changes can adjust placement if a better boundary emerges.
- **Strict validation warnings for long requirement descriptions** → Expected because requirements are moved verbatim; normal validation passes. Rewriting them would be a behavior/contract edit, so it is deferred.
- **Existing oddities in requirement grouping remain** → For example, the theme requirement still contains context-usage scenarios and some requirements cover multiple behaviors. Preserving them verbatim keeps this change behavior-neutral; a separate change can clean up wording and scenario placement.
- **Archived change records reference `oc-session-control`** → Archived records remain historical and are intentionally left untouched. Only active specs change when this change is archived.

## Migration Plan

1. Apply this change through the normal OpenSpec workflow after review.
2. Before archiving, confirm that all 50 requirement blocks exist verbatim in the eight new delta specs, with no duplicates or omissions, and that `openspec validate split-dashboard-capabilities` reports valid.
3. Archive the change: OpenSpec creates the eight new capability specs, removes all requirements from `oc-session-control`, and deletes the retired `openspec/specs/oc-session-control/spec.md`.
4. Verify `openspec list --specs` shows the eight new capabilities and not `oc-session-control`, and verify the combined requirement count is still 50.
5. Rollback: revert the change commit or restore the old spec file from git. No source or runtime rollout is involved.

## Open Questions

None.
