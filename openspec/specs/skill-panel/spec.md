# skill-panel Specification

## Purpose

Defines how host-visible skills appear for the main session and subagents, including token estimates, loaded and unloaded states, collapse behavior, and click-to-insert into the chat input.

## Requirements

### Requirement: Show the main session’s skill list
The sidebar MUST list host-visible skills for the main session with their names and status icons. The indented heading MUST show the loaded and total skill counts as gray `(n/x)`. Unloaded skills MUST use a gray open circle `○`; successfully loaded skills MUST use a light-blue filled circle `●`. Loaded skills appear first in their initial successful load order; unloaded skills retain host catalog order.

#### Scenario: Distinguish available and loaded skills
- **WHEN** a main session is open and skills are available
- **THEN** the list shows all visible skills; unloaded skills have a gray `○`, and loaded skills have a light-blue `●`

#### Scenario: Count loaded skills
- **WHEN** two of five visible skills are loaded
- **THEN** the heading shows `Skills (2/5)` with `(2/5)` in gray

#### Scenario: Update the color of a loaded skill
- **WHEN** a skill loads successfully in the main session
- **THEN** its status dot changes from gray to light blue without marking other skills as loaded

#### Scenario: Sort loaded skills by load order
- **WHEN** Skill B loads successfully before Skill A and other skills remain unloaded
- **THEN** B and then A appear at the top; all unloaded skills follow in host catalog order

### Requirement: Show skill token estimates
The main list MUST show a right-aligned token estimate for each skill. The heading MUST show the right-aligned gray sum for loaded visible skills. Estimates MUST use `ceil(UTF-8-Bytes of skill content / 4)`. If visible skills exist but none are loaded, the heading MUST show only `—`, not a `0 tok` estimate.

#### Scenario: Show an individual skill size
- **WHEN** a visible skill’s content is 5,600 UTF-8 bytes
- **THEN** its row shows `~1.4k tok` right-aligned

#### Scenario: Sum loaded skill token estimates
- **WHEN** two visible loaded skills are estimated at 1k and 400 tok
- **THEN** the heading shows `~1.4k tok` right-aligned in gray

#### Scenario: No skills are loaded
- **WHEN** visible skills exist but none have loaded
- **THEN** the heading shows only `—` instead of `0 tok`

#### Scenario: Skill content is missing
- **WHEN** a skill’s content is unavailable
- **THEN** its row shows `— tok`; if content is missing for a loaded skill, the total is also unavailable

#### Scenario: Long skill name with token count
- **WHEN** a skill name is longer than the space available before the token count
- **THEN** the row shortens the name with `…` and leaves at least one space before the right-aligned token count

### Requirement: Collapse unloaded skills
The main session’s skill list MUST start collapsed. Clicking its heading MUST toggle unloaded skill rows; loaded skills remain visible when collapsed.

#### Scenario: Show the skill list collapsed by default
- **WHEN** the sidebar first renders with visible skills
- **THEN** unloaded skills are hidden and loaded skills are visible

#### Scenario: Hide unloaded skills
- **WHEN** the user clicks the expanded skill heading
- **THEN** unloaded skills disappear while loaded skills remain visible

#### Scenario: Expand the skill list again
- **WHEN** the user clicks the collapsed skill heading again
- **THEN** all visible skills appear again

### Requirement: Insert a skill into chat input with a click
A single mouse click on a skill in the main session MUST start the existing native-picker flow only when an OpenCode prompt editor is already the current focused editor. If no OpenCode prompt editor is focused at click time, the plugin MUST immediately and silently do nothing: it MUST NOT show a toast, open the picker, schedule a delayed insertion, or change the prompt. No manual focus change is required. When the prompt is focused and route/catalog identity still match, the flow MUST insert the native `@skill` reference without submitting the input and MUST NOT require a second user click or picker action. Preserve the existing renderer frame gate, route/catalog checks, and timeout/cancel cleanup. The internal picker/frame-gate dependency is unsupported and unverified; this requirement does not claim host support or verified compatibility.

#### Scenario: Insert a skill reference
- **WHEN** the user clicks a skill in the main session while its OpenCode prompt is already focused and its session and skill catalog are still current
- **THEN** its native `@skill` reference appears in the chat input and remains unsent

### Requirement: Show loaded skills per subagent
The sidebar MUST show only skills successfully loaded in each subagent’s own session. If at least one skill is loaded, it MUST show an indented, non-clickable `Skills: skillA, SkillB` row in load order. Unloaded skills MUST NOT appear there.

#### Scenario: Subagent has loaded skills
- **WHEN** a subagent has successfully loaded one or more skills
- **THEN** its entry shows `Skills: ` followed by those skills in load order as a comma-separated, non-clickable text block

#### Scenario: Subagent has no loaded skills
- **WHEN** a subagent has not successfully loaded any skills
- **THEN** its entry shows no skill list and no unloaded skills
