import assert from "node:assert/strict"
import test from "node:test"
import { TextAttributes } from "@opentui/core"
import { testRender } from "@opentui/solid"
import { jsx } from "@opentui/solid/jsx-runtime"
import { createSignal } from "solid-js"

// Renders the real Dashboard component headless (@opentui/core/testing) and
// checks the visible sidebar frame. Requires Node >= 26.4 with
// `--experimental-ffi` (see test.yml) — without FFI or a built dist/
// the test is skipped instead of failing.

const location = { directory: "/tmp/project", workspaceID: "ws1" }
const modelRef = { providerID: "anthropic", id: "claude-sonnet-4-5" }
const goModelRef = { providerID: "opencode-go", id: "glm-5" }
const models = [{
  providerID: "anthropic",
  modelID: "claude-sonnet-4-5",
  name: "Claude Sonnet 4.5",
  limit: { context: 200_000, output: 64_000 },
  cost: [{ input: 3, output: 15, cache: { read: 0.3, write: 3.75 } }],
}]

const makeContext = (session, messages, subagents = [], skills = [], actions = {}) => {
  const sessions = new Map([["main", session], ...subagents.map(({ session }) => [session.id, session])])
  const messagesBySession = new Map([["main", messages], ...subagents.map(({ session, messages }) => [session.id, messages])])
  // Without a Go payload the fake returns `data: null`, so all existing
  // tests keep rendering without the Abo block.
  const limits = actions.limits ?? (async ({ location: target }) => ({ location: target, data: actions.goLimits ?? null }))
  return {
    theme: {},
    themeMode: "dark",
    data: {
      session: {
        get: (id) => (id === "main" && actions.sessionSignal ? actions.sessionSignal() : sessions.get(id)),
        sync: actions.sessionSync ?? (async () => {}),
        status: () => "idle",
        permission: { list: actions.permissionList ?? (() => []) },
        form: { list: actions.formList ?? (() => []) },
        message: { list: (id) => messagesBySession.get(id) ?? [] },
      },
      location: {
        agent: { list: () => [], sync: async () => {} },
        skill: { list: () => skills, sync: async () => {} },
        model: { list: (target) => (target === location ? actions.models ?? models : []), sync: async () => {} },
        provider: { list: () => [], sync: async () => {} },
      },
    },
    ui: {
      router: { navigate: actions.navigate ?? (() => {}) },
      dialog: { alert: actions.alert ?? (async () => {}) },
    },
    // The current client path is `experimental.usage`; the `usage` alias
    // still exists as in the real client.
    client: actions.client ?? {
      experimental: { usage: { limits } },
      usage: { limits },
    },
  }
}

const healthySession = {
  id: "main",
  model: modelRef,
  cost: 1.2345,
  location,
  tokens: { input: 100, output: 20, reasoning: 5, cache: { read: 1_000_000, write: 0 } },
  permissions: [],
}
const goSession = { ...healthySession, model: goModelRef }
const assistantMessage = {
  type: "assistant",
  info: {
    type: "assistant",
    model: modelRef,
    time: { completed: Date.now() - 30_000 },
    tokens: { input: 100, output: 20, reasoning: 5, cache: { read: 500_000, write: 0 } },
  },
}

const renderDashboard = async (session, messages, t, subagents = [], updateCheck = Promise.resolve(null), openReleases = () => {}, options = {}) => {
  let Dashboard
  try {
    ({ Dashboard } = await import("../dist/dashboard.js"))
  } catch {
    t.skip("dist/ missing — run `npm run build` first")
    return undefined
  }
  try {
    const setup = await testRender(() => Dashboard({
      context: makeContext(session, messages, subagents, options.skills ?? [], options),
      updateCheck,
      openReleases,
      openUsageURL: options.openUsageURL ?? (() => {}),
      location,
      sessionFamily: () => subagents.map(({ session: child }) => child.id),
      executingSessionIDs: options.executingSessionIDs ?? (() => new Set()),
      executionResults: options.executionResults ?? (() => new Map()),
      refreshSession: options.refreshSession ?? (async () => {}),
      insertSkill: () => {},
      sessionID: "main",
    }), { width: 60, height: 60 })
    await setup.renderOnce()
    await setup.flush()
    return setup
  } catch (error) {
    t.skip(`OpenTUI FFI unavailable: ${error?.message ?? error}`)
    return undefined
  }
}

const renderSidebar = async (session, messages, t, width = 42, height = 24) => {
  let Dashboard
  try {
    ({ Dashboard } = await import("../dist/dashboard.js"))
  } catch {
    t.skip("dist/ missing — run `npm run build` first")
    return undefined
  }
  try {
    // Mirrors the host sidebar: 42 cells wide, plugin content in a scrollbox
    // viewport with an absolutely positioned one-cell scrollbar and one cell of
    // reserved inner padding (paddingRight=1).
    const host = () => jsx("box", {
      width,
      height: "100%",
      paddingTop: 1,
      paddingBottom: 1,
      paddingLeft: 2,
      paddingRight: 2,
      position: "relative",
      backgroundColor: "#222222",
      children: [
        jsx("box", {
          flexShrink: 0,
          paddingRight: 2,
          paddingBottom: 1,
          children: jsx("text", { children: "Session title" }),
        }),
        jsx("scrollbox", {
          flexGrow: 1,
          minHeight: 0,
          horizontalScrollbarOptions: { visible: false },
          verticalScrollbarOptions: {
            position: "absolute",
            right: 0,
            top: 0,
            width: 1,
            height: "100%",
            trackOptions: { backgroundColor: "#222222", foregroundColor: "#999999" },
          },
          children: jsx("box", {
            flexShrink: 0,
            gap: 1,
            paddingRight: 1,
            children: jsx(Dashboard, {
              context: makeContext(session, messages),
              updateCheck: Promise.resolve(null),
              openReleases: () => {},
              location,
              sessionFamily: () => [],
              executingSessionIDs: () => new Set(),
              executionResults: () => new Map(),
              refreshSession: async () => {},
              insertSkill: () => {},
              sessionID: "main",
            }),
          }),
        }),
      ],
    })
    const setup = await testRender(host, { width, height })
    await setup.renderOnce()
    await setup.flush()
    return setup
  } catch (error) {
    t.skip(`OpenTUI FFI unavailable: ${error?.message ?? error}`)
    return undefined
  }
}

