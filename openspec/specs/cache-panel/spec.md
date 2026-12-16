# cache-panel Specification

## Purpose

Defines cache usage reporting for the agent family and individual agents, including cache hit rates, recent-call statistics, stale subagent block collapse, live time-to-live timers, and counter validation.

## Requirements

### Requirement: Show cache hit rates per agent
The dashboard MUST show the agent family's cumulative cache hit rate in the “Cache” heading and a separate hit rate and latest-call statistics for the main session and each known subagent. The family rate MUST be calculated from the family's summed counters, not as an average of agent rates. Each agent's “Last Hit” row shows its latest-call statistics right-aligned and its live age inline on the left.

#### Scenario: Show agent-family cache rates
- **WHEN** cumulative token counters and at least one assistant call are available
- **THEN** “Cache” shows the total rate `Cache-Reads / (Input + Cache-Reads + Cache-Writes)` across the family, and each agent block shows its own latest rate and change from the previous call in that session; rates are truncated to two decimal places, and changes are rounded to one decimal place and appear before the latest rate

#### Scenario: Show family and per-agent cache rates
- **WHEN** cumulative token counters are available for the family and cache data is available for one or more agents
- **THEN** the “Cache” heading shows `Cache-Reads / (Input + Cache-Reads + Cache-Writes)` across the family, and a block for the main session and each known subagent shows that session's own rate using the same formula; every displayed rate includes a `%` suffix

#### Scenario: Omit the redundant main-agent rate without subagents
- **WHEN** the main session has no known subagents
- **THEN** the Cache heading shows the main session's total rate without a duplicate `◆ Mainagent` rate row, while its combined “Last Hit” row with live age indicator remains visible

#### Scenario: Cache writes are not hits
- **WHEN** the agent family reports cache writes greater than zero
- **THEN** the cache writes are counted in the denominator of the family rate so that they neither raise nor hide the hit rate

#### Scenario: Show each agent's latest call and change
- **WHEN** an agent has assistant calls with cache usage data
- **THEN** its “Last Hit” row shows the latest call's rate and its directional change from the previous call in that same session; rates are truncated to two decimal places and changes are rounded to one decimal place

#### Scenario: Keep cache text colors distinct by role
- **WHEN** the Cache section and agent details are displayed
- **THEN** the “Cache” label and family rate, `◆ Mainagent` label, and subagent arrows and names use the normal foreground (white); each agent's hit rate uses muted gray; the “Last Hit” label, live timer, change, and rate use muted gray, except the age dot, which uses the TTL status color

#### Scenario: Truncate long subagent labels before the cache rate
- **WHEN** a subagent label is too long to fit before its right-aligned cache rate
- **THEN** the subagent name is shortened on one line with a trailing ellipsis and leaves at least one blank character before the right-aligned rate, which retains its `%` suffix

#### Scenario: Cache data is unavailable
- **WHEN** a family or agent rate, latest-call rate, or change cannot be computed from available data
- **THEN** the dashboard shows it as unavailable instead of treating missing or invalid values as zero

### Requirement: Collapse stale subagent cache blocks
The “Cache” section MUST remain clickable and MUST start collapsed. While collapsed, the main session's block MUST always be shown, and a subagent's block MUST be shown only when that subagent's latest cache hit is younger than five minutes; subagents with no usable call timestamp MUST be hidden. Expanding MUST reveal every known subagent block, and collapsing MUST apply the five-minute rule again. A subtle divider labeled “◆ Mainagent” MUST separate Cache from the main entry.

#### Scenario: Cache details start collapsed
- **WHEN** the Cache overview is first displayed
- **THEN** the heading and family hit rate are visible, the main agent block is shown, and a subagent block is shown only when that subagent's latest cache hit is younger than five minutes; the shown blocks are indented once to align under the Cache heading

#### Scenario: Hide a stale subagent block while collapsed
- **WHEN** the Cache overview is collapsed and a subagent's latest cache hit is five minutes old or older, or the subagent has no usable call timestamp
- **THEN** that subagent block is hidden while the main agent block and the Cache heading remain visible

#### Scenario: Keep the main agent block
- **WHEN** the Cache overview is collapsed and the main session's latest cache hit is five minutes old or older, or the main session has no usable call timestamp
- **THEN** the main agent block remains visible

#### Scenario: Collapse and expand Cache details
- **WHEN** the user clicks “Cache”
- **THEN** expanding reveals every subagent block, including stale and timestamp-less ones, and collapsing again hides the stale and timestamp-less subagent blocks while keeping the heading, family hit rate, and main agent block visible

#### Scenario: Hide a subagent when its cache ages past five minutes
- **WHEN** the Cache overview is collapsed and a shown subagent's latest cache hit reaches five minutes of age
- **THEN** that subagent block disappears without further user input

#### Scenario: Visually separate Cache from the main agent
- **WHEN** the Cache section and main entry are displayed one after the other
- **THEN** a blank line and a subtle solid horizontal divider labeled “◆ Mainagent” separate the sections

#### Scenario: Show the divider in a narrow sidebar
- **WHEN** the sidebar is narrower than a divider label and its surrounding spaces
- **THEN** the divider shows a solid line without a truncated label

### Requirement: Show cache TTL live
The Cache section MUST show, for the main session and each shown subagent, elapsed time since that session's latest assistant call as a running timer with a colored dot: green before three minutes, yellow from three to under five minutes, and red from five minutes onward. The timer and dot MUST appear inline in that agent's “Last Hit” row in both collapsed and expanded states, and MUST keep running while collapsed so blocks can age out of the five-minute window.

#### Scenario: Update TTL color based on the latest call
- **WHEN** time passes after the latest assistant call in one or more shown sessions
- **THEN** each inline timer continues from its own session's latest call and its dot changes color at the three- and five-minute thresholds

#### Scenario: Update each agent's TTL independently
- **WHEN** time passes after the latest assistant call in one or more shown sessions
- **THEN** each agent's inline timer advances from its own latest assistant-call timestamp, and its dot changes color at the three- and five-minute thresholds

#### Scenario: Update TTL while collapsed
- **WHEN** time passes after the latest assistant call in a shown session while the Cache section is collapsed
- **THEN** the inline timer advances, its dot changes color at the three- and five-minute thresholds, and a subagent block disappears once its age reaches five minutes

#### Scenario: Agent has no usable call timestamp
- **WHEN** a shown agent has no assistant call with a usable timestamp
- **THEN** its “Last Hit” row shows an unavailable age value and does not show a fresh, aging, or stale status color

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
