import assert from "node:assert/strict"
import test from "node:test"
import { TextAttributes } from "@opentui/core"
import { testRender } from "@opentui/solid"
import { jsx } from "@opentui/solid/jsx-runtime"

// Rendert die echte Dashboard-Komponente headless (@opentui/core/testing) und
// prüft den sichtbaren Sidebar-Frame. Benötigt Node >= 26.4 mit
// `--experimental-ffi` (siehe test.yml) — ohne FFI oder ohne gebautes dist/
// wird der Test übersprungen statt fehlerhaft.

const location = { directory: "/tmp/project", workspaceID: "ws1" }
const modelRef = { providerID: "anthropic", id: "claude-sonnet-4-5" }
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
  return {
    theme: {},
    themeMode: "dark",
    data: {
      session: {
        get: (id) => sessions.get(id),
        sync: actions.sessionSync ?? (async () => {}),
        status: () => "idle",
        permission: { list: () => [] },
        form: { list: () => [] },
        message: { list: (id) => messagesBySession.get(id) ?? [] },
      },
      location: {
        agent: { list: () => [], sync: async () => {} },
        skill: { list: () => skills, sync: async () => {} },
        model: { list: (target) => (target === location ? models : []), sync: async () => {} },
        provider: { list: () => [], sync: async () => {} },
      },
    },
    ui: {
      router: { navigate: actions.navigate ?? (() => {}) },
      dialog: { alert: actions.alert ?? (async () => {}) },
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
    t.skip("dist/ fehlt — zuerst `npm run build` ausführen")
    return undefined
  }
  try {
    const setup = await testRender(() => Dashboard({
      context: makeContext(session, messages, subagents, options.skills ?? [], options),
      updateCheck,
      openReleases,
      location,
      sessionFamily: () => subagents.map(({ session: child }) => child.id),
      executingSessionIDs: () => new Set(),
      executionResults: () => new Map(),
      refreshSession: options.refreshSession ?? (async () => {}),
      insertSkill: () => {},
      sessionID: "main",
    }), { width: 60, height: 60 })
    await setup.renderOnce()
    await setup.flush()
    return setup
  } catch (error) {
    t.skip(`OpenTUI-FFI nicht verfügbar: ${error?.message ?? error}`)
    return undefined
  }
}

const renderSidebar = async (session, messages, t, width = 42) => {
  let Dashboard
  try {
    ({ Dashboard } = await import("../dist/dashboard.js"))
  } catch {
    t.skip("dist/ fehlt — zuerst `npm run build` ausführen")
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
    const setup = await testRender(host, { width, height: 24 })
    await setup.renderOnce()
    await setup.flush()
    return setup
  } catch (error) {
    t.skip(`OpenTUI-FFI nicht verfügbar: ${error?.message ?? error}`)
    return undefined
  }
}

const modelNameSpans = (setup, name) => setup.captureSpans().lines
  .filter((line) => line.spans.some((span) => span.text.includes("Model:")))
  .flatMap((line) => line.spans)
  .filter((span) => span.text.includes(name))

test("click handlers ignore drags and non-left clicks", async (t) => {
  let clickOnRelease
  try {
    ({ clickOnRelease } = await import("../dist/dashboard-components.js"))
  } catch {
    t.skip("dist/ fehlt — zuerst `npm run build` ausführen")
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
    // Ohne Subagenten gibt es keine Kostenzeile — der Wert steht nur im Heading.
    assert.doesNotMatch(frame, /Mainagent:/)
    assert.match(frame, /Saved \(est\.\):/)
    assert.match(frame, /Session Total\s+1M tok/)
    assert.match(frame, /Cache Hit\s+1M tok/)
    assert.match(frame, /Reasoning\s+5 tok/)
    assert.match(frame, /Cache\s+99\.9\d%/)
    assert.doesNotMatch(frame, /◆ Mainagent\s+99\.99%/)
    assert.match(frame, /Last Hit \(● (?:\d+m )?\d+s\)\s+—\s+99\.98%/)
    assert.doesNotMatch(frame, /TTL:/)
    assert.match(frame, /Claude Sonnet 4\.5/)
    assert.match(frame, /Context: 250\.1%\s+500\.1k \/ 200K tok/)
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
      const scrollbarColumn = width - 3
      const gutterColumn = scrollbarColumn - 1
      const scrollbar = /[█▀▄]/
      const barLines = lines.filter((line) => scrollbar.test(line[scrollbarColumn] ?? ""))
      assert.ok(barLines.length > 0, `host scrollbar is visible at ${width} cells`)
      for (const [index, line] of lines.entries()) {
        if (!scrollbar.test(line[scrollbarColumn] ?? "")) continue
        assert.equal(line[gutterColumn], " ", `gutter column in line ${index} at ${width} cells`)
      }
      assert.ok(
        barLines.some((line) => /\$1\.2345|99\.98%/.test(line.slice(0, gutterColumn))),
        `content reaches the gutter at ${width} cells`,
      )
      const usageBar = lines.find((line) => line.includes("━"))
      assert.ok(usageBar, `usage bar exists at ${width} cells`)
      assert.equal(usageBar[gutterColumn], " ")
      assert.ok(usageBar.lastIndexOf("━") < gutterColumn)
    } finally {
      await setup.dispose()
    }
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
    assert.match(frame, /Cache\s+99\.94%/)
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
    assert.match(initialFrame, /Last Hit \(● —\)\s+—\s+75\.00%/)
    assert.doesNotMatch(initialFrame, /TTL:/)

    await new Promise((resolve) => setTimeout(resolve, 1_100))
    await setup.renderOnce()
    await setup.flush()
    assert.notEqual(ageIn(setup.captureCharFrame()), initialAge)
  } finally {
    await setup.dispose()
  }
})

test("truncates agent, cache, and skill labels without splitting emoji sequences", async (t) => {
  const label = `${"👩‍💻".repeat(30)}xy`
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
    assert.ok((frame.match(/👩‍💻[^…\n]*…/g) ?? []).length >= 3, frame)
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

test("renders a bare dash instead of '— tok' for an invalid token field", async (t) => {
  const brokenSession = {
    ...healthySession,
    tokens: { ...healthySession.tokens, cache: { read: 1_000_000, write: -1 } },
  }
  const setup = await renderDashboard(brokenSession, [assistantMessage], t)
  if (!setup) return
  try {
    const frame = setup.captureCharFrame()
    // Die Gruppentotale sind ungültig → Session Total zeigt nur "—".
    assert.match(frame, /Session Total\s+—/)
    assert.ok(!frame.includes("— tok"), "kein '— tok'-Platzhalter im Frame")
  } finally {
    await setup.dispose()
  }
})
