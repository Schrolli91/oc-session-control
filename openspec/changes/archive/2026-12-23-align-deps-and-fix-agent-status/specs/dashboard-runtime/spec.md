# Spec Delta

## MODIFIED Requirements

### Requirement: Keep the dashboard available when host data is incomplete
The dashboard MUST render a usable sidebar when optional or malformed host data is missing, and MUST identify unavailable values without throwing or replacing missing values with fabricated numbers. When context data or its model limit is unavailable, the context row MUST show “Context: unavailable” instead of mixing unavailable text with dash placeholders.

#### Scenario: Session or model details are unavailable
- **WHEN** a session, model catalog, token counter, or provider detail is missing or malformed
- **THEN** the dashboard shows the corresponding value as unavailable and keeps other available sections visible

#### Scenario: A session family changes during refresh
- **WHEN** a session disappears from the family while dashboard data is refreshing
- **THEN** the sidebar remains mounted and renders the remaining sessions without an exception

#### Scenario: Permission or question list is unavailable
- **WHEN** the host returns no permission or question list for a session, or the list is undefined
- **THEN** the dashboard treats the session as having no pending input and does not throw or show a question mark

#### Scenario: Stale cached host data after the host clears it
- **WHEN** a previously non-empty host value (such as a pending permission, question form, or other cached session field) becomes empty or unavailable on the host
- **THEN** the dashboard reflects the cleared state instead of serving the old cached value
