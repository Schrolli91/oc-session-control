# Spec Delta

## ADDED Requirements

### Requirement: Show the OpenCode Go allowance above the session overview
The dashboard MUST show an “OpenCode Abo” block above the “Session Overview” divider only while the current location reports an OpenCode Go subscription. The block MUST show `5h`, `We`, and `Mo` rows for the rolling, weekly, and monthly windows. The heading MUST be collapsible and MUST start expanded.

#### Scenario: Subscription is detected
- **WHEN** the current location reports an OpenCode Go subscription with all three windows
- **THEN** the sidebar shows “OpenCode Abo” above “Session Overview” with `5h`, `We`, and `Mo` rows in that order

#### Scenario: No subscription is detected
- **WHEN** the current location reports no OpenCode Go subscription, or the limits cannot be read and no earlier values are known
- **THEN** neither the “OpenCode Abo” heading nor any of its rows is shown, and the rest of the dashboard is unchanged

#### Scenario: Heading collapses
- **WHEN** the user clicks the “OpenCode Abo” heading
- **THEN** the rows and legend hide while the heading remains, and clicking the heading again shows them

#### Scenario: Limits refresh periodically
- **WHEN** the OpenCode Go allowance changes while the dashboard stays open
- **THEN** the displayed values update within 60 seconds without hiding or rebuilding the block

#### Scenario: Session location changes
- **WHEN** the displayed session moves to a location with a different OpenCode Go subscription state
- **THEN** the block immediately reflects that location, including hiding itself when the new location has no subscription

#### Scenario: A refresh fails after values were shown
- **WHEN** reading the limits fails after the block already showed values for the current location
- **THEN** the block keeps showing the last known values instead of disappearing or showing fabricated percentages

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