const modelNameSpans = (setup, name) => setup.captureSpans().lines
  .filter((line) => line.spans.some((span) => span.text.includes("Model:")))
  .flatMap((line) => line.spans)
  .filter((span) => span.text.includes(name))

const expandCache = async (setup) => {
  const y = setup.captureCharFrame().split("\n").findIndex((line) => line.includes("▸ Cache"))
  assert.notEqual(y, -1, "collapsed Cache heading not found")
  await setup.mockMouse.click(2, y)
  await setup.renderOnce()
  await setup.flush()
}

test("click handlers ignore drags and non-left clicks", async (t) => {
  let clickOnRelease
  try {
    ({ clickOnRelease } = await import("../dist/dashboard-components.js"))
  } catch {
    t.skip("dist/ missing — run `npm run build` first")
    return
  }
  let clicks = 0
  const handlers = clickOnRelease(() => clicks++)
  const event = (button) => ({ button, stopPropagation() {} })

  handlers.onMouseDown(event(0))
  handlers.onMouseUp(event(0))
  handlers.onMouseDown(event(0))
  handlers.onMouseDrag()
  handlers.onMouseUp(event(0))
  handlers.onMouseDown(event(2))
  handlers.onMouseUp(event(2))

  assert.equal(clicks, 1)
})

test("renders the session usage, totals, and cache sections", async (t) => {
  const setup = await renderDashboard(healthySession, [assistantMessage], t)
  if (!setup) return
  try {
    const frame = setup.captureCharFrame()
    assert.doesNotMatch(frame, /Update available/)
    assert.match(frame, /Session Overview/)
    assert.match(frame, /Session usage/)
    assert.match(frame.split("\n")[0], /Session Overview/)
    assert.match(frame.split("\n")[1], /Session usage/)
    assert.match(frame, /\$1\.2345/)
    // Without subagents there is no cost row — the value appears only in the heading.
    assert.doesNotMatch(frame, /Mainagent:/)
    assert.match(frame, /Saved \(est\.\):/)
    assert.match(frame, /Session Total\s+1M tok/)
    assert.match(frame, /Cache Hit\s+1M tok/)
    assert.match(frame, /Reasoning\s+5 tok/)
    assert.match(frame, /▸ Cache\s+99\.9\d%/)
    assert.doesNotMatch(frame, /◆ Mainagent\s+99\.99%/)
    assert.match(frame, /Last Hit \(● (?:\d+m )?\d+s\)\s+—\s+99\.98%/)
    assert.doesNotMatch(frame, /TTL:/)
    assert.match(frame, /Claude Sonnet 4\.5/)
    assert.match(frame, /Context: 250\.1%\s+500\.1k \/ 200K tok/)
  } finally {
    await setup.dispose()
  }
})

test("renders status icons for every semantic status without stale pending input", async (t) => {
  const cases = [
    {
      name: "fresh idle",
      messages: [],
      options: { permissionList: () => undefined, formList: () => undefined },
      glyph: "●",
      color: [139, 148, 158],
    },
    {
      name: "malformed idle",
      options: { permissionList: () => ({ length: 1 }), formList: () => undefined },
      glyph: "●",
      color: [139, 148, 158],
    },
    {
      name: "working",
      options: {
        permissionList: () => undefined,
        formList: () => undefined,
        executingSessionIDs: () => new Set(["main"]),
      },
      glyph: /^[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]$/u,
      color: [88, 166, 255],
    },
    {
      name: "complete",
      options: {
        permissionList: () => undefined,
        formList: () => undefined,
        executionResults: () => new Map([["main", "success"]]),
      },
      glyph: "✓",
      color: [63, 185, 80],
    },
    {
      name: "error",
      options: {
        permissionList: () => undefined,
        formList: () => undefined,
        executionResults: () => new Map([["main", "error"]]),
      },
      glyph: "×",
      color: [248, 81, 73],
    },
    {
      name: "aborted",
      options: {
        permissionList: () => undefined,
        formList: () => undefined,
        executionResults: () => new Map([["main", "aborted"]]),
      },
      glyph: "●",
      color: [210, 153, 34],
    },
    {
      name: "pending permission",
      options: { permissionList: () => [{ id: "per_1" }], formList: () => undefined },
      glyph: "?",
      color: [210, 153, 34],
    },
    {
      name: "pending form",
      options: { permissionList: () => undefined, formList: () => [{ id: "form_1" }] },
      glyph: "?",
      color: [210, 153, 34],
    },
  ]

  for (const entry of cases) {
    const setup = await renderDashboard(
      healthySession,
      entry.messages ?? [assistantMessage],
      t,
      [],
      Promise.resolve(null),
      () => {},
      entry.options,
    )
    if (!setup) return
    try {
      const lines = setup.captureCharFrame().split("\n")
      const rowY = lines.findIndex((line) => line.includes("main") && line.includes("$1.2345"))
      assert.notEqual(rowY, -1, `${entry.name}: main row exists`)
      const rowLine = lines[rowY]
      if (entry.glyph instanceof RegExp) {
        assert.match(rowLine[0], entry.glyph, entry.name)
      } else {
        assert.equal(rowLine[0], entry.glyph, entry.name)
      }
      assert.equal(rowLine.slice(1, 6), " main", `${entry.name}: main label follows icon`)
      const iconSpan = setup.captureSpans().lines[rowY].spans
        .find((span) => entry.glyph instanceof RegExp
          ? entry.glyph.test(span.text.trim())
          : span.text.trim() === entry.glyph)
      assert.ok(iconSpan, `${entry.name}: status icon span exists`)
      assert.deepEqual(iconSpan.fg.toInts().slice(0, 3), entry.color, `${entry.name}: icon color`)
    } finally {
      await setup.dispose()
    }
  }
})

