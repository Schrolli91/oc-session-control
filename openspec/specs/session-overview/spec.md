# session-overview Specification

## Purpose

Presents the session overview: total session costs and estimated cache savings, the agent-family token usage breakdown with stable bars, and main-agent context usage visualization.

## Requirements

### Requirement: Show total session costs
The dashboard MUST show the combined costs of the main session and all known subagents in the “Session usage” heading. The cost section MUST be expandable and collapsible, and start expanded. The “◆ Mainagent:” and “↳ Subagents:” rows MUST appear only when the family contains at least one subagent. Every session's cost MUST be counted exactly once: when those rows are shown, the heading MUST equal their sum and the “◆ Mainagent:” row MUST carry only the main session's own cost; when the family has no subagents, the heading alone carries the total.

#### Scenario: Total includes the agent family
- **WHEN** cost data is available for the main session and its subagents
- **THEN** the dashboard shows the sum of all sessions in the agent family on the right of “Session usage” and, when the family has subagents, the individual or partial totals in indented gray rows labeled “◆ Mainagent:” and “↳ Subagents:”

#### Scenario: Cost data is partially unavailable
- **WHEN** cost data is unavailable for at least one agent in the family
- **THEN** the dashboard shows the available total and marks it as incomplete rather than treating missing values as zero

#### Scenario: Format prices consistently
- **WHEN** the dashboard shows session or agent costs
- **THEN** all prices are shown to exactly four decimal places

#### Scenario: No subagents are present
- **WHEN** the main session has no subagents
- **THEN** neither the “◆ Mainagent:” nor the “↳ Subagents:” row is shown under “Session usage”, and the heading alone shows the total

#### Scenario: Subagents present but free
- **WHEN** the main session has at least one subagent whose cost is `$0.0000`
- **THEN** the “◆ Mainagent:” and “↳ Subagents:” rows are shown, with the “↳ Subagents:” row reading `$0.0000`

#### Scenario: Cost section is expanded by default
- **WHEN** the session overview is first displayed
- **THEN** “Saved (est.):” is visible under “Session usage” as an indented gray row, and “◆ Mainagent:” and “↳ Subagents:” are visible there only when the family has at least one subagent

#### Scenario: Collapse and expand the cost section
- **WHEN** the user clicks “Session usage”
- **THEN** the cost rows are hidden or shown again while the heading and agent-family total remain visible

#### Scenario: Count each session's cost once
- **WHEN** the agent family consists of the main session and one or more subagents whose costs are all known
- **THEN** the “◆ Mainagent:” row shows only the main session's own cost, the “↳ Subagents:” row shows the sum of the subagent costs, and adding the two rows equals the “Session usage” heading exactly once

#### Scenario: Stop subagent costs from climbing the main row
- **WHEN** subagents spend while the main session itself makes no calls
- **THEN** the “◆ Mainagent:” row stays unchanged and only the “↳ Subagents:” row and the heading increase

### Requirement: Estimate cache savings
The dashboard MUST estimate cache savings by pricing each assistant call’s cache-read tokens with that call’s own model’s applicable prices — the context price tier when the call’s window exceeds it, minus the cache-write premium, clamped at zero — then label the indented gray estimate row “Saved (est.):”. When part of the family’s cache reads cannot be priced, the row MUST report that as `(partial)`; when no cache read can be priced, it MUST be marked unavailable.

#### Scenario: Model switch keeps the estimate
- **WHEN** a session’s assistant history contains calls on more than one model and every call’s model has an input and a cache-read price
- **THEN** the dashboard sums each call’s own savings estimate and shows the row as a price, not as unavailable

#### Scenario: Selecting a model before using it
- **WHEN** the session’s selected model differs from the models in its assistant history but no assistant call has run on the new model yet
- **THEN** the dashboard still shows the estimate for the calls that exist instead of marking the row unavailable

#### Scenario: Part of the family cannot be priced
- **WHEN** some sessions’ cache reads can be priced and another session’s cache reads cannot be priced or attributed
- **THEN** the dashboard shows the priced total followed by `(partial)` rather than hiding the whole row

#### Scenario: Compacted history shortens the estimate
- **WHEN** a session’s history no longer contains the assistant calls that produced part of its cache reads
- **THEN** the dashboard counts only the calls it can still see and reports the row as `(partial)` instead of estimating the missing part

#### Scenario: Cache savings have no model prices
- **WHEN** input or cache-read prices are unavailable for every cache read in the agent family
- **THEN** the dashboard marks “Saved (est.):” as unavailable instead of inventing a savings value

#### Scenario: No cache reads at all
- **WHEN** the agent family reports no cache reads
- **THEN** the dashboard shows the zero estimate instead of marking the row unavailable

#### Scenario: Show Total saved as the third row
- **WHEN** usage data is available for the session overview
- **THEN** the dashboard shows the indented gray “Saved (est.):” row after the visible “Mainagent:” and “Subagents:” cost rows and before Session Total, directly under the heading when no cost rows are shown

#### Scenario: Model switch older than the loaded transcript
- **WHEN** a session’s lifetime cache reads include calls made under an earlier model, and that model switch is not in the messages the client loaded by default
- **THEN** the dashboard prices those calls under their own model instead of pricing the whole lifetime counter with the newest model

