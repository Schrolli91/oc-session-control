# Spec Delta

## ADDED Requirements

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