test("renders the OpenCode Abo block above the session usage when Go is available", async (t) => {
  const now = Date.now()
  const setup = await renderDashboard(goSession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
    goLimits: {
      go: {
        // Half of the five-hour window and half of a week are gone, so both
        // markers sit mid-meter; the monthly reset is two weeks out.
        rolling: { percent: 12.4, limited: false, resetsAt: now + 2.5 * 3_600_000 },
        weekly: { percent: 74.9, limited: false, resetsAt: now + 3.5 * 86_400_000 },
        monthly: { percent: 95, limited: false, resetsAt: now + 15 * 86_400_000 },
      },
    },
  })
  if (!setup) return
  try {
    // The limit fetch runs asynchronously in the effect; one more tick renders it.
    await Promise.resolve()
    await setup.renderOnce()
    await setup.flush()
    const frame = setup.captureCharFrame()
    assert.match(frame, /OpenCode Abo/)
    assert.ok(frame.indexOf("OpenCode Abo") < frame.indexOf("Session usage"))
    assert.ok(frame.indexOf("OpenCode Abo") < frame.indexOf("Session Overview"))
    const meterLabels = frame.split("\n")
      .filter((line) => /^(?:5h|We|Mo) /u.test(line))
      .map((line) => line.slice(0, 2))
    assert.deepEqual(meterLabels, ["5h", "We", "Mo"])
    assert.match(frame, /12\.4%/)
    assert.match(frame, /74\.9%/)
    // Whole percentages without a decimal.
    assert.match(frame, /95%/)
    assert.doesNotMatch(frame, /95\.0%/)
    // Shared percentage column: all three meters end in the same column.
    const meterEnds = frame.split("\n")
      .filter((line) => /^(?:5h|We|Mo) /u.test(line))
      .map((line) => line.lastIndexOf("━") + 1)
    assert.equal(meterEnds.length, 3)
    assert.equal(new Set(meterEnds).size, 1)
    // The column is only as wide as the widest value ("12.4%", 5 cells) and
    // no longer fixed at 6 cells: the meter gets the freed cell.
    // The right gutter keeps one cell free before the host scrollbar.
    assert.equal(meterEnds[0], frame.split("\n")[0].length - "12.4%".length - 2)
    assert.match(frame, /■ <75%/)
    assert.match(frame, /■ <90%/)
    assert.match(frame, /■ ≥90%/)
    // The legend squares start at the meter column (2-cell label + 1-cell gap).
    assert.match(frame, /^ {3}■ <75%/m)
    // One progress marker per meter row, placed at the elapsed fraction: half
    // of a 5h window with 2.5h left and half of a week with 3.5 days left.
    const lines = frame.split("\n")
    const meterLines = lines.filter((line) => /^(?:5h|We|Mo) /u.test(line))
    assert.equal(meterLines.length, 3)
    for (const line of meterLines) assert.equal((line.match(/•/gu) ?? []).length, 1)
    const meterWidth = meterLines[0].lastIndexOf("━") + 1 - 3
    const markerColumn = (elapsed) => 3 + Math.round(((meterWidth - 1) * elapsed) / 100)
    assert.equal(meterLines[0].indexOf("•"), markerColumn(50))
    assert.equal(meterLines[1].indexOf("•"), markerColumn(50))
    // The block keeps its heading, three meter rows, and the legend — no extra line.
    const headingRow = lines.findIndex((line) => line.includes("OpenCode Abo"))
    const legendRow = lines.findIndex((line) => line.includes("■ <75%"))
    assert.equal(legendRow - headingRow, 4)
  } finally {
    await setup.dispose()
  }
})

test("recolors the Go meter when the theme changes", async (t) => {
  let LimitMeter
  try {
    ({ LimitMeter } = await import("../dist/dashboard-components.js"))
  } catch {
    t.skip("dist/ missing — run `npm run build` first")
    return
  }
  const [light, setLight] = createSignal(false)
  const colors = () => {
    const text = light()
      ? { base: "#000000", muted: "#111111", faint: "#222222" }
      : { base: "#ffffff", muted: "#888888", faint: "#777777" }
    return { text, contextFill: { green: "#00ff00", yellow: "#ffff00", red: "#ff0000" } }
  }
  let setup
  try {
    setup = await testRender(() => LimitMeter({
      percent: 10,
      elapsed: 50,
      limited: false,
      colors,
    }), { width: 20, height: 1 })
    await setup.renderOnce()
    await setup.flush()
  } catch (error) {
    t.skip(`OpenTUI FFI unavailable: ${error?.message ?? error}`)
    return
  }
  try {
    const marker = () => setup.captureSpans().lines[0].spans.find((span) => span.text.includes("•"))
    const before = marker()?.fg.toInts()
    assert.ok(before, "the meter shows its progress marker")
    setLight(true)
    await setup.renderOnce()
    await setup.flush()
    // The runs keep their widths, so only a reactive color binding repaints them.
    const after = marker()?.fg.toInts()
    assert.ok(after, "the meter still shows its progress marker")
    assert.notDeepEqual(after, before)
  } finally {
    await setup.dispose()
  }
})

test("hides the OpenCode Abo block without a Go subscription", async (t) => {
  for (const session of [healthySession, goSession]) {
    const setup = await renderDashboard(session, [assistantMessage], t)
    if (!setup) return
    try {
      const frame = setup.captureCharFrame()
      assert.match(frame, /Session usage/)
      assert.doesNotMatch(frame, /OpenCode Abo/)
      assert.doesNotMatch(frame, /■ <75%/)
      assert.doesNotMatch(frame, /^5h /m)
      assert.doesNotMatch(frame, /Workspace:/)
    } finally {
      await setup.dispose()
    }
  }
})

test("falls back to the legacy Go limits client when the newer alias lacks limits", async (t) => {
  const go = {
    rolling: { percent: 12.4, limited: false, resetsAt: 1 },
    weekly: { percent: 74.9, limited: false, resetsAt: 2 },
    monthly: { percent: 95, limited: false, resetsAt: 3 },
  }
  const limits = async ({ location: target }) => ({ location: target, data: { go } })
  const setup = await renderDashboard(goSession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
    client: { experimental: { usage: {} }, usage: { limits } },
  })
  if (!setup) return
  try {
    await Promise.resolve()
    await setup.renderOnce()
    await setup.flush()
    const frame = setup.captureCharFrame()
    assert.match(frame, /OpenCode Abo/)
    assert.match(frame, /12\.4%/)
    assert.match(frame, /74\.9%/)
    assert.match(frame, /95%/)
  } finally {
    await setup.dispose()
  }
})

test("hides the OpenCode Abo block when neither client path exposes limits", async (t) => {
  const setup = await renderDashboard(healthySession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
    client: { experimental: { usage: {} }, usage: {} },
  })
  if (!setup) return
  try {
    const frame = setup.captureCharFrame()
    assert.match(frame, /Session usage/)
    assert.doesNotMatch(frame, /OpenCode Abo/)
    assert.doesNotMatch(frame, /^5h /m)
    assert.doesNotMatch(frame, /■ <75%/)
  } finally {
    await setup.dispose()
  }
})