#### Scenario: Assistant call reports no cache reads
- **WHEN** one assistant call in a session reports no cache-read token count while other calls in the session report cache reads with known prices
- **THEN** the dashboard skips that call and still shows the session’s priced savings instead of dropping the session’s contribution to zero

#### Scenario: Lifetime reads exceed the visible calls
- **WHEN** a session’s lifetime cache-read counter is larger than the sum of the cache reads its loaded assistant calls report, with no recorded compaction
- **THEN** the dashboard reports the priced part followed by `(partial)` instead of presenting the lower bound as a complete figure

#### Scenario: Price above the context tier
- **WHEN** an assistant call’s context window exceeds the model’s context price tier threshold
- **THEN** that call’s cache-read tokens are priced with the context tier’s input and cache-read prices instead of the model’s base prices

#### Scenario: Subtract cache-write costs
- **WHEN** an assistant call reports cache-write tokens
- **THEN** the estimate subtracts that call’s cache-write premium (cache-write price minus input price) for those tokens from the call’s savings

#### Scenario: Savings are never negative
- **WHEN** a call’s cache-write premium exceeds its cache-read savings
- **THEN** that call contributes zero to the estimate instead of a negative amount

### Requirement: Show the agent-family usage overview
The dashboard MUST aggregate reported assistant tokens across the agent family into a compact hierarchy of session, input, and output totals. “Session Total” MUST be clickable, expanded by default, and show cumulative input and output rather than context-window usage. The overview MUST use session counters so totals survive compaction.

#### Scenario: Show agent-family usage values
- **WHEN** assistant usage data is available for the main session and its subagents
- **THEN** the dashboard shows aggregated agent-family values in a hierarchy: Session Total, ↓ Input with Cache Hit/Miss/Write, and ↑ Output with Reasoning/Response. These labels have no colons. The block starts expanded; all content is indented under its heading, with subcategories aligned with their Input/Output row. Blank lines separate this block from the cost and Cache blocks.

#### Scenario: Calculate session and group totals
- **WHEN** all required values are available
- **THEN** the dashboard calculates Input as `input + cache hit + cache write`, with Cache miss equal to the `input` counter; Output total as `output + reasoning`; Reasoning as `reasoning`; Response as the reported visible `output`; and Session total as Input plus Output total across the agent family. Subcategories are not counted again in their group total. Cache Hit is green, Cache Miss red, Cache Write yellow, Reasoning purple, and Response blue. Each subcategory has a colored square; its label and token value remain neutral.

#### Scenario: Show only available and consistent values
- **WHEN** a value for a category is missing or a subcategory cannot be derived consistently from reported values
- **THEN** the dashboard shows only computable values. Unavailable values are not shown as zero or negative, and a group total appears only when its required values are available.

#### Scenario: Show relative proportions in full-width bars
- **WHEN** all subcategories in an Input or Output group are available and consistent, and their sum is greater than zero
- **THEN** the dashboard shows a separate full-width bar directly above that group’s heading and before its values. Segment widths represent each subcategory’s share of the group total.

#### Scenario: Omit bars for invalid distributions
- **WHEN** the group total is zero or a subcategory is missing or inconsistent
- **THEN** the dashboard omits that group’s bar instead of normalizing an incomplete breakdown or showing a zero total

#### Scenario: Session Total is expanded by default
- **WHEN** the session overview is first displayed
- **THEN** the Input and Output groups are visible under “Session Total”

#### Scenario: Collapse and expand Session Total
- **WHEN** the user clicks “Session Total”
- **THEN** Input/Output values and bars are hidden or shown again while the heading and total token count remain visible

#### Scenario: Preserve usage values after compaction
- **WHEN** OpenCode no longer provides older messages in the message list after compaction
- **THEN** the dashboard uses cumulative session token counters so totals are preserved

### Requirement: Keep usage overview bars full-width and stable during updates
Session Total Input and Output bars MUST span the full available width and remain stable when their underlying token distributions are unchanged.

#### Scenario: Preserve usage bars while unrelated session data updates
- **WHEN** session data updates while an Input or Output breakdown remains unchanged
- **THEN** the corresponding bar remains full-width with unchanged segment proportions and does not flicker or disappear

### Requirement: Visualize main-agent context usage
When the main agent’s context usage is known, the dashboard MUST show an indented, thin, single-line Unicode bar below its context row spanning the full available width. The used portion is filled proportionally and colored green (<30%), yellow (<50%), orange (<70%), or red (70% or more); the unused portion MUST use the same subtle, dimmed faint color as section dividers. An indented legend below shows `<30 %`, `<50 %`, `<70 %`, and `≥70 %`.

#### Scenario: Display context usage
- **WHEN** the main agent’s context usage is known
- **THEN** the main entry shows a full-width indented bar for used context with the specified color and an unused remainder matching the subtle, dimmed section dividers; the legend below explains the color thresholds

#### Scenario: Keep the context bar stable during live updates
- **WHEN** a session is active and the main agent’s context percentage remains unchanged while other session data updates
- **THEN** the context bar remains visible and proportional without intermittent disappearance or flicker
