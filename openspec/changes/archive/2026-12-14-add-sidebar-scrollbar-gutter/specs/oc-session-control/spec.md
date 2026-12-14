# Spec Delta

## ADDED Requirements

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