test("clears and hides the OpenCode Abo block when the session moves to another location", async (t) => {
  const [session, setSession] = createSignal(goSession)
  const setup = await renderDashboard(goSession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
    sessionSignal: session,
    // The new location never responds: the old values still must not remain visible.
    limits: async ({ location: target }) => target.directory === location.directory
      ? {
        location: target,
        data: { go: {
          rolling: { percent: 11, limited: false, resetsAt: 1 },
          weekly: { percent: 4, limited: false, resetsAt: 2 },
          monthly: { percent: 2, limited: false, resetsAt: 3 },
        } },
      }
      : new Promise(() => {}),
  })
  if (!setup) return
  try {
    await Promise.resolve()
    await setup.renderOnce()
    await setup.flush()
    assert.match(setup.captureCharFrame(), /11%/)

    setSession({ ...goSession, location: { directory: "/tmp/other", workspaceID: "ws2" } })
    await Promise.resolve()
    await setup.renderOnce()
    await setup.flush()
    const frame = setup.captureCharFrame()
    assert.match(frame, /Session usage/)
    assert.doesNotMatch(frame, /OpenCode Abo/)
    assert.doesNotMatch(frame, /11%/)
    assert.doesNotMatch(frame, /■ <75%/)
    assert.doesNotMatch(frame, /^5h /m)
  } finally {
    await setup.dispose()
  }
})

test("collapses and reopens the OpenCode Abo block from its heading", async (t) => {
  const setup = await renderDashboard(goSession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
    goLimits: {
      go: {
        rolling: { percent: 11, limited: false, resetsAt: 1 },
        weekly: { percent: 4, limited: false, resetsAt: 2 },
        monthly: { percent: 2, limited: false, resetsAt: 3 },
      },
      workspace: { id: "ws_1", name: "Team Workspace", usageURL: "https://opencode.ai/workspaces/ws_1/usage" },
    },
  })
  if (!setup) return
  try {
    await Promise.resolve()
    await setup.renderOnce()
    await setup.flush()
    const expanded = setup.captureCharFrame()
    assert.match(expanded, /OpenCode Abo/)
    assert.match(expanded, /Workspace:/)
    assert.match(expanded, /^5h /m)
    assert.match(expanded, /■ <75%/)

    const headingY = expanded.split("\n").findIndex((line) => line.includes("OpenCode Abo"))
    assert.notEqual(headingY, -1)
    await setup.mockMouse.click(3, headingY)
    await setup.renderOnce()
    await setup.flush()
    const collapsed = setup.captureCharFrame()
    assert.match(collapsed, /OpenCode Abo/)
    assert.doesNotMatch(collapsed, /Workspace:/)
    assert.doesNotMatch(collapsed, /^5h /m)
    assert.doesNotMatch(collapsed, /■ <75%/)

    await setup.mockMouse.click(3, headingY)
    await setup.renderOnce()
    await setup.flush()
    const reopened = setup.captureCharFrame()
    assert.match(reopened, /Workspace:/)
    assert.match(reopened, /^5h /m)
    assert.match(reopened, /■ <75%/)
  } finally {
    await setup.dispose()
  }
})

test("shows the workspace link first and opens it without toggling the Abo block", async (t) => {
  const opened = []
  const usageURL = "https://opencode.ai/workspaces/ws_team/usage"
  const setup = await renderDashboard(goSession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
    goLimits: {
      go: {
        rolling: { percent: 11, limited: false, resetsAt: 1 },
        weekly: { percent: 4, limited: false, resetsAt: 2 },
        monthly: { percent: 2, limited: false, resetsAt: 3 },
      },
      workspace: { id: "ws_team", name: "Team Workspace", usageURL },
    },
    openUsageURL: (url) => opened.push(url),
  })
  if (!setup) return
  try {
    await Promise.resolve()
    await setup.renderOnce()
    await setup.flush()
    const frame = setup.captureCharFrame()
    const lines = frame.split("\n")
    const headingY = lines.findIndex((line) => line.includes("OpenCode Abo"))
    const workspaceY = lines.findIndex((line) => line.includes("Workspace:"))
    assert.equal(workspaceY, headingY + 1)
    assert.match(lines[workspaceY], /^Workspace: +Team Workspace\s*$/)
    assert.ok(lines[workspaceY].trimEnd().endsWith("Team Workspace"))
    const nameSpan = setup.captureSpans().lines[workspaceY].spans
      .find((span) => span.text.includes("Team Workspace"))
    assert.ok(nameSpan)
    assert.ok(nameSpan.attributes & TextAttributes.UNDERLINE)

    const nameX = lines[workspaceY].indexOf("Team Workspace")
    await setup.mockMouse.click(nameX + 1, workspaceY)
    await setup.renderOnce()
    await setup.flush()
    assert.deepEqual(opened, [usageURL])
    const after = setup.captureCharFrame()
    assert.match(after, /▾ OpenCode Abo/)
    assert.match(after, /Workspace:/)
    assert.match(after, /^5h /m)
    assert.match(after, /■ <75%/)
  } finally {
    await setup.dispose()
  }
})

test("falls back to the workspace id and leaves unusable URLs unlinked", async (t) => {
  const go = {
    rolling: { percent: 11, limited: false, resetsAt: 1 },
    weekly: { percent: 4, limited: false, resetsAt: 2 },
    monthly: { percent: 2, limited: false, resetsAt: 3 },
  }
  const opened = []
  const usageURL = "https://opencode.ai/workspaces/ws_id/usage"
  let setup = await renderDashboard(goSession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
    goLimits: { go, workspace: { id: "ws_id", usageURL } },
    openUsageURL: (url) => opened.push(url),
  })
  if (!setup) return
  try {
    await Promise.resolve()
    await setup.renderOnce()
    await setup.flush()
    const lines = setup.captureCharFrame().split("\n")
    const workspaceY = lines.findIndex((line) => line.includes("Workspace:"))
    assert.notEqual(workspaceY, -1)
    assert.match(lines[workspaceY], /^Workspace: +ws_id\s*$/)
    const nameSpan = setup.captureSpans().lines[workspaceY].spans.find((span) => span.text.includes("ws_id"))
    assert.ok(nameSpan)
    assert.ok(nameSpan.attributes & TextAttributes.UNDERLINE)
    await setup.mockMouse.click(lines[workspaceY].indexOf("ws_id"), workspaceY)
    assert.deepEqual(opened, [usageURL])
  } finally {
    await setup.dispose()
  }

  setup = await renderDashboard(goSession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
    goLimits: { go, workspace: { id: "ws_nolink", name: "No Link", usageURL: "ftp://opencode.ai/usage" } },
    openUsageURL: (url) => opened.push(url),
  })
  if (!setup) return
  try {
    await Promise.resolve()
    await setup.renderOnce()
    await setup.flush()
    const lines = setup.captureCharFrame().split("\n")
    const workspaceY = lines.findIndex((line) => line.includes("Workspace:"))
    assert.notEqual(workspaceY, -1)
    assert.match(lines[workspaceY], /^Workspace: +No Link\s*$/)
    const nameSpan = setup.captureSpans().lines[workspaceY].spans.find((span) => span.text.includes("No Link"))
    assert.ok(nameSpan)
    assert.equal(nameSpan.attributes & TextAttributes.UNDERLINE, 0)
    await setup.mockMouse.click(lines[workspaceY].indexOf("No Link"), workspaceY)
    assert.deepEqual(opened, [usageURL])
  } finally {
    await setup.dispose()
  }
})

