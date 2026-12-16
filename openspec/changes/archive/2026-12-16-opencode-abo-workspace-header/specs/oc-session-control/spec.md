# Spec Delta

## MODIFIED Requirements

### Requirement: Show the OpenCode Go allowance above the session overview
The dashboard MUST show the collapsible “OpenCode Abo” block above the “Session Overview” divider only while the current location reports an OpenCode Go subscription with all three allowance windows. The heading MUST expand while the main session’s selected model belongs to the OpenCode Go provider and collapse otherwise, until that model changes; a manual toggle overrides this. While expanded, the workspace line MUST appear first when workspace data is reported, followed by the `5h`, `We`, and `Mo` rows and the legend.

#### Scenario: Subscription is detected
- **WHEN** the current location reports an OpenCode Go subscription with all three windows and workspace data, and the main session’s selected model belongs to the OpenCode Go provider
- **THEN** the sidebar shows “OpenCode Abo” above “Session Overview”, expanded, with the workspace line and `5h`, `We`, and `Mo` rows in that order

#### Scenario: No subscription is detected
- **WHEN** the current location reports no OpenCode Go subscription, or the limits cannot be read and no earlier values are known
- **THEN** neither the “OpenCode Abo” heading nor any of its contents is shown, regardless of the selected model, and the rest of the dashboard is unchanged

#### Scenario: Heading collapses
- **WHEN** the user clicks the “OpenCode Abo” heading while the block is visible
- **THEN** the rows, legend, and workspace line hide while the heading remains, and clicking the heading again shows them

#### Scenario: Limits refresh periodically
- **WHEN** the OpenCode Go allowance changes while the dashboard stays open
- **THEN** the displayed values update within 60 seconds without hiding or rebuilding the heading

#### Scenario: Session location changes
- **WHEN** the displayed session moves to a location with a different OpenCode Go subscription state
- **THEN** the block immediately reflects that location: values from the previous location are cleared, and the block stays hidden while no subscription is reported

#### Scenario: A refresh fails after values were shown
- **WHEN** reading the limits fails after the block already showed values for the current location
- **THEN** the block keeps showing the last known values instead of disappearing or showing fabricated percentages

#### Scenario: Subscription model expands the block
- **WHEN** the current location reports an OpenCode Go subscription with all three windows and the main session’s selected model belongs to the OpenCode Go provider
- **THEN** the block is expanded and shows the workspace line when reported, the `5h`, `We`, and `Mo` rows, and the legend

#### Scenario: Non-subscription model collapses the block
- **WHEN** the current location reports an OpenCode Go subscription with all three windows and the main session’s selected model is a free or third-party model, or no model is selected
- **THEN** the block is shown collapsed with its heading visible while the workspace line, rows, and legend are hidden

#### Scenario: Selected model changes
- **WHEN** the main session’s selected model changes to another model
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
