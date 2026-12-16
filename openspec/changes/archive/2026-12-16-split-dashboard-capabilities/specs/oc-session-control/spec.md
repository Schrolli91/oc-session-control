# Spec Delta

## REMOVED Requirements

### Requirement: Show the project-local plugin in the sidebar by default
**Reason**: Moved unchanged to `dashboard-runtime` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-runtime/spec.md`; update references to the new capability path.

### Requirement: Show total session costs
**Reason**: Moved unchanged to `session-overview` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/session-overview/spec.md`; update references to the new capability path.

### Requirement: Break down costs and context per agent
**Reason**: Moved unchanged to `agent-list` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/agent-list/spec.md`; update references to the new capability path.

### Requirement: Bind context usage to the model that reported it
**Reason**: Moved unchanged to `agent-list` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/agent-list/spec.md`; update references to the new capability path.

### Requirement: Show each agent’s model name
**Reason**: Moved unchanged to `agent-list` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/agent-list/spec.md`; update references to the new capability path.

### Requirement: Open model details
**Reason**: Moved unchanged to `agent-list` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/agent-list/spec.md`; update references to the new capability path.

### Requirement: Show agent status
**Reason**: Moved unchanged to `agent-list` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/agent-list/spec.md`; update references to the new capability path.

### Requirement: Keep subagent rows stable during unrelated session updates
**Reason**: Moved unchanged to `agent-list` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/agent-list/spec.md`; update references to the new capability path.

### Requirement: Use colors from the active theme
**Reason**: Moved unchanged to `dashboard-ui` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-ui/spec.md`; update references to the new capability path.

### Requirement: Keep the dashboard available when host data is incomplete
**Reason**: Moved unchanged to `dashboard-runtime` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-runtime/spec.md`; update references to the new capability path.

### Requirement: Show the agent-family usage overview
**Reason**: Moved unchanged to `session-overview` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/session-overview/spec.md`; update references to the new capability path.

### Requirement: Keep usage overview bars full-width and stable during updates
**Reason**: Moved unchanged to `session-overview` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/session-overview/spec.md`; update references to the new capability path.

### Requirement: Read the whole session transcript
**Reason**: Moved unchanged to `dashboard-runtime` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-runtime/spec.md`; update references to the new capability path.

### Requirement: Avoid redundant history reloads during execution updates
**Reason**: Moved unchanged to `dashboard-runtime` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-runtime/spec.md`; update references to the new capability path.

### Requirement: Estimate cache savings
**Reason**: Moved unchanged to `session-overview` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/session-overview/spec.md`; update references to the new capability path.

### Requirement: Show cache hit rates per agent
**Reason**: Moved unchanged to `cache-panel` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/cache-panel/spec.md`; update references to the new capability path.

### Requirement: Collapse stale subagent cache blocks
**Reason**: Moved unchanged to `cache-panel` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/cache-panel/spec.md`; update references to the new capability path.

### Requirement: Show cache TTL live
**Reason**: Moved unchanged to `cache-panel` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/cache-panel/spec.md`; update references to the new capability path.

### Requirement: Visualize main-agent context usage
**Reason**: Moved unchanged to `session-overview` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/session-overview/spec.md`; update references to the new capability path.

### Requirement: Keep usage data up to date
**Reason**: Moved unchanged to `dashboard-runtime` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-runtime/spec.md`; update references to the new capability path.

### Requirement: Keep dashboard section headings stable during live updates
**Reason**: Moved unchanged to `dashboard-ui` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-ui/spec.md`; update references to the new capability path.

### Requirement: Show the main session’s skill list
**Reason**: Moved unchanged to `skill-panel` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/skill-panel/spec.md`; update references to the new capability path.

### Requirement: Use the same light blue for loaded skills and spinner
**Reason**: Moved unchanged to `dashboard-ui` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-ui/spec.md`; update references to the new capability path.

### Requirement: Show skill token estimates
**Reason**: Moved unchanged to `skill-panel` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/skill-panel/spec.md`; update references to the new capability path.

### Requirement: Collapse unloaded skills
**Reason**: Moved unchanged to `skill-panel` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/skill-panel/spec.md`; update references to the new capability path.

### Requirement: Insert a skill into chat input with a click
**Reason**: Moved unchanged to `skill-panel` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/skill-panel/spec.md`; update references to the new capability path.