test("expands and collapses the Abo block from the selected model and resets on model changes", async (t) => {
  const [session, setSession] = createSignal(healthySession)
  const setup = await renderDashboard(healthySession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
    sessionSignal: session,
    goLimits: {
      go: {
        rolling: { percent: 11, limited: false, resetsAt: 1 },
        weekly: { percent: 4, limited: false, resetsAt: 2 },
        monthly: { percent: 2, limited: false, resetsAt: 3 },
      },
    },
  })
  if (!setup) return
  try {
    await Promise.resolve()
    await setup.renderOnce()
    await setup.flush()
    let frame = setup.captureCharFrame()
    assert.match(frame, /▸ OpenCode Abo/)
    assert.doesNotMatch(frame, /^5h /m)

    // A manual toggle opens the block for a non-Go model.
    let headingY = frame.split("\n").findIndex((line) => line.includes("OpenCode Abo"))
    await setup.mockMouse.click(3, headingY)
    await setup.renderOnce()
    await setup.flush()
    frame = setup.captureCharFrame()
    assert.match(frame, /▾ OpenCode Abo/)
    assert.match(frame, /^5h /m)

    // Switching to another non-Go model restores the automatic collapsed state.
    setSession({ ...healthySession, model: { providerID: "openai", id: "gpt-5" } })
    await setup.renderOnce()
    await setup.flush()
    frame = setup.captureCharFrame()
    assert.match(frame, /▸ OpenCode Abo/)
    assert.doesNotMatch(frame, /^5h /m)

    // Selecting a Go model expands the block automatically.
    setSession({ ...healthySession, model: goModelRef })
    await setup.renderOnce()
    await setup.flush()
    frame = setup.captureCharFrame()
    assert.match(frame, /▾ OpenCode Abo/)
    assert.match(frame, /^5h /m)

    // A manual collapse lasts until another Go model is selected.
    headingY = frame.split("\n").findIndex((line) => line.includes("OpenCode Abo"))
    await setup.mockMouse.click(3, headingY)
    await setup.renderOnce()
    await setup.flush()
    frame = setup.captureCharFrame()
    assert.match(frame, /▸ OpenCode Abo/)
    assert.doesNotMatch(frame, /^5h /m)

    setSession({ ...healthySession, model: { providerID: "opencode-go", id: "kimi-k2" } })
    await setup.renderOnce()
    await setup.flush()
    frame = setup.captureCharFrame()
    assert.match(frame, /▾ OpenCode Abo/)
    assert.match(frame, /^5h /m)
  } finally {
    await setup.dispose()
  }
})

test("expands the Abo block for a model whose canonical provider is opencode-go", async (t) => {
  const aliasSession = { ...healthySession, model: { providerID: "host-alias", id: "glm-5" } }
  const setup = await renderDashboard(aliasSession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
    models: [{
      providerID: "host-alias",
      modelID: "glm-5",
      name: "Go Alias",
      canonical: "opencode-go",
      limit: { context: 200_000 },
    }],
    goLimits: {
      go: {
        rolling: { percent: 11, limited: false, resetsAt: 1 },
        weekly: { percent: 4, limited: false, resetsAt: 2 },
        monthly: { percent: 2, limited: false, resetsAt: 3 },
      },
    },
  })
  if (!setup) return
  try {
    await Promise.resolve()
    await setup.renderOnce()
    await setup.flush()
    const frame = setup.captureCharFrame()
    assert.match(frame, /▾ OpenCode Abo/)
    assert.match(frame, /^5h /m)
  } finally {
    await setup.dispose()
  }
})

test("syncs the root once before refreshing root details and discovered subagents", async (t) => {
  const child = {
    session: { ...healthySession, id: "child", title: "child" },
    messages: [],
  }
  const sessionSyncs = []
  const refreshes = []
  let complete
  const refreshedFamily = new Promise((resolve) => { complete = resolve })
  const setup = await renderDashboard(healthySession, [assistantMessage], t, [child], Promise.resolve(null), () => {}, {
    sessionSync: async (id) => sessionSyncs.push(id),
    refreshSession: async (id, options) => {
      refreshes.push([id, options])
      if (refreshes.length === 2) complete()
    },
  })
  if (!setup) return
  try {
    await refreshedFamily
    assert.deepEqual(sessionSyncs, ["main"])
    assert.deepEqual(refreshes, [["main", { session: false }], ["child", undefined]])
  } finally {
    await setup.dispose()
  }
})

