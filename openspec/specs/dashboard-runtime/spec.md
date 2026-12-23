# dashboard-runtime Specification

## Purpose

Defines the dashboard runtime contract: plugin loading and sidebar availability, whole-transcript loading and guarded refresh scope, lifecycle disposal, data freshness, and resilience to incomplete or malformed host data.

## Requirements

### Requirement: Show the project-local plugin in the sidebar by default
The dashboard MUST load from this repository's project-local OpenCode plugin directory without global configuration, and MUST also support installation as a local plugin directory or a configured TUI package in another project or the global plugin directory. It MUST display in the sidebar by default during an active session.

#### Scenario: Dashboard appears in the project sidebar
- **WHEN** the user starts OpenCode with this project as the project directory and opens a session
- **THEN** the session overview and agent values appear directly in the sidebar, without a slash command, global installation, or publication

#### Scenario: Dashboard appears from another project
- **WHEN** the user installs the plugin directory under another project's `.opencode/plugins/` directory or configures its TUI package through OpenCode's supported plugin settings
- **THEN** the session overview and agent values appear in that project's sidebar without changing dashboard behavior

#### Scenario: Dashboard appears from the global plugin directory
- **WHEN** the user installs the plugin under OpenCode's global plugin directory and opens a session
- **THEN** the session overview and agent values appear in the sidebar

### Requirement: Read the whole session transcript
The dashboard MUST read every message page a session's host still serves, not only the newest page the client loads by default, and MUST keep already loaded pages while usage updates refresh the session. Values derived from messages MUST reflect the whole transcript whenever the host still offers it.

#### Scenario: Session is longer than the default page
- **WHEN** a session has more messages than the client's default page, and a model switch or a skill load is older than that page
- **THEN** the dashboard loads the remaining pages and derives its message-based values from the whole transcript instead of from the newest page alone

#### Scenario: Usage update refreshes a session with loaded history
- **WHEN** new usage data arrives for a session whose older message pages are already loaded
- **THEN** the loaded older messages stay loaded instead of being replaced by the newest page

#### Scenario: Host no longer serves older messages
- **WHEN** the host has compacted a session and no longer returns its older messages
- **THEN** the dashboard reads every message the host still serves and does not treat the first loaded page as the whole transcript

#### Scenario: Backfill waits for an active page load
- **WHEN** a history refresh finds more pages while an ordinary page load is in progress
- **THEN** the dashboard waits for that load to settle, then loads all remaining pages if any remain, without starting conflicting loads

#### Scenario: Active page load exhausts history
- **WHEN** an ordinary page load finishes and no older pages remain
- **THEN** the dashboard does not start a redundant full-history backfill

### Requirement: Avoid redundant history reloads during execution updates
The dashboard MUST refresh session values on ordinary execution lifecycle events without reloading an already available transcript. It MUST still load history when none is available and MUST apply explicit history-changing updates, including compaction, even when they overlap a lightweight refresh.

#### Scenario: Execution update with loaded transcript
- **WHEN** an ordinary execution lifecycle event arrives for a session with loaded messages
- **THEN** the dashboard refreshes session values without invalidating, syncing, or backfilling the message history

#### Scenario: Execution update without loaded transcript
- **WHEN** an ordinary execution lifecycle event arrives for a session with no loaded messages
- **THEN** the dashboard loads the available message history so message-derived values can be computed

#### Scenario: Compaction overlaps a lightweight refresh
- **WHEN** a compaction event requests a history update while a lightweight refresh for the same session is in progress
- **THEN** the dashboard completes a history-changing refresh and updates its message-derived values from the available transcript

### Requirement: Keep usage data up to date
The dashboard MUST update totals and agent values as soon as new session or usage data becomes available for the displayed agent family.

#### Scenario: New usage data arrives
- **WHEN** OpenCode provides updated cost or token usage data for an agent
- **THEN** the dashboard shows the updated values for that agent and any affected totals

#### Scenario: Compaction updates context
- **WHEN** OpenCode completes compaction of a displayed session
- **THEN** the dashboard reloads its messages and updates context values and derived bars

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

