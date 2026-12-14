# Spec Delta

## ADDED Requirements

### Requirement: Fail closed when a family counter is unavailable
The dashboard MUST treat the agent family's cache-hit rate as unavailable when the aggregated input, cache-read, or cache-write counter is not a finite non-negative number. It MUST NOT substitute zero for an unavailable counter or show a rate derived from only the available counters.

#### Scenario: Cache-write counter is unavailable
- **WHEN** the family reports input and cache-read counters but the cache-write counter is unavailable
- **THEN** the “Cache” heading shows the family rate as unavailable instead of calculating a rate with a zero cache-write counter

#### Scenario: Input or cache-read counter is unavailable
- **WHEN** any required family counter for the cache-hit rate is unavailable or invalid
- **THEN** the “Cache” heading shows the family rate as unavailable

#### Scenario: All counters are available
- **WHEN** the family reports finite non-negative input, cache-read, and cache-write counters
- **THEN** the heading shows `Cache-Reads / (Input + Cache-Reads + Cache-Writes)` using all three counters

#### Scenario: Per-agent rates stay independent
- **WHEN** one agent has complete cache counters and the family aggregate does not
- **THEN** that agent's own rate remains visible while the family heading rate is unavailable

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