test("renders without waiting for the update check and shows the notice when it resolves", async (t) => {
  let resolveUpdateCheck
  let releasePageOpened = false
  const updateCheck = new Promise((resolve) => { resolveUpdateCheck = resolve })
  const setup = await renderDashboard(healthySession, [assistantMessage], t, [], updateCheck, () => { releasePageOpened = true })
  if (!setup) return
  try {
    const pendingFrame = setup.captureCharFrame()
    assert.match(pendingFrame, /Session usage/)
    assert.doesNotMatch(pendingFrame, /Update available/)

    resolveUpdateCheck({ current: "1.0.0", latest: "1.0.1" })
    await Promise.resolve()
    await setup.renderOnce()
    await setup.flush()
    const frame = setup.captureCharFrame()
    assert.match(frame, /↑ Update available +1\.0\.0 → 1\.0\.1/)
    assert.match(frame, /Session Overview/)
    assert.equal(frame.split("\n")[1].trim(), "")
    assert.match(frame.split("\n")[2], /Session Overview/)
    assert.ok(frame.indexOf("↑ Update available") < frame.indexOf("Session usage"))
    const noticeLine = frame.split("\n")[0]
    assert.ok(noticeLine.trimEnd().endsWith("1.0.1"))
    assert.equal(noticeLine.length - noticeLine.trimEnd().length, 1)
    const spans = setup.captureSpans().lines[0].spans
    assert.deepEqual(spans.find((span) => span.text.includes("↑")).fg.toInts().slice(0, 3), [88, 166, 255])
    const updateLabel = spans.find((span) => span.text.includes("Update available"))
    assert.equal(updateLabel.text, "Update available")
    assert.deepEqual(updateLabel.fg.toInts().slice(0, 3), [255, 255, 255])
    assert.ok(updateLabel.attributes & TextAttributes.UNDERLINE)
    assert.deepEqual(spans.find((span) => span.text.includes("1.0.0")).fg.toInts().slice(0, 3), [255, 255, 255])
    assert.deepEqual(spans.find((span) => span.text.includes("→")).fg.toInts().slice(0, 3), [139, 148, 158])
    assert.deepEqual(spans.find((span) => span.text.includes("1.0.1")).fg.toInts().slice(0, 3), [255, 255, 255])
    await setup.mockMouse.drag(2, 0, 10, 0)
    assert.equal(releasePageOpened, false)
    await setup.mockMouse.click(2, 0)
    assert.equal(releasePageOpened, true)
  } finally {
    await setup.dispose()
  }
})

test("keeps dashboard content clear of the sidebar scrollbar", async (t) => {
  for (const width of [42, 30]) {
    const setup = await renderSidebar(healthySession, [assistantMessage], t, width)
    if (!setup) return
    try {
      const lines = setup.captureCharFrame().split("\n")
      // The host's outer right inset is two cells; its scrollbar overlay is one cell.
      const outerRightInset = 2
      const scrollbarColumn = width - outerRightInset - 1
      const gutterColumn = scrollbarColumn - 1
      const scrollbar = /[█▀▄]/
      const barLines = lines.filter((line) => scrollbar.test(line[scrollbarColumn] ?? ""))
      assert.ok(barLines.length > 0, `host scrollbar is visible at ${width} cells`)
      for (const [index, line] of lines.entries()) {
        assert.equal(line[gutterColumn] ?? " ", " ", `gutter column in line ${index} at ${width} cells`)
      }
      assert.ok(
        barLines.some((line) => /\$1\.2345|99\.98%/.test(line.slice(0, gutterColumn))),
        `content reaches the gutter at ${width} cells`,
      )
      const usageBar = lines.find((line) => line.includes("━"))
      assert.ok(usageBar, `usage bar exists at ${width} cells`)
      assert.equal(usageBar.lastIndexOf("━"), gutterColumn - 1)
      const costLine = lines.find((line) => line.includes("$1.2345"))
      assert.ok(costLine, `cost row exists at ${width} cells`)
      assert.equal(costLine.lastIndexOf("5"), gutterColumn - 1)
    } finally {
      await setup.dispose()
    }
  }
})

test("keeps the gutter when the sidebar does not scroll", async (t) => {
  const width = 42
  const setup = await renderSidebar(healthySession, [assistantMessage], t, width, 60)
  if (!setup) return
  try {
    const lines = setup.captureCharFrame().split("\n")
    const scrollbarColumn = width - 3
    const gutterColumn = scrollbarColumn - 1
    assert.ok(
      lines.every((line) => !/[█▀▄]/.test(line[scrollbarColumn] ?? "")),
      "host scrollbar is hidden",
    )
    for (const [index, line] of lines.entries()) {
      assert.equal(line[gutterColumn] ?? " ", " ", `gutter column in line ${index} without scrolling`)
    }
    const costLine = lines.find((line) => line.includes("$1.2345"))
    assert.ok(costLine, "cost row exists")
    assert.equal(costLine[gutterColumn - 1], "5")
  } finally {
    await setup.dispose()
  }
})

test("fails the family cache rate closed when the cache-write counter is unavailable", async (t) => {
  const brokenSession = {
    ...healthySession,
    tokens: { ...healthySession.tokens, cache: { read: 1_000_000 } },
  }
  const child = {
    session: {
      id: "child",
      title: "child",
      model: modelRef,
      cost: 0,
      location,
      tokens: { input: 500, output: 0, reasoning: 0, cache: { read: 500, write: 0 } },
      permissions: [],
    },
    messages: [assistantMessage],
  }
  const setup = await renderDashboard(brokenSession, [assistantMessage], t, [child])
  if (!setup) return
  try {
    const frame = setup.captureCharFrame()
    // The aggregate lacks cacheWrite, so the family heading must not invent a zero.
    assert.match(frame, /▸ Cache\s+—/)
    assert.doesNotMatch(frame, /▸ Cache\s+\d/)
    // Per-agent rates keep their own complete-call convention.
    assert.match(frame, /◆ Mainagent\s+99\.99%/)
    assert.match(frame, /↳ child\s+50\.00%/)
  } finally {
    await setup.dispose()
  }
})

test("renders cache rates and combined Last Hit details for the main agent and subagent", async (t) => {
  const child = {
    session: {
      id: "child",
      title: "explore-this-very-long-subagent-name-that-must-be-truncated",
      model: modelRef,
      cost: 0,
      location,
      tokens: { input: 500, output: 0, reasoning: 0, cache: { read: 500, write: 0 } },
      permissions: [],
    },
    messages: [
      { info: {
        type: "assistant",
        model: modelRef,
        time: { completed: Date.now() - 120_000 },
        tokens: { input: 100, cache: { read: 0, write: 0 } },
      } },
      { info: {
        type: "assistant",
        model: modelRef,
        time: { completed: Date.now() - 60_000 },
        tokens: { input: 25, cache: { read: 75, write: 0 } },
      } },
    ],
  }
  const setup = await renderDashboard(healthySession, [assistantMessage], t, [child])
  if (!setup) return
  try {
    const frame = setup.captureCharFrame()
    assert.match(frame, /▸ Cache\s+99\.94%/)
    assert.match(frame, /◆ Mainagent\s+99\.99%/)
    assert.match(frame, /◆ Mainagent:/)
    assert.match(frame, /↳ Subagents:/)
    assert.match(frame, /◆ Mainagent/)
    assert.match(frame, /↳ explore[^…\n]*… +50\.00%/)
    assert.match(frame, /Last Hit \(● (?:\d+m )?\d+s\)\s+—\s+99\.98%/)
    assert.match(frame, /Last Hit \(● (?:\d+m )?\d+s\)\s+↑75\.0%\s+75\.00%/)
    assert.doesNotMatch(frame, /TTL:/)
    const modelSpans = modelNameSpans(setup, "Claude Sonnet 4.5")
    assert.equal(modelSpans.length, 2)
    assert.ok(modelSpans.every((span) => span.attributes & TextAttributes.UNDERLINE))
  } finally {
    await setup.dispose()
  }
})

