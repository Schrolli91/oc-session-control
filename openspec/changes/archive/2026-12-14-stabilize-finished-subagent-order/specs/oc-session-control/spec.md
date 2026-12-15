# Spec Delta

## MODIFIED Requirements

### Requirement: Show agent status
The dashboard MUST show a status icon for the main session and each subagent, prioritizing pending user input, active execution, the latest result, then idle. Pending input uses a yellow question mark; active execution uses a rotating blue spinner. Results remain visible until the next execution starts: success as a green check, abort as a yellow dot, and failure as a red `×`. Idle without a known result uses a gray dot.

#### Scenario: Status priority for the main session and subagents
- **WHEN** an agent is waiting for input, running, idle, or has a latest result
- **THEN** the dashboard shows the icon before its name according to the defined priority; pending input and active execution take precedence over a stored result

#### Scenario: Show execution results
- **WHEN** an execution succeeds, fails, or is interrupted, and no input is pending or execution is active
- **THEN** the dashboard shows a green check, red `×`, or yellow dot until the next execution starts

#### Scenario: Idle without a known result
- **WHEN** an agent is idle and has no known execution result
- **THEN** the dashboard shows a gray dot instead of a success icon

#### Scenario: Prioritize subagents by status
- **WHEN** the agent family contains subagents waiting for input, running, successful, failed, aborted, and idle
- **THEN** the main session remains first, waiting and running subagents appear above every finished subagent, and finished subagents appear below them with the most recently finished first

#### Scenario: Order finished subagents by finish recency
- **WHEN** two or more subagents have finished and another subagent finishes
- **THEN** the most recently finished subagent appears directly below the active subagents and every previously finished subagent keeps its position below it

#### Scenario: Finished status changes keep positions
- **WHEN** a finished subagent's status changes between successful, failed, aborted, and idle without a new finish event
- **THEN** its position in the finished block does not change

#### Scenario: Repeated finish event
- **WHEN** a subagent reports another terminal execution event without a fresh start
- **THEN** it counts as a new finish and moves to the newest position in the finished block

#### Scenario: Resumed subagent rejoins the active block
- **WHEN** a finished subagent starts running or waits for input again
- **THEN** it moves above the finished block, and when it finishes again it becomes the most recently finished subagent

#### Scenario: Finish time is unknown
- **WHEN** subagents are already finished or idle when the dashboard first observes them
- **THEN** they appear below subagents with a known finish time, in family order

### Requirement: Keep subagent rows stable during unrelated session updates
The sidebar MUST keep each subagent row visible without flicker when updates to another session leave that subagent’s displayed values unchanged.

#### Scenario: Main-session updates while subagents are idle
- **WHEN** the main session updates while one or more idle subagents’ displayed values remain unchanged
- **THEN** each idle subagent row remains visible without flicker

#### Scenario: Subagent rows reorder after a status change
- **WHEN** a subagent becomes active or finishes and the list reorders
- **THEN** each row remains associated with its session, and its displayed status and actions target that session
