# Spec Delta

## MODIFIED Requirements

### Requirement: Show the OpenCode Go allowance above the session overview
The dashboard MUST always show a collapsible “OpenCode Abo” heading above the “Session Overview” divider. It MUST expand while the main session’s selected model belongs to the OpenCode Go provider and collapse otherwise, until that model changes; a manual toggle overrides this. While expanded, the workspace line MUST appear first when workspace data is reported, and the `5h`, `We`, and `Mo` rows and legend MUST appear only when all three windows are reported.

#### Scenario: Subscription is detected
- **WHEN** the current location reports an OpenCode Go subscription with all three windows and workspace data, and the main session’s selected model belongs to the OpenCode Go provider
- **THEN** the sidebar shows “OpenCode Abo” above “Session Overview”, expanded, with the workspace line and `5h`, `We`, and `Mo` rows in that order

#### Scenario: No subscription is detected
- **WHEN** the current location reports no OpenCode Go subscription and no workspace data, or the limits cannot be read and no earlier values are known
- **THEN** the “OpenCode Abo” heading is still shown above “Session Overview” while the workspace line, rows, and legend are hidden, and the rest of the dashboard is unchanged; with a non-Go selected model the block is collapsed

#### Scenario: Heading collapses
- **WHEN** the user clicks the “OpenCode Abo” heading
- **THEN** the rows, legend, and workspace line hide while the heading remains, and clicking the heading again shows them

#### Scenario: Limits refresh periodically
- **WHEN** the OpenCode Go allowance changes while the dashboard stays open
- **THEN** the displayed values update within 60 seconds without hiding or rebuilding the heading

#### Scenario: Session location changes
- **WHEN** the displayed session moves to a location with a different OpenCode Go subscription state
- **THEN** the heading immediately reflects that location while values from the previous location are cleared, the workspace line stays hidden until the new location reports workspace data, and the rows and legend stay hidden until it reports all three windows

#### Scenario: A refresh fails after values were shown
- **WHEN** reading the limits fails after the block already showed values for the current location
- **THEN** the block keeps showing the last known values instead of disappearing or showing fabricated percentages

#### Scenario: Subscription model expands the block
- **WHEN** the main session’s selected model belongs to the OpenCode Go provider and all three windows are available
- **THEN** the block is expanded and shows the workspace line, the `5h`, `We`, and `Mo` rows, and the legend

#### Scenario: Non-subscription model collapses the block
- **WHEN** the main session’s selected model is a free or third-party model, or no model is selected
- **THEN** the block is collapsed and the workspace line, rows, and legend are hidden

#### Scenario: Selected model changes
- **WHEN** the main session’s selected model changes between an OpenCode Go model and a non-Go model
- **THEN** the block returns to the automatic expanded state for the new model, replacing any earlier manual toggle

## ADDED Requirements

### Requirement: Show the workspace usage link in the Abo block
When the expanded Abo block has workspace data, its first line MUST read `Workspace:` followed by the workspace name. The name MUST be right-aligned against the block’s right edge, underlined, and MUST open the workspace usage page when clicked. A missing name MUST fall back to the workspace id, and a missing or unusable URL MUST leave the name unlinked.

#### Scenario: Workspace line is shown first
- **WHEN** the expanded Abo block has workspace data with a name and usage URL
- **THEN** the first line inside the block places `Workspace:` at the left and the underlined name at the right edge

#### Scenario: Click opens the usage page
- **WHEN** the user clicks the underlined workspace name
- **THEN** the workspace usage page opens and the toggle state of the block does not change

#### Scenario: Workspace name is missing
- **WHEN** the workspace data has no name but has a usable URL
- **THEN** the line shows the workspace id in place of the name, underlined and clickable

#### Scenario: Workspace URL is unusable
- **WHEN** the workspace data has a name but no usable usage URL
- **THEN** the line shows the name without underline and without opening anything when clicked

#### Scenario: Block is collapsed
- **WHEN** the Abo block is collapsed
- **THEN** the workspace line is hidden together with the rows and legend
