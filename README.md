![oc-session-control sidebar overview](assets/oc-session-control-overview.png)

oc-session-control - OpenCode V2 TUI plugin that adds a sidebar for session costs, token usage, context, agents, skills, and subagents.

## Installation

```sh
opencode plugin add oc-session-control
```

Restart OpenCode after installation. Releases are published to npm. OpenCode 2.3.x cannot install Git dependencies that define a `build` script ([opencode#49704](https://github.com/anomalyco/opencode/issues/49704)).

## Uninstallation

```sh
opencode plugin remove oc-session-control
```

Restart OpenCode afterwards.

## Features

The sidebar shows data for the current session:

- Session costs, including main agent and subagent costs, plus estimated cache savings.
- OpenCode Go allowance for the 5-hour, weekly, and monthly windows, shown when the location reports an OpenCode Go subscription. The "OpenCode Abo" heading expands automatically while an OpenCode Go model is selected and collapses for other models; the expanded block shows the workspace name as a link to its usage page when a URL is available.
- Token totals for input, cache reads and writes, output, and reasoning. These are token counts, not context-window usage.
- Cache hit rate, change since the last call, and time-to-live status. Only recently active subagents are shown until the section is expanded.
- Main agent status, model, context usage, and cost. Click the model name to open its details.
- Loaded and unloaded skills with token estimates. Click a skill to insert its `@skill` reference into a focused prompt; it is not sent.
- Subagent model, context, and loaded skills. Click a row to open that session.

Click a section heading to collapse or expand it. The dashboard is mouse-only and adds no keyboard bindings. Skill insertion works only when a prompt editor is focused. The plugin reads data through OpenCode host APIs and checks GitHub Releases for newer versions.

## Development

When you start `opencode` from this repository, OpenCode automatically discovers and loads the local plugin from `.opencode/plugins/`.

The full verification suite requires Node.js 26.4.0. The dashboard render tests resolve browser conditions and need the experimental FFI runtime, so plain `npm test` skips them.

Run the full order with:

```sh
npm run build
npm run test:full
npm run check
```

`npm run verify` runs all three in that order. Use `npm test` for a quick unit-only loop when the FFI runtime is unavailable.

## License

MIT.
