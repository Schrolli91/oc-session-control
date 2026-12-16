# opencode-go-allowance Specification

## Purpose

Defines the OpenCode Go subscription allowance block: subscription detection, collapsible display, workspace usage link, allowance meters, percentage formatting, threshold colors, elapsed-time markers, and client path resolution.

## Requirements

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

### Requirement: Keep Go allowance meters equally long
Each Go allowance row MUST show its label left, a meter filling the space between, and the percentage right-aligned in one shared width. The shared width MUST match the widest of the three formatted percentages, so all three meters are equally long and grow when values need fewer cells.

#### Scenario: Layout keeps all meters equally long
- **WHEN** the three windows report different percentages, including 0%, single-digit values, fractional values, and 100%
- **THEN** each row shows its label at the left, its meter spanning the remaining width, and its percentage right-aligned with the same reserved width, so every meter has the same length and grows when the widest value needs fewer cells

### Requirement: Color and fill Go allowance meters by utilization
Go allowance meters MUST fill proportionally to the window percentage and MUST use green below 75%, yellow from 75% to below 90%, and red at 90% or more. A window reported as limited MUST use red regardless of its percentage.

#### Scenario: Green allowance
- **WHEN** a window reports any percentage below 75%
- **THEN** its meter is green and filled to that percentage

#### Scenario: Yellow allowance
- **WHEN** a window reports 75% or more but less than 90%
- **THEN** its meter is yellow and filled to that percentage

#### Scenario: Red allowance
- **WHEN** a window reports 90% or more
- **THEN** its meter is red and filled to that percentage

#### Scenario: Limit reached
- **WHEN** a window reports that Go refuses further requests
- **THEN** its meter is red even when its percentage is below 90%

### Requirement: Format Go allowance percentages and explain the thresholds
Percentages MUST be shown without a fractional part when they are whole numbers and with one decimal place otherwise, and MUST be clamped to the 0–100% range. A legend below the three rows MUST explain the thresholds with colored squares like the context legend, indented so the squares align with the left edge of the meters.

#### Scenario: Percentage formatting
- **WHEN** a window reports a fractional or out-of-range percentage
- **THEN** the row omits the fraction for whole numbers, otherwise shows exactly one decimal place, clamped to 0%–100%, and the meter uses the same clamped value

#### Scenario: Legend explains the thresholds
- **WHEN** the OpenCode Abo block is visible
- **THEN** a legend directly below the three rows shows a green square with `<75%`, a yellow square with `<90%`, and a red square with `≥90%`, using the same colors as the meters

### Requirement: Show the elapsed fraction of each Go allowance window in its meter
Each Go allowance meter MUST show how much of its window's time has passed, positioned proportionally across the meter's width so fill and elapsed time can be compared. The fraction MUST be derived from the reported reset instant and the window's documented length: five hours from the rolling window's first use, one week ending Monday 00:00 UTC, and the billing cycle's month, whose start is derived from the reset instant.

#### Scenario: Rolling window in progress
- **WHEN** the rolling window resets five hours after its first use and two hours have passed
- **THEN** its progress marker sits at 40% of the meter's width

#### Scenario: Weekly window in progress
- **WHEN** the weekly window resets on the coming Monday 00:00 UTC and three and a half days of the week have passed
- **THEN** its progress marker sits at half of the meter's width

#### Scenario: Monthly window in progress
- **WHEN** the monthly window resets at the end of the billing-cycle month
- **THEN** its progress marker reflects the fraction of that month which has passed

#### Scenario: Window has not started or has ended
- **WHEN** the rolling window has no use yet and resets five hours from now, or the reported reset instant is in the past
- **THEN** the progress marker sits at the left edge or the right edge of the meter respectively

### Requirement: Integrate the Go progress marker without affecting the meter layout
The elapsed-time marker MUST occupy exactly one cell inside the existing meter, replacing a fill or unused cell, and MUST use a neutral text color distinct from the meter's green, yellow, and red fills and from the dimmed unused portion. Meters MUST keep their equal lengths and the percentage column MUST keep its shared width; the marker MUST NOT add rows, cells, or text to the row.

#### Scenario: Layout stays unchanged
- **WHEN** the progress marker is shown for all three windows
- **THEN** each row keeps its label, meter length, and right-aligned percentage column, and the block gains no extra line

#### Scenario: Marker is distinguishable from the bar
- **WHEN** the marker falls inside a filled segment or inside the unused portion
- **THEN** it remains visible as a distinct dot in the neutral text color

### Requirement: Omit the Go progress marker when progress cannot be shown
The marker MUST be omitted, leaving the meter as it is today, when the meter's reset instant is missing or not finite, or when the meter is narrower than three cells.

#### Scenario: Reset instant unavailable
- **WHEN** a window reports a percentage but no usable reset instant
- **THEN** its meter shows the fill and unused portion without a progress marker

#### Scenario: Sidebar too narrow
- **WHEN** the meter has fewer than three cells of width
- **THEN** no progress marker is drawn and the meter still fills proportionally

### Requirement: Resolve Go limits through both client paths
The dashboard MUST use the newer `client.experimental.usage.limits` function when it is callable, otherwise the legacy `client.usage.limits` function. It MUST hide the Go block only when neither path exposes a callable limits function.

#### Scenario: Newer alias is usable
- **WHEN** `client.experimental.usage.limits` is a function
- **THEN** the dashboard reads the limits through that path

#### Scenario: Newer alias exists without limits
- **WHEN** `client.experimental.usage` exists but has no callable `limits`, and `client.usage.limits` is a function
- **THEN** the dashboard reads the limits through the legacy path and still shows the Go block

#### Scenario: Neither path is usable
- **WHEN** neither client path exposes a callable `limits` function
- **THEN** the Go block is hidden and the rest of the dashboard is unchanged
