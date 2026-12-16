# dashboard-ui Specification

## Purpose

Defines cross-cutting dashboard presentation and interaction rules: theme-derived colors, stable headings and dividers, sidebar label truncation, scrollbar gutter reservation, and mouse-only completed-click controls.

## Requirements

### Requirement: Use colors from the active theme
The dashboard MUST use the active host theme for neutral text and a consistent mode-specific palette for status and context accents. Missing neutral text colors MUST fall back to the next available host value before the mode palette: a missing or invalid `faint` color MUST use the host's `muted` color, and the palette gray applies only when neither is valid. Accent colors MUST remain distinct from neutral text.

#### Scenario: Theme does not define every hue color
- **WHEN** the active theme does not define some hue colors
- **THEN** neutral text uses available host values or safe fallbacks, while status and context accents remain distinct and readable for the active mode

#### Scenario: Theme defines muted but not faint
- **WHEN** the active theme provides a valid `muted` neutral text color but no usable `faint` color
- **THEN** neutral text uses the host `muted` value as `faint`, and the mode palette gray is used only when neither the host `faint` nor the host `muted` is a valid color

#### Scenario: Context usage can be measured
- **WHEN** an agent’s latest reported context token count and model context limit are known
- **THEN** the dashboard shows the percentage on the left and used/total tokens on the right of the context row

#### Scenario: Context data is unavailable
- **WHEN** an agent’s token count or context limit cannot be determined
- **THEN** the dashboard marks its context usage as unavailable and does not show an invented percentage

### Requirement: Use the same light blue for loaded skills and spinner
Loaded skill dots and names MUST use the loaded-skill color from the active plugin palette. The active execution spinner MUST use the working-status color from that same palette.

#### Scenario: Color a loaded skill row and spinner
- **WHEN** a skill is loaded and an agent is running
- **THEN** the skill dot and name use the loaded-skill color, and the spinner uses the working-status color for the active mode

#### Scenario: Theme uses other shades of blue
- **WHEN** the active theme defines different shades of blue
- **THEN** the skill dot and name, and the spinner, use their respective plugin colors for the active mode

### Requirement: Keep dashboard section headings stable during live updates
The dashboard MUST keep eligible section headings visible while refreshing their values during active session work.

#### Scenario: Preserve headings while session values update
- **WHEN** session values update while a dashboard section remains eligible for display
- **THEN** its heading remains visible without intermittent disappearance or flicker

### Requirement: Keep dashboard controls mouse-only
Dashboard sections, subagents, models, and skills MUST be operated with the mouse only. The dashboard MUST NOT add keyboard bindings or focus integration, or intercept user keyboard input. A mouse-triggered skill insertion MAY dispatch native picker commands programmatically, but MUST NOT require user keyboard input.

#### Scenario: Use dashboard controls with the mouse
- **WHEN** the user clicks a section heading, subagent, model name, or skill
- **THEN** the matching dashboard action occurs without changing normal prompt keyboard behavior

#### Scenario: No OpenCode prompt is focused at click time
- **WHEN** the user clicks a skill while the current focused editor is not an OpenCode prompt
- **THEN** the plugin immediately returns without a toast, picker dispatch, delayed insertion, or prompt change

#### Scenario: Native picker is cancelled
- **WHEN** the user cancels the native skill picker
- **THEN** the prompt remains unchanged and unsent, and the picker listeners, frame callback, and timeout are cleaned up without a warning

#### Scenario: Skill insertion cannot complete safely
- **WHEN** the route or skill catalog becomes stale, or the native picker times out
- **THEN** the plugin leaves the prompt unsent, retains its existing warning, and cleans up the picker listeners, frame callback, and timeout

### Requirement: Keep the session overview divider visible
The dashboard MUST always show the “Session Overview” divider above “Session usage”, regardless of update-check state.

#### Scenario: Update is not available
- **WHEN** the dashboard is rendered and no update notice is shown
- **THEN** the “Session Overview” divider remains visible above “Session usage”

### Requirement: Truncate sidebar labels by terminal-cell width
Sidebar labels MUST fit their allocated terminal-cell width, including any trailing ellipsis, and truncation MUST preserve grapheme clusters.

#### Scenario: Wide CJK label is shortened to available cells
- **WHEN** `界界` is allocated three cells
- **THEN** the label is shortened to `界…` and occupies exactly three cells

#### Scenario: Combining marks stay with their base character
- **WHEN** `é界` is allocated two cells
- **THEN** the result is `é…` without separating the combining mark from `e`

#### Scenario: Emoji sequence stays intact
- **WHEN** `👩‍💻xy` is allocated three cells
- **THEN** the result is `👩‍💻…` without splitting the emoji sequence

#### Scenario: ASCII labels preserve exact-fit and truncation behavior
- **WHEN** `main` is allocated four cells and `long subagent title` is allocated seven cells
- **THEN** `main` remains unchanged and `long s…` fits the shorter allocation

#### Scenario: Invalid or zero width
- **WHEN** a label has an invalid or zero-cell allocation
- **THEN** the truncation result is an empty string

#### Scenario: Apply consistent width semantics to every label
- **WHEN** agent, cache, or skill labels are displayed beside other content
- **THEN** their available widths and truncation use terminal-cell semantics and preserve the reserved space for adjacent content

### Requirement: Keep sidebar content clear of the scrollbar
The dashboard MUST reserve a blank right gutter at least one terminal cell wide inside its content area, so that no dashboard text, bar, or divider occupies the column where the host renders the sidebar scrollbar.

#### Scenario: Scrollbar is visible
- **WHEN** the sidebar content is taller than the visible sidebar and the host scrollbar is shown
- **THEN** the rightmost dashboard column before the scrollbar is blank, and every right-aligned value, full-width bar, and divider ends at least one cell left of the scrollbar

#### Scenario: Scrollbar is hidden
- **WHEN** the sidebar content fits without scrolling and the host shows no scrollbar
- **THEN** the dashboard keeps the same right gutter, so the content does not widen or shift when the scrollbar later appears

#### Scenario: Narrow sidebar
- **WHEN** the sidebar is narrow enough that labels are truncated
- **THEN** truncation accounts for the reserved gutter, and the shortened content still ends before the scrollbar column

### Requirement: Activate dashboard controls only on completed clicks
Interactive dashboard controls MUST run only after an uninterrupted left-button press and release on the same control. Pointer movement that starts a drag and non-left mouse buttons MUST NOT run the action. Nested controls MUST NOT also trigger their parent row's action.

#### Scenario: Ignore a drag on a dashboard control
- **WHEN** the user presses the left mouse button on an interactive dashboard control, moves the pointer, and releases it
- **THEN** that control's action does not run

#### Scenario: Ignore non-left clicks
- **WHEN** the user presses or releases a non-left mouse button on an interactive dashboard control
- **THEN** that control's action does not run

#### Scenario: Open model details without navigating to the subagent
- **WHEN** the user completes a left click on a subagent's model name
- **THEN** model details open and the subagent session does not open

#### Scenario: Open releases from the update hint after a completed click
- **WHEN** the user completes a left click on the update hint
- **THEN** the release page opens

#### Scenario: Insert a skill after a completed click
- **WHEN** the user completes a left click on a skill entry
- **THEN** that skill is inserted into the session

#### Scenario: Toggle a section after a completed click
- **WHEN** the user completes a left click on a collapsible section header
- **THEN** that section toggles its collapsed state