### Requirement: Keep dashboard controls mouse-only
**Reason**: Moved unchanged to `dashboard-ui` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-ui/spec.md`; update references to the new capability path.

### Requirement: Show loaded skills per subagent
**Reason**: Moved unchanged to `skill-panel` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/skill-panel/spec.md`; update references to the new capability path.

### Requirement: Check for updates without delaying the dashboard
**Reason**: Moved unchanged to `update-notifications` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/update-notifications/spec.md`; update references to the new capability path.

### Requirement: Show an update notice when a newer release exists
**Reason**: Moved unchanged to `update-notifications` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/update-notifications/spec.md`; update references to the new capability path.

### Requirement: Open the GitHub releases page from the update notice
**Reason**: Moved unchanged to `update-notifications` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/update-notifications/spec.md`; update references to the new capability path.

### Requirement: Keep the session overview divider visible
**Reason**: Moved unchanged to `dashboard-ui` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-ui/spec.md`; update references to the new capability path.

### Requirement: Truncate sidebar labels by terminal-cell width
**Reason**: Moved unchanged to `dashboard-ui` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-ui/spec.md`; update references to the new capability path.

### Requirement: Keep sidebar content clear of the scrollbar
**Reason**: Moved unchanged to `dashboard-ui` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-ui/spec.md`; update references to the new capability path.

### Requirement: Stop pending session refresh work after disposal
**Reason**: Moved unchanged to `dashboard-runtime` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-runtime/spec.md`; update references to the new capability path.

### Requirement: Activate dashboard controls only on completed clicks
**Reason**: Moved unchanged to `dashboard-ui` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-ui/spec.md`; update references to the new capability path.

### Requirement: Show the OpenCode Go allowance above the session overview
**Reason**: Moved unchanged to `opencode-go-allowance` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/opencode-go-allowance/spec.md`; update references to the new capability path.

### Requirement: Show the workspace usage link in the Abo block
**Reason**: Moved unchanged to `opencode-go-allowance` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/opencode-go-allowance/spec.md`; update references to the new capability path.

### Requirement: Keep Go allowance meters equally long
**Reason**: Moved unchanged to `opencode-go-allowance` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/opencode-go-allowance/spec.md`; update references to the new capability path.

### Requirement: Color and fill Go allowance meters by utilization
**Reason**: Moved unchanged to `opencode-go-allowance` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/opencode-go-allowance/spec.md`; update references to the new capability path.

### Requirement: Format Go allowance percentages and explain the thresholds
**Reason**: Moved unchanged to `opencode-go-allowance` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/opencode-go-allowance/spec.md`; update references to the new capability path.

### Requirement: Show the elapsed fraction of each Go allowance window in its meter
**Reason**: Moved unchanged to `opencode-go-allowance` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/opencode-go-allowance/spec.md`; update references to the new capability path.

### Requirement: Integrate the Go progress marker without affecting the meter layout
**Reason**: Moved unchanged to `opencode-go-allowance` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/opencode-go-allowance/spec.md`; update references to the new capability path.

### Requirement: Omit the Go progress marker when progress cannot be shown
**Reason**: Moved unchanged to `opencode-go-allowance` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/opencode-go-allowance/spec.md`; update references to the new capability path.

### Requirement: Fail closed when a family counter is unavailable
**Reason**: Moved unchanged to `cache-panel` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/cache-panel/spec.md`; update references to the new capability path.

### Requirement: Refresh only the displayed agent family
**Reason**: Moved unchanged to `dashboard-runtime` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-runtime/spec.md`; update references to the new capability path.

### Requirement: Tolerate malformed model pricing entries
**Reason**: Moved unchanged to `dashboard-runtime` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-runtime/spec.md`; update references to the new capability path.

### Requirement: Resolve Go limits through both client paths
**Reason**: Moved unchanged to `opencode-go-allowance` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/opencode-go-allowance/spec.md`; update references to the new capability path.

### Requirement: Keep dashboard interactions exception-safe
**Reason**: Moved unchanged to `dashboard-runtime` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/dashboard-runtime/spec.md`; update references to the new capability path.

### Requirement: Retain execution results for the plugin lifetime
**Reason**: Moved unchanged to `agent-list` as part of splitting the monolithic capability.
**Migration**: Behavior is preserved in `specs/agent-list/spec.md`; update references to the new capability path.