test("renders an unavailable Last Hit age and advances valid ages live", async (t) => {
  const liveMessage = {
    ...assistantMessage,
    info: {
      ...assistantMessage.info,
      time: { completed: Date.now() },
    },
  }
  const untimed = {
    session: {
      id: "untimed",
      title: "untimed",
      model: modelRef,
      cost: 0,
      location,
      tokens: { input: 500, output: 0, reasoning: 0, cache: { read: 500, write: 0 } },
      permissions: [],
    },
    messages: [{ info: {
      type: "assistant",
      model: modelRef,
      tokens: { input: 25, cache: { read: 75, write: 0 } },
    } }],
  }
  const setup = await renderDashboard(healthySession, [liveMessage], t, [untimed])
  if (!setup) return
  try {
    const ageIn = (frame) => frame.match(/Last Hit \(● ([^)]+)\)\s+—\s+99\.98%/)?.[1]
    const initialFrame = setup.captureCharFrame()
    const initialAge = ageIn(initialFrame)
    assert.ok(initialAge)
    assert.match(initialFrame, /▸ Cache/)
    assert.doesNotMatch(initialFrame, /↳ untimed/)
    assert.doesNotMatch(initialFrame, /TTL:/)

    // The main agent stays visible while collapsed, so its timer must keep
    // running for subagents to age out once they cross five minutes.
    await new Promise((resolve) => setTimeout(resolve, 1_100))
    await setup.renderOnce()
    await setup.flush()
    assert.notEqual(ageIn(setup.captureCharFrame()), initialAge)

    await expandCache(setup)
    const expandedFrame = setup.captureCharFrame()
    assert.match(expandedFrame, /↳ untimed/)
    assert.match(expandedFrame, /Last Hit \(● —\)\s+—\s+75\.00%/)
  } finally {
    await setup.dispose()
  }
})

test("hides stale and untimed subagents until Cache is expanded", async (t) => {
  const staleChild = {
    session: {
      id: "stale-child",
      title: "stale-child",
      model: modelRef,
      cost: 0,
      location,
      tokens: { input: 500, output: 0, reasoning: 0, cache: { read: 500, write: 0 } },
      permissions: [],
    },
    messages: [{ info: {
      type: "assistant",
      model: modelRef,
      time: { completed: Date.now() - 300_000 },
      tokens: { input: 25, cache: { read: 75, write: 0 } },
    } }],
  }
  const untimedChild = {
    session: {
      id: "untimed-child",
      title: "untimed-child",
      model: modelRef,
      cost: 0,
      location,
      tokens: { input: 500, output: 0, reasoning: 0, cache: { read: 500, write: 0 } },
      permissions: [],
    },
    messages: [],
  }
  const setup = await renderDashboard(healthySession, [assistantMessage], t, [staleChild, untimedChild])
  if (!setup) return
  try {
    const collapsedFrame = setup.captureCharFrame()
    assert.match(collapsedFrame, /▸ Cache/)
    assert.match(collapsedFrame, /◆ Mainagent\s+99\.99%/)
    assert.doesNotMatch(collapsedFrame, /↳ stale-child/)
    assert.doesNotMatch(collapsedFrame, /↳ untimed-child/)

    await expandCache(setup)
    const expandedFrame = setup.captureCharFrame()
    assert.match(expandedFrame, /↳ stale-child/)
    assert.match(expandedFrame, /↳ untimed-child/)
  } finally {
    await setup.dispose()
  }
})

test("truncates agent, cache, and skill labels to the available width", async (t) => {
  // ASCII keeps terminal-cell widths deterministic; grapheme safety is covered
  // in src/agents.test.mjs, so this render test only checks all three call sites.
  const label = "agent-cache-and-skill-label-".repeat(4)
  const child = {
    session: {
      id: "child",
      title: label,
      model: modelRef,
      cost: 0,
      location,
      tokens: { input: 500, output: 0, reasoning: 0, cache: { read: 500, write: 0 } },
      permissions: [],
    },
    messages: [assistantMessage],
  }
  const loadedSkill = { type: "skill", skill: "long-skill" }
  const setup = await renderDashboard(
    healthySession,
    [assistantMessage, loadedSkill],
    t,
    [child],
    Promise.resolve(null),
    () => {},
    { skills: [{ id: "long-skill", name: label, description: "Long label", content: label }] },
  )
  if (!setup) return
  try {
    const frame = setup.captureCharFrame()
    assert.equal((frame.match(/agent-cache-and-skill-label-[^\n…]*…/g) ?? []).length, 3, frame)
  } finally {
    await setup.dispose()
  }
})

