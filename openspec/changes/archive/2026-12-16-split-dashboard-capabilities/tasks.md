# Tasks

## 1. Review the capability split

- [x] 1.1 Verify the proposal lists the same eight new capabilities as the directories under `openspec/changes/split-dashboard-capabilities/specs/`, each new delta has a `## Purpose` of at least 50 characters, and `oc-session-control` has a removal-only delta; inspect the files and run `openspec validate split-dashboard-capabilities`.
- [x] 1.2 Verify all 50 requirement headings from the current `openspec/specs/oc-session-control/spec.md` appear exactly once across the eight new delta specs and none is unassigned; compare the heading sets and counts programmatically or by diff.
- [x] 1.3 Verify the `oc-session-control` delta lists all 50 requirements under `## REMOVED Requirements`, each with `Reason` and `Migration` pointing to its new capability, and that `.openspec.yaml` declares `retire_capabilities: true`; inspect both files and confirm the count.

## 2. Verify behavior preservation

- [x] 2.1 Compare every requirement block (header through final scenario) in the new delta specs with the matching block in `git show HEAD:openspec/specs/oc-session-control/spec.md` after normalizing line endings; verify 50 byte-identical blocks with no duplicates or omissions.
- [x] 2.2 Verify this split changes only planning artifacts: review `git status --short` and `git diff --stat` to confirm no files under `src/`, tests, package configuration, or the active `openspec/specs/` tree were modified.

## 3. Validate planning artifacts

- [x] 3.1 Run `openspec validate split-dashboard-capabilities --json` and verify the change reports valid with no errors; confirm any remaining warnings are only the pre-existing long-description warnings for moved requirements.
- [x] 3.2 Run `openspec status --change split-dashboard-capabilities --json` and verify `proposal`, `specs`, `design`, and `tasks` are all `done` and `isPlanningComplete` is true.
- [x] 3.3 Run `openspec validate --specs --json` and verify the current `oc-session-control` main spec remains valid until archive, and confirm no `TBD` placeholder text exists in the new capability deltas.

## Workflow follow-up

- Archive `split-dashboard-capabilities` through the normal OpenSpec workflow after review and any requested edits.
- After archive, run `openspec list --specs` and verify the eight new capabilities are listed, `oc-session-control` is no longer listed, and the combined requirement count is still 50.
- Keep archived historical changes untouched; restore the retired main spec from git only if the split must be rolled back.
