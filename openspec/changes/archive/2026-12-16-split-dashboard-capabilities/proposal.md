# Proposal

## Why

The `oc-session-control` specification has grown to 50 requirements and roughly 945 lines, mixing the session overview, agent list, cache panel, skills, OpenCode Go allowance, update checks, layout, interaction, and runtime data handling in one file. That size makes review, ownership, and targeted changes hard to navigate, so the capability needs to be split into focused areas without changing behavior.

## What Changes

- Replace the single monolithic `oc-session-control` capability with eight focused capabilities that follow the dashboard's user-visible panels and cross-cutting behavior.
- Move all 50 existing requirements and their scenarios verbatim into the new capability specs; no requirement text, observable behavior, or test expectation changes.
- Remove all requirements from `oc-session-control` so the old monolithic capability is retired when the change is archived, using the explicit `retire_capabilities` marker in `.openspec.yaml`.
- Keep the flat `openspec/specs/<capability>/spec.md` layout already used by the project.

### Capability groups

| New capability | Requirements | Responsibility |
| --- | --- | --- |
| `session-overview` | 5 | Session cost totals and savings, agent-family token usage overview and bars, main-agent context visualization |
| `agent-list` | 7 | Per-agent cost/context/model rows, model details, status icons and ordering, row stability, execution result retention |
| `skill-panel` | 5 | Main-session skill list, token estimates, loaded/unloaded collapse, click insertion, loaded skills per subagent |
| `cache-panel` | 4 | Family and per-agent cache hit rates, stale subagent block collapse, live cache TTL, fail-closed family counters |
| `opencode-go-allowance` | 9 | OpenCode Go allowance block, workspace link, meters, colors, formatting, elapsed-time marker, client-path resolution |
| `dashboard-runtime` | 9 | Plugin loading and sidebar availability, transcript loading, scoped refresh, disposal, incomplete host data, malformed pricing, exception safety |
| `dashboard-ui` | 8 | Theme colors, section heading and divider stability, label truncation, scrollbar gutter, mouse-only and completed-click controls |
| `update-notifications` | 3 | Asynchronous update check, update notice display, GitHub Releases link |

## Capabilities

### New Capabilities

- `session-overview`: Session overview display covering cost totals, cache savings, token usage breakdown and bars, and main-agent context usage.
- `agent-list`: Main-agent and subagent entries, their model and status presentation, ordering, stability, and retained execution results.
- `skill-panel`: Main-session and subagent skill visibility, token estimates, collapse state, and click-to-insert behavior.
- `cache-panel`: Cache hit rate summaries and details, stale subagent visibility, live timestamps, and cache counter validation.
- `opencode-go-allowance`: OpenCode Go subscription allowance block, workspace usage link, percentage meters, thresholds, and progress markers.
- `dashboard-runtime`: Plugin availability, session transcript loading and refresh scope, lifecycle cleanup, and resilience to incomplete or malformed host data.
- `dashboard-ui`: Theme and palette use, sidebar layout constraints, stable section headings and dividers, label truncation, and mouse interaction rules.
- `update-notifications`: Background update checks, update notice presentation, and opening the releases page.

### Modified Capabilities

- `oc-session-control`: All requirements move to the new capabilities above and the capability is retired at archive time; no requirement remains or changes behavior.

## Impact

- `openspec/specs/oc-session-control/spec.md` is replaced by eight capability specs under `openspec/specs/` when archived.
- `openspec/changes/split-dashboard-capabilities/.openspec.yaml` declares `retire_capabilities: true`.
- Source, tests, public API, and runtime behavior are unchanged; implementation modules only need to be mapped to the new capability boundaries in future changes.