### Requirement: Stop pending session refresh work after disposal
Disposal MUST prevent pending refresh work from starting additional host sync, invalidation, or form operations. Operations already started may finish, and their promises MUST settle without unhandled rejections.

#### Scenario: Dispose while a session sync is pending
- **WHEN** a refresh is waiting for a session, message, or permission sync and the tracker is disposed
- **THEN** after the pending sync settles, the refresh starts no further sync, invalidation, transcript loading, or form operation

#### Scenario: Pending refresh promises settle after disposal
- **WHEN** the tracker is disposed while refresh operations are pending
- **THEN** those refresh promises settle safely and disposal remains idempotent with listener cleanup preserved

### Requirement: Refresh only the displayed agent family
Automatic event handling MUST limit host refresh work to the displayed root session, its known subagents, and the newly created child named by an event whose parent is in that family. It MUST NOT invalidate, sync, load message history, or refresh form data for a session outside that set.

#### Scenario: Usage event for an unrelated session
- **WHEN** a usage or status event arrives for a session outside the displayed agent family
- **THEN** the dashboard performs no host sync, history load, invalidation, or form refresh for that unrelated session

#### Scenario: New subagent of the displayed root
- **WHEN** an event carries the displayed root as parent and a child session that is not part of the known family yet
- **THEN** the root and that new child refresh so the subagent appears without waiting for the next family observation

#### Scenario: Event for a displayed subagent
- **WHEN** an event arrives whose parent is the displayed root and whose session is a known subagent
- **THEN** the root and that subagent refresh as today

#### Scenario: Event for the displayed subagent with its parent outside the family
- **WHEN** the displayed session is a subagent and an event arrives for it with the parent session outside the active family
- **THEN** the displayed subagent refreshes without refreshing the unrelated parent

#### Scenario: Event for the displayed root
- **WHEN** an event arrives for the displayed root session itself
- **THEN** the root refreshes as today

#### Scenario: Family is not known yet
- **WHEN** an event arrives before the dashboard has resolved its active family
- **THEN** the event may refresh its session so the initial render is not blocked

#### Scenario: Permission or form event for an unrelated session
- **WHEN** a permission or form event arrives for a session outside the displayed agent family
- **THEN** the dashboard does not refresh that session's permission or form data

### Requirement: Tolerate malformed model pricing entries
The dashboard MUST render model pricing, cache-savings estimates, and model details from valid cost tiers while treating malformed entries as unavailable, without throwing.

#### Scenario: Cost catalog contains a null entry
- **WHEN** a model's cost catalog contains `null`, `undefined`, or non-object entries alongside valid tiers
- **THEN** the dashboard ignores the malformed entries, uses the valid tiers, and keeps rendering

#### Scenario: Cost entry lacks price fields
- **WHEN** a cost entry omits input, cache-read, or cache-write prices
- **THEN** the affected rates and savings estimates are shown as unavailable instead of fabricated

#### Scenario: Model details use a malformed catalog
- **WHEN** the user opens model details for a model whose cost catalog is malformed
- **THEN** the dialog opens and shows the available details with unavailable rates for the missing values

#### Scenario: Valid pricing is unaffected
- **WHEN** all cost entries are well formed
- **THEN** pricing, savings estimates, and model details behave exactly as before

### Requirement: Keep dashboard interactions exception-safe
Dashboard actions and skill-insertion setup MUST clean up after host callback or promise failures without leaving unhandled rejections, stale listeners, an orphaned timeout, or a crashed sidebar.

#### Scenario: Model-details dialog promise rejects
- **WHEN** the host rejects the model-details alert promise
- **THEN** the rejection is handled, no unhandled rejection occurs, and the sidebar remains usable

#### Scenario: Focus callback fires before the picker timeout exists
- **WHEN** a skill-insertion focus callback stops the flow before the timeout handle has been created
- **THEN** cleanup runs without throwing and no stale listener or scheduled insertion remains

#### Scenario: Cleanup removes an unregistered frame callback
- **WHEN** the skill-insertion flow stops before it registered its frame callback
- **THEN** cleanup completes without throwing

#### Scenario: Renderer listener registration fails
- **WHEN** registering the skill-insertion focus listener throws
- **THEN** the timeout and any registered callbacks are cleaned up and the failure does not escape to the host
