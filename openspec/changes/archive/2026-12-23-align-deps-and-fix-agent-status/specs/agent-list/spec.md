# Spec Delta

## MODIFIED Requirements

### Requirement: Show agent status
The dashboard MUST show a status icon for the main session and each subagent, prioritizing pending user input, active execution, the latest result, then idle. Pending input uses a yellow question mark; active execution uses a rotating blue spinner. Results remain visible until the next execution starts on that session, regardless of which session or tab the user displays in between: success as a green check, abort as a yellow dot, and failure as a red `×`. Idle without a known result uses a gray dot.

#### Scenario: Status priority for the main session and subagents
- **WHEN** an agent is waiting for input, running, idle, or has a latest result
- **THEN** the dashboard shows the icon before its name according to the defined priority; pending input and active execution take precedence over a stored result

#### Scenario: Show execution results
- **WHEN** an execution succeeds, fails, or is interrupted, and no input is pending or execution is active
- **THEN** the dashboard shows a green check, red `×`, or yellow dot until the next execution starts

#### Scenario: Idle without a known result
- **WHEN** an agent is idle and has no known execution result
- **THEN** the dashboard shows a gray dot instead of a success icon

#### Scenario: Result persists across displayed-session switches
- **WHEN** an agent has a stored result, the user switches to another session or tab, and returns without that agent starting a new execution
- **THEN** the agent still shows its stored result icon instead of the gray idle dot

#### Scenario: Running subagent keeps its spinner across a switch
- **WHEN** a subagent is executing, the user switches to another session or tab, and returns while the subagent is still executing
- **THEN** the subagent shows the rotating spinner rather than the gray idle dot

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

#### Scenario: Fresh session without pending input
- **WHEN** a fresh session has no pending permission or question and has not started an execution
- **THEN** its status icon is the gray idle dot, not a question mark

#### Scenario: Host reports missing pending-input data
- **WHEN** the host's permission or question list for a session is missing, undefined, or empty
- **THEN** the dashboard treats pending input as absent and shows active-execution, result, or idle status instead of a question mark

#### Scenario: Pending input is actually present
- **WHEN** the host reports an open permission request or an unanswered question form for a session
- **THEN** that session shows the yellow question mark until the host reports it settled

#### Scenario: Stale pending-input data is not reused
- **WHEN** a session previously had pending input and the host now reports none
- **THEN** the dashboard stops showing the question mark even if the host returns no fresh empty list value

#### Scenario: Status icon on OpenCode 2.6.x
- **WHEN** the plugin runs in the OpenCode 2.6.x TUI and an agent is running, finished, failed, or idle
- **THEN** the corresponding spinner, check, cross, or dot glyph is displayed instead of a question mark