test("keeps the running subagent above finished rows ordered by finish recency", async (t) => {
  const children = [
    { session: { ...healthySession, id: "finished-old", title: "finished-old", cost: 0 }, messages: [] },
    { session: { ...healthySession, id: "running-child", title: "running-child", cost: 0 }, messages: [] },
    { session: { ...healthySession, id: "finished-new", title: "finished-new", cost: 0 }, messages: [] },
  ]
  const [results, setResults] = createSignal(new Map([
    ["finished-old", "success"],
    ["finished-new", "success"],
  ]))
  const setup = await renderDashboard(healthySession, [assistantMessage], t, children, Promise.resolve(null), () => {}, {
    executingSessionIDs: () => new Set(["running-child"]),
    executionResults: results,
  })
  if (!setup) return
  try {
    const titles = ["running-child", "finished-new", "finished-old"]
    const frame = () => setup.captureCharFrame().split("\n")
    // The title+cost pair keeps headings such as "↳ Subagents: $0.0000" out;
    // only AgentEntry rows carry both.
    const rowOrder = () => frame()
      .map((line) => titles.find((title) => line.includes(title) && line.includes("$0.0000")))
      .filter(Boolean)
    const lineOf = (needle) => frame().findIndex(
      (line) => line.includes(needle) && line.includes("$0.0000"),
    )

    assert.deepEqual(rowOrder(), ["running-child", "finished-new", "finished-old"])
    const mainY = frame().findIndex((line) => line.includes("main") && line.includes("$1.2345"))
    assert.ok(mainY >= 0 && mainY < lineOf("running-child"), "the main session stays first")

    // Changing a finished result value must not reorder the rows.
    setResults(new Map([
      ["finished-old", "error"],
      ["finished-new", "aborted"],
    ]))
    await setup.renderOnce()
    await setup.flush()
    assert.deepEqual(rowOrder(), ["running-child", "finished-new", "finished-old"])
    // Proves the change reached the rows instead of only re-asserting a stale frame.
    assert.match(frame()[lineOf("finished-old")], /×/)
    assert.match(frame()[lineOf("finished-new")], /●/)
  } finally {
    await setup.dispose()
  }
})

test("subagent navigation requires a completed left click", async (t) => {
  const navigations = []
  const modelDialogs = []
  const child = {
    session: { ...healthySession, id: "child", title: "child-nav-target", cost: 0 },
    messages: [],
  }
  const setup = await renderDashboard(healthySession, [assistantMessage], t, [child], Promise.resolve(null), () => {}, {
    navigate: (route) => navigations.push(route),
    alert: (dialog) => modelDialogs.push(dialog),
  })
  if (!setup) return
  try {
    const lines = setup.captureCharFrame().split("\n")
    const agentY = lines.findIndex((line) => line.includes("child-nav-target") && line.includes("$0.0000"))
    assert.notEqual(agentY, -1)

    await setup.mockMouse.click(3, agentY)
    assert.deepEqual(navigations, [{ type: "session", sessionID: "child" }])

    navigations.length = 0
    await setup.mockMouse.drag(3, agentY, 7, agentY)
    await setup.mockMouse.pressDown(3, agentY)
    await setup.mockMouse.moveTo(59, 59)
    await setup.mockMouse.release(59, 59)
    await setup.mockMouse.click(3, agentY, 2)
    assert.deepEqual(navigations, [])

    const modelY = lines.findIndex((line, index) => index > agentY && line.includes("Model:"))
    assert.notEqual(modelY, -1)
    const modelX = lines[modelY].indexOf("Claude Sonnet 4.5")
    await setup.mockMouse.drag(modelX, modelY, modelX + 4, modelY)
    assert.equal(modelDialogs.length, 0)
    await setup.mockMouse.click(modelX, modelY)
    assert.deepEqual(navigations, [])
    assert.equal(modelDialogs.length, 1)
  } finally {
    await setup.dispose()
  }
})

test("does not underline an unavailable model label", async (t) => {
  const session = { ...healthySession, model: undefined }
  const setup = await renderDashboard(session, [], t)
  if (!setup) return
  try {
    const modelSpans = modelNameSpans(setup, "unavailable")
    assert.equal(modelSpans.length, 1)
    assert.equal(modelSpans[0].attributes & TextAttributes.UNDERLINE, 0)
  } finally {
    await setup.dispose()
  }
})

test("opens model details from a malformed cost catalog without breaking the sidebar", async (t) => {
  const malformedModels = [{ ...models[0], cost: [null, undefined, { input: 3 }] }]
  const modelDialogs = []
  const setup = await renderDashboard(healthySession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
    models: malformedModels,
    alert: (dialog) => {
      modelDialogs.push(dialog)
      return Promise.resolve()
    },
  })
  if (!setup) return
  try {
    const lines = setup.captureCharFrame().split("\n")
    const modelY = lines.findIndex((line) => line.includes("Model:") && line.includes("Claude Sonnet 4.5"))
    assert.notEqual(modelY, -1)
    const modelX = lines[modelY].indexOf("Claude Sonnet 4.5")
    await setup.mockMouse.click(modelX, modelY)

    assert.equal(modelDialogs.length, 1)
    assert.match(modelDialogs[0].message, /Input: +\$3\.00\/M/)
    assert.match(modelDialogs[0].message, /Cached input: +unavailable/)
    assert.match(setup.captureCharFrame(), /Session usage/)
  } finally {
    await setup.dispose()
  }
})

test("keeps the sidebar usable when the model-details dialog rejects", async (t) => {
  const rejections = []
  const onRejection = (reason) => rejections.push(reason)
  process.on("unhandledRejection", onRejection)
  let dialogs = 0
  const setup = await renderDashboard(healthySession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
    alert: () => {
      dialogs += 1
      return Promise.reject(new Error("dialog closed"))
    },
  })
  if (!setup) {
    process.off("unhandledRejection", onRejection)
    return
  }
  try {
    const lines = setup.captureCharFrame().split("\n")
    const modelY = lines.findIndex((line) => line.includes("Model:") && line.includes("Claude Sonnet 4.5"))
    assert.notEqual(modelY, -1)
    await setup.mockMouse.click(lines[modelY].indexOf("Claude Sonnet 4.5"), modelY)
    await new Promise((resolve) => setImmediate(resolve))
    await setup.renderOnce()
    await setup.flush()

    assert.equal(dialogs, 1)
    assert.deepEqual(rejections, [])
    const frame = setup.captureCharFrame()
    assert.match(frame, /Session usage/)
    assert.match(frame, /Claude Sonnet 4\.5/)
  } finally {
    process.off("unhandledRejection", onRejection)
    await setup.dispose()
  }
})

test("renders a bare dash instead of '— tok' for an invalid token field", async (t) => {
  const brokenSession = {
    ...healthySession,
    tokens: { ...healthySession.tokens, cache: { read: 1_000_000, write: -1 } },
  }
  const setup = await renderDashboard(brokenSession, [assistantMessage], t)
  if (!setup) return
  try {
    const frame = setup.captureCharFrame()
    // The group totals are invalid → Session Total shows only "—".
    assert.match(frame, /Session Total\s+—/)
    assert.ok(!frame.includes("— tok"), "no '— tok' placeholder in the frame")
  } finally {
    await setup.dispose()
  }
})
