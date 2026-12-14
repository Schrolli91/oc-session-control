import assert from "node:assert/strict"
import test from "node:test"
import { TextAttributes } from "@opentui/core"
import { testRender } from "@opentui/solid"
import { createSignal } from "solid-js"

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
  // Ohne Go-Payload liefert der Fake `data: null`, damit alle bestehenden
  // Tests weiterhin ohne den Abo-Block rendern.
  const limits = actions.limits ?? (async ({ location: target }) => ({ location: target, data: actions.goLimits ?? null }))
  return {
    theme: {},
    themeMode: "dark",
    data: {
      session: {
        get: (id) => (id === "main" && actions.sessionSignal ? actions.sessionSignal() : sessions.get(id)),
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
    // Der aktuelle Client-Pfad ist `experimental.usage`; der Alias `usage`
    // existiert wie im echten Client weiterhin.
    client: {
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

test("renders the OpenCode Abo block above the session usage when Go is available", async (t) => {
  const setup = await renderDashboard(healthySession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
    goLimits: {
      go: {
        rolling: { percent: 12.4, limited: false, resetsAt: 1 },
        weekly: { percent: 74.9, limited: false, resetsAt: 2 },
        monthly: { percent: 95, limited: false, resetsAt: 3 },
      },
    },
  })
  if (!setup) return
  try {
    // Der Limit-Fetch läuft asynchron im Effect; ein weiterer Tick rendert ihn.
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
    // Ganze Prozente ohne Nachkommastelle.
    assert.match(frame, /95%/)
    assert.doesNotMatch(frame, /95\.0%/)
    // Gemeinsame Prozent-Spalte: alle drei Meter enden in derselben Spalte.
    const meterEnds = frame.split("\n")
      .filter((line) => /^(?:5h|We|Mo) /u.test(line))
      .map((line) => line.lastIndexOf("━") + 1)
    assert.equal(meterEnds.length, 3)
    assert.equal(new Set(meterEnds).size, 1)
    // Die Spalte ist nur so breit wie der breiteste Wert ("12.4%", 5 Zellen) und
    // nicht mehr fest 6 Zellen: der Meter bekommt die frei werdende Zelle.
    assert.equal(meterEnds[0], frame.split("\n")[0].length - "12.4%".length - 1)
    assert.match(frame, /■ <75%/)
    assert.match(frame, /■ <90%/)
    assert.match(frame, /■ ≥90%/)
    // Die Legenden-Quadrate beginnen an der Meter-Spalte (2 Zellen Label + 1 Zelle Abstand).
    assert.match(frame, /^ {3}■ <75%/m)
  } finally {
    await setup.dispose()
  }
})

test("hides the OpenCode Abo block without a Go subscription", async (t) => {
  const setup = await renderDashboard(healthySession, [assistantMessage], t)
  if (!setup) return
  try {
    const frame = setup.captureCharFrame()
    assert.match(frame, /Session usage/)
    assert.doesNotMatch(frame, /OpenCode Abo/)
    assert.doesNotMatch(frame, /■ <75%/)
    assert.doesNotMatch(frame, /^5h /m)
  } finally {
    await setup.dispose()
  }
})

test("clears the OpenCode Abo block when the session moves to another location", async (t) => {
  const [session, setSession] = createSignal(healthySession)
  const setup = await renderDashboard(healthySession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
    sessionSignal: session,
    // Die neue Location antwortet nie: die Werte der alten dürfen trotzdem nicht stehen bleiben.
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
    assert.match(setup.captureCharFrame(), /OpenCode Abo/)

    setSession({ ...healthySession, location: { directory: "/tmp/other", workspaceID: "ws2" } })
    await Promise.resolve()
    await setup.renderOnce()
    await setup.flush()
    const frame = setup.captureCharFrame()
    assert.match(frame, /Session usage/)
    assert.doesNotMatch(frame, /OpenCode Abo/)
    assert.doesNotMatch(frame, /■ <75%/)
  } finally {
    await setup.dispose()
  }
})

test("collapses and reopens the OpenCode Abo block from its heading", async (t) => {
  const setup = await renderDashboard(healthySession, [assistantMessage], t, [], Promise.resolve(null), () => {}, {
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
    const expanded = setup.captureCharFrame()
    assert.match(expanded, /OpenCode Abo/)
    assert.match(expanded, /^5h /m)
    assert.match(expanded, /■ <75%/)

    const headingY = expanded.split("\n").findIndex((line) => line.includes("OpenCode Abo"))
    assert.notEqual(headingY, -1)
    await setup.mockMouse.click(3, headingY)
    await setup.renderOnce()
    await setup.flush()
    const collapsed = setup.captureCharFrame()
    assert.match(collapsed, /OpenCode Abo/)
    assert.doesNotMatch(collapsed, /^5h /m)
    assert.doesNotMatch(collapsed, /■ <75%/)

    await setup.mockMouse.click(3, headingY)
    await setup.renderOnce()
    await setup.flush()
    const reopened = setup.captureCharFrame()
    assert.match(reopened, /^5h /m)
    assert.match(reopened, /■ <75%/)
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
    assert.ok(frame.split("\n")[0].endsWith("1.0.1"))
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
