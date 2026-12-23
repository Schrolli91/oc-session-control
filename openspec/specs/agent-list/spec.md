# agent-list Specification

## Purpose

Defines the main-agent and subagent rows, including per-agent cost and context display, model names and model details, status icons and ordering, row stability, and retained execution results.

## Requirements

### Requirement: Break down costs and context per agent
The dashboard MUST show the main session and known subagents in a compact list. Each entry MUST show its name and cost on one line, with context percentage and compact used/total tokens on the next line. A subtle divider labeled “↳ Subagents (n)” MUST separate the main session and its skills from subagent entries and show the number of subagents in parentheses.

#### Scenario: Compact agent list
- **WHEN** a session is active and the sidebar is visible
- **THEN** each entry shows the name in white and its known cost in the plugin's blue accent; below, the context percentage and token counts appear in gray. Used tokens use one decimal place with k/M suffixes (for example, “60.1k”), while the context limit remains compact and whole-numbered (for example, “1M”). The context row starts under the name, and the status icon sits alone at the left edge. The title is limited to the available single-line width before the cost and shortened with an ellipsis when needed.

#### Scenario: Unavailable cost stays muted
- **WHEN** an agent’s cost cannot be determined
- **THEN** its entry shows `unavailable` in gray instead of the blue cost color

#### Scenario: Open a subagent with a click
- **WHEN** the user completes a left click on a subagent entry without moving the pointer
- **THEN** its session opens in the main window

#### Scenario: Separate the main session from subagent sessions
- **WHEN** a main session and at least one subagent are displayed
- **THEN** after a blank line, a subtle solid horizontal divider labeled “↳ Subagents (n)” separates the main session and its skills from the subagent entries, where n is the displayed subagent count. No additional group heading or group total appears, and subagent entries have no blank lines between them.

#### Scenario: Show the main entry's own cost
- **WHEN** the main session and its subagents are listed and all costs are known
- **THEN** the main entry shows the main session's own cost, which is lower than the family total shown in the “Session usage” heading whenever subagents have spent anything

### Requirement: Bind context usage to the model that reported it
The dashboard MUST compute the context percentage and the used/total token row from the model of the agent’s latest assistant usage, independently of the model selected on the session.

#### Scenario: Selection changed but no new usage arrived
- **WHEN** the session’s selected model differs from the model of the agent’s latest assistant usage
- **THEN** the context percentage and the used/total tokens keep using the latest assistant usage’s token counts and that model’s context limit

#### Scenario: No assistant usage yet
- **WHEN** an agent has a selected model but no assistant usage reporting token counts
- **THEN** its context usage is shown as unavailable rather than as a percentage derived from the selected model alone

### Requirement: Show each agent’s model name
The dashboard MUST show a gray row directly below each agent title, with “Model:” on the left and the model name on the right. The row MUST report the model selected on the session, and fall back to the model of the agent’s latest assistant usage only when the session has no selected model.

#### Scenario: Selected model differs from the last used model
- **WHEN** the session has a selected model that differs from the model of its latest assistant usage
- **THEN** the agent entry shows the selected model’s name right-aligned

#### Scenario: Determine the model name from usage data
- **WHEN** the session has no selected model and a model is known from an agent’s latest assistant usage
- **THEN** the agent entry shows that model’s name right-aligned

#### Scenario: Neither a selection nor usage is available
- **WHEN** the session has no selected model and no assistant usage reports a model
- **THEN** the agent entry shows `unavailable` for its model name

### Requirement: Open model details
The dashboard MUST open OpenCode’s native alert dialog with model, provider, limit, and pricing information when the user left-clicks the model name. The model name MUST be underlined when it can open that dialog, for both the main session and subagents; a model label that cannot open the dialog MUST NOT be underlined.

#### Scenario: View model details
- **WHEN** the user clicks an agent’s model name
- **THEN** the native dialog remains open and shows the model name and ID, provider, token limits, and input, cache, and output prices, including any context price tiers; OK or Esc closes it

#### Scenario: Identify a clickable model name
- **WHEN** an agent has a model that can open model details
- **THEN** its model name is underlined in the main session and subagent rows

#### Scenario: Model details are unavailable
- **WHEN** an agent has no model reference that can open model details
- **THEN** its model label is not underlined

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

### Requirement: Keep subagent rows stable during unrelated session updates
The sidebar MUST keep each subagent row visible without flicker when updates to another session leave that subagent’s displayed values unchanged.

#### Scenario: Main-session updates while subagents are idle
- **WHEN** the main session updates while one or more idle subagents’ displayed values remain unchanged
- **THEN** each idle subagent row remains visible without flicker

#### Scenario: Subagent rows reorder after a status change
- **WHEN** a subagent becomes active or finishes and the list reorders
- **THEN** each row remains associated with its session, and its displayed status and actions target that session

### Requirement: Retain execution results for the plugin lifetime
The dashboard MUST record execution starts and finishes for every session whose execution events the tracker observes, including sessions outside the currently displayed family and finishes that occur while another session or tab is displayed. Recorded results MUST NOT be pruned by displayed-session or family changes. Retention is bounded: eviction MUST remove the oldest records first and MUST keep the 100 most recently recorded results. All records reset when the TUI exits.

#### Scenario: Finish recorded while another session is displayed
- **WHEN** a subagent that belongs to a displayed family finishes while the user is viewing a session outside that family
- **THEN** the finish result is recorded and shows for that subagent the next time its family is displayed

#### Scenario: Records survive a family change
- **WHEN** the displayed session changes to another family and later back
- **THEN** previously recorded execution results are still available for the redisplayed sessions

#### Scenario: Oldest records are evicted first
- **WHEN** the number of distinct sessions with recorded results exceeds the retention bound
- **THEN** the oldest recorded results are evicted first, and the 100 most recent results remain available

#### Scenario: Records reset on restart
- **WHEN** the TUI exits and a new OpenCode run starts
- **THEN** no execution results from the previous run are displayed, and agents without a newly recorded result show the gray idle dot
