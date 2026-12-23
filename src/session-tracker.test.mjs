import test from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { createSignal } from "solid-js/dist/solid.js"
import ts from "typescript"
import { buildDashboardRows } from "./view-model.mjs"
import {
  cacheAgentVisible,
  cacheTtlTimerEligible,
  clearDashboardTimer,
  syncDashboardTimer,
} from "./dashboard-timers.mjs"

const trackerSource = await readFile(new URL("./session-tracker.ts", import.meta.url), "utf8")
const trackerModule = ts.transpileModule(trackerSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext },
}).outputText
  .replace('"solid-js"', JSON.stringify(import.meta.resolve("solid-js/dist/solid.js")))
  .replace('"./agents.mjs"', JSON.stringify(new URL("./agents.mjs", import.meta.url).href))
const { createSessionTracker } = await import(`data:text/javascript;base64,${Buffer.from(trackerModule).toString("base64")}`)

function makeContext() {
  const handlers = new Map()
  const calls = new Map()
  const count = (name) => calls.set(name, (calls.get(name) ?? 0) + 1)
  const collection = (name, extra = {}) => ({
    invalidate: () => count(`${name}.invalidate`),
    sync: () => { count(`${name}.sync`); return Promise.resolve() },
    list: () => [],
    ...extra,
  })
  const context = {
    location: { directory: "/project", workspaceID: "workspace" },
    data: {
      on(name, handler) {
        handlers.set(name, handler)
        return () => handlers.delete(name)
      },
      session: {
        family: () => [],
        get: () => undefined,
        cost: () => undefined,
        status: () => undefined,
        invalidate: () => count("session.invalidate"),
        sync: () => { count("session.sync"); return Promise.resolve() },
        message: collection("message", {
          more: () => false,
          loading: () => false,
          loadMore: () => Promise.resolve(),
        }),
        permission: collection("permission"),
        form: collection("form"),
      },
      location: {
        default: () => context.location,
        agent: collection("agent"),
        skill: collection("skill"),
        model: collection("model"),
        provider: collection("provider"),
      },
    },
  }
  return { context, handlers, calls, count }
}

test("deduplicates in-flight refreshes for one session", async () => {
  const { context, calls } = makeContext()
  let release
  context.data.session.sync = () => {
    calls.set("session.sync", (calls.get("session.sync") ?? 0) + 1)
    return new Promise((resolve) => { release = resolve })
  }
  const tracker = createSessionTracker(context, context.location)
  const first = tracker.refreshSession("session-1")
  const second = tracker.refreshSession("session-1")

  assert.strictEqual(second, first)
  assert.equal(calls.get("session.invalidate"), 1)
  assert.equal(calls.get("session.sync"), 1)
  release()
  await Promise.all([first, second])
  tracker.dispose()
})

test("refreshes root details without syncing its already-refreshed session record", async () => {
  const { context, calls } = makeContext()
  context.data.session.message.list = () => [{}]
  const tracker = createSessionTracker(context, context.location)

  await tracker.refreshSession("session-1", { session: false })

  assert.equal(calls.get("session.invalidate"), undefined)
  assert.equal(calls.get("session.sync"), undefined)
  assert.equal(calls.get("message.invalidate"), 1)
  assert.equal(calls.get("message.sync"), 1)
  assert.equal(calls.get("permission.invalidate"), 1)
  assert.equal(calls.get("permission.sync"), 1)
  assert.equal(calls.get("form.invalidate"), 1)
  assert.equal(calls.get("form.sync"), 1)

  await tracker.refreshSession("session-1")
  assert.equal(calls.get("session.invalidate"), 1)
  assert.equal(calls.get("session.sync"), 1)
  tracker.dispose()
})

test("chains a full session refresh behind a detail-only refresh", async () => {
  const { context, calls } = makeContext()
  context.data.session.message.list = () => [{}]
  let releaseDetails
  let markDetailsStarted
  let formSyncs = 0
  const detailsStarted = new Promise((resolve) => { markDetailsStarted = resolve })
  context.data.session.form.sync = () => {
    formSyncs++
    if (formSyncs > 1) return Promise.resolve()
    return new Promise((resolve) => {
      releaseDetails = resolve
      markDetailsStarted()
    })
  }
  const tracker = createSessionTracker(context, context.location)

  const details = tracker.refreshSession("session-1", { session: false })
  await detailsStarted
  const full = tracker.refreshSession("session-1")
  assert.equal(calls.get("session.sync"), undefined)
  releaseDetails()
  await Promise.all([details, full])

  assert.equal(calls.get("session.invalidate"), 1)
  assert.equal(calls.get("session.sync"), 1)
  tracker.dispose()
})

test("backfills the transcript pages the newest-page sync cannot see", async () => {
  const { context } = makeContext()
  let remaining = true
  const loaded = []
  context.data.session.message.more = () => remaining
  context.data.session.message.loading = () => false
  context.data.session.message.loadMore = (id, options) => {
    loaded.push([id, options.all])
    remaining = false
    return Promise.resolve()
  }
  const tracker = createSessionTracker(context, context.location)

  await tracker.refreshSession("session-1")
  assert.deepEqual(loaded, [["session-1", true]])

  await tracker.refreshSession("session-2")
  assert.equal(loaded.length, 1)
  tracker.dispose()
})

test("waits for an active page load before backfilling remaining history", async () => {
  const { context } = makeContext()
  const [loading, setLoading] = createSignal(true)
  let remaining = true
  const loaded = []
  context.data.session.message.more = () => remaining
  context.data.session.message.loading = () => loading()
  context.data.session.message.loadMore = (id, options) => {
    loaded.push([id, options.all])
    remaining = false
    return Promise.resolve()
  }
  let finishPageLoad
  const pageLoad = new Promise((resolve) => {
    finishPageLoad = () => {
      setLoading(false)
      resolve()
    }
  })
  const tracker = createSessionTracker(context, context.location)
  const refresh = tracker.refreshSession("session-1")
  await new Promise((resolve) => setImmediate(resolve))

  assert.deepEqual(loaded, [])
  finishPageLoad()
  await pageLoad
  await refresh

  assert.deepEqual(loaded, [["session-1", true]])
  tracker.dispose()
})

test("skips backfill when an active page load exhausts history", async () => {
  const { context } = makeContext()
  const [loading, setLoading] = createSignal(true)
  let remaining = true
  const loaded = []
  context.data.session.message.more = () => remaining
  context.data.session.message.loading = () => loading()
  context.data.session.message.loadMore = (id, options) => {
    loaded.push([id, options.all])
    return Promise.resolve()
  }
  const tracker = createSessionTracker(context, context.location)
  const refresh = tracker.refreshSession("session-1")
  await new Promise((resolve) => setImmediate(resolve))

  remaining = false
  setLoading(false)
  await refresh

  assert.deepEqual(loaded, [])
  tracker.dispose()
})

test("keeps loaded history while usage and status events refresh a session", async () => {
  const { context, handlers, calls } = makeContext()
  context.data.session.message.list = () => [{}]
  const tracker = createSessionTracker(context, context.location)
  const flush = () => new Promise((resolve) => setImmediate(resolve))

  handlers.get("session.usage.updated")({ data: { sessionID: "session-1" } })
  await flush()
  assert.equal(calls.get("message.invalidate"), undefined)
  assert.equal(calls.get("message.sync"), undefined)

  handlers.get("session.status")({ data: { sessionID: "session-1" } })
  await flush()
  assert.equal(calls.get("message.sync"), undefined)

  context.data.session.message.list = () => []
  handlers.get("session.usage.updated")({ data: { sessionID: "session-2" } })
  await flush()
  assert.equal(calls.get("message.sync"), 1)

  handlers.get("session.compaction.ended")({ data: { sessionID: "session-1" } })
  await flush()
  assert.equal(calls.get("message.invalidate"), 2)
  assert.equal(calls.get("message.sync"), 2)
  tracker.dispose()
})

test("execution lifecycle events refresh sessions without reloading or backfilling loaded history", async () => {
  const { context, handlers, calls } = makeContext()
  const loadedMore = []
  context.data.session.message.list = () => [{}]
  context.data.session.message.more = () => true
  context.data.session.message.loadMore = (id, options) => {
    loadedMore.push([id, options.all])
    return Promise.resolve()
  }
  const tracker = createSessionTracker(context, context.location)
  const flush = () => new Promise((resolve) => setImmediate(resolve))

  for (const name of [
    "session.execution.started",
    "session.execution.succeeded",
    "session.execution.failed",
    "session.execution.interrupted",
  ]) {
    handlers.get(name)({ data: { sessionID: "session-1" } })
    await flush()
  }

  assert.equal(calls.get("session.sync"), 4)
  assert.equal(calls.get("message.invalidate"), undefined)
  assert.equal(calls.get("message.sync"), undefined)
  assert.deepEqual(loadedMore, [])
  tracker.dispose()
})

test("records finish recency in execution-result order and moves a repeated finish to the newest position", () => {
  const { context, handlers } = makeContext()
  const tracker = createSessionTracker(context, context.location)
  const finish = (name, sessionID) => handlers.get(`session.execution.${name}`)({ data: { sessionID } })

  finish("started", "first")
  assert.deepEqual([...tracker.executionResults()], [])
  finish("succeeded", "first")
  assert.deepEqual([...tracker.executionResults()], [["first", "success"]])

  finish("started", "second")
  finish("failed", "second")
  assert.deepEqual([...tracker.executionResults().keys()], ["first", "second"])

  // A repeated finish without a fresh start becomes the newest finish.
  finish("succeeded", "first")
  assert.deepEqual([...tracker.executionResults().keys()], ["second", "first"])

  // A fresh start removes the result; the next finish re-adds it at the end.
  finish("started", "second")
  assert.deepEqual([...tracker.executionResults().keys()], ["first"])
  finish("interrupted", "second")
  assert.deepEqual([...tracker.executionResults().keys()], ["first", "second"])
  tracker.dispose()
})

test("execution events load messages when the session has no loaded history", async () => {
  const { context, handlers, calls } = makeContext()
  const tracker = createSessionTracker(context, context.location)
  const flush = () => new Promise((resolve) => setImmediate(resolve))

  handlers.get("session.execution.started")({ data: { sessionID: "session-1" } })
  await flush()

  assert.equal(calls.get("message.invalidate"), 1)
  assert.equal(calls.get("message.sync"), 1)
  tracker.dispose()
})

test("refreshes the root and affected subagent on usage and execution events", async () => {
  const { context, handlers } = makeContext()
  const syncedSessions = []
  context.data.session.family = (id) => id === "main" ? ["child"] : []
  context.data.session.sync = (id) => {
    syncedSessions.push(id)
    return Promise.resolve()
  }
  const tracker = createSessionTracker(context, context.location)
  tracker.sessionFamily("main")
  const flush = () => new Promise((resolve) => setImmediate(resolve))

  handlers.get("session.usage.updated")({ data: { parentID: "main", sessionID: "child" } })
  await flush()
  assert.deepEqual(syncedSessions, ["main", "child"])

  syncedSessions.length = 0
  handlers.get("session.execution.succeeded")({ data: { parentID: "main", sessionID: "child" } })
  await flush()
  assert.deepEqual(syncedSessions, ["main", "child"])
  tracker.dispose()
})

test("ignores events outside the displayed agent family", async () => {
  const { context, handlers, calls } = makeContext()
  context.data.session.family = (id) => id === "main" ? ["child"] : []
  const tracker = createSessionTracker(context, context.location)
  tracker.sessionFamily("main")
  const flush = () => new Promise((resolve) => setImmediate(resolve))

  for (const [name, data] of [
    ["session.usage.updated", { sessionID: "other" }],
    ["session.status", { sessionID: "other" }],
    ["permission.asked", { sessionID: "other" }],
    ["form.created", { form: { sessionID: "other" } }],
  ]) {
    handlers.get(name)({ data })
  }
  await flush()

  assert.equal(calls.size, 0)
  tracker.dispose()
})

test("refreshes the displayed root and known parent-child events", async () => {
  const { context, handlers } = makeContext()
  context.data.session.family = (id) => id === "main" ? ["child"] : []
  const synced = []
  context.data.session.sync = (id) => {
    synced.push(id)
    return Promise.resolve()
  }
  const tracker = createSessionTracker(context, context.location)
  tracker.sessionFamily("main")
  const flush = () => new Promise((resolve) => setImmediate(resolve))

  handlers.get("session.usage.updated")({ data: { sessionID: "main" } })
  await flush()
  assert.deepEqual(synced, ["main"])

  synced.length = 0
  handlers.get("session.usage.updated")({ data: { parentID: "main", sessionID: "child" } })
  await flush()
  assert.deepEqual(synced, ["main", "child"])
  tracker.dispose()
})

test("refreshes a new subagent named by an event from the displayed root", async () => {
  const { context, handlers } = makeContext()
  const synced = []
  context.data.session.sync = (id) => {
    synced.push(id)
    return Promise.resolve()
  }
  const tracker = createSessionTracker(context, context.location)
  tracker.sessionFamily("main")
  const flush = () => new Promise((resolve) => setImmediate(resolve))

  handlers.get("session.usage.updated")({ data: { parentID: "main", sessionID: "new-child" } })
  await flush()

  assert.deepEqual(synced, ["main", "new-child"])
  tracker.dispose()
})

test("refreshes the displayed subagent without its out-of-family parent", async () => {
  const { context, handlers } = makeContext()
  const synced = []
  context.data.session.sync = (id) => {
    synced.push(id)
    return Promise.resolve()
  }
  const tracker = createSessionTracker(context, context.location)
  tracker.sessionFamily("child-1")
  const flush = () => new Promise((resolve) => setImmediate(resolve))

  handlers.get("session.usage.updated")({ data: { parentID: "main", sessionID: "child-1" } })
  await flush()

  assert.deepEqual(synced, ["child-1"])
  tracker.dispose()
})

test("moves the active-family guard when the displayed session changes", async () => {
  const { context, handlers } = makeContext()
  const families = { main: ["child"], next: ["next-child"] }
  context.data.session.family = (id) => families[id]
  const synced = []
  context.data.session.sync = (id) => {
    synced.push(id)
    return Promise.resolve()
  }
  const tracker = createSessionTracker(context, context.location)
  tracker.sessionFamily("main")
  tracker.sessionFamily("next")
  const flush = () => new Promise((resolve) => setImmediate(resolve))

  handlers.get("session.usage.updated")({ data: { sessionID: "main" } })
  await flush()
  assert.deepEqual(synced, [])

  handlers.get("session.usage.updated")({ data: { parentID: "next", sessionID: "next-child" } })
  await flush()
  assert.deepEqual(synced, ["next", "next-child"])
  tracker.dispose()
})

test("chains a history-changing refresh behind a lighter one that is running", async () => {
  const { context, calls, count } = makeContext()
  context.data.session.message.list = () => [{}]
  context.data.session.sync = () => {
    count("session.sync")
    return new Promise((resolve) => setImmediate(resolve))
  }
  const tracker = createSessionTracker(context, context.location)

  const light = tracker.refreshSession("session-1", { messages: false })
  const history = tracker.refreshSession("session-1", { messages: true })
  assert.equal(calls.get("message.sync"), undefined)

  await Promise.all([light, history])
  assert.equal(calls.get("message.sync"), 1)
  assert.equal(calls.get("message.invalidate"), 1)
  tracker.dispose()
})

test("compaction refreshes history when it overlaps an execution refresh", async () => {
  const { context, handlers, calls } = makeContext()
  context.data.session.message.list = () => [{}]
  let releaseLightRefresh
  let resolveHistoryRefresh
  const historyRefresh = new Promise((resolve) => { resolveHistoryRefresh = resolve })
  let sessionSyncs = 0
  context.data.session.sync = () => {
    sessionSyncs++
    if (sessionSyncs === 1) return new Promise((resolve) => { releaseLightRefresh = resolve })
    if (sessionSyncs === 2) resolveHistoryRefresh()
    return Promise.resolve()
  }
  const tracker = createSessionTracker(context, context.location)
  const flush = () => new Promise((resolve) => setImmediate(resolve))

  handlers.get("session.execution.started")({ data: { sessionID: "session-1" } })
  handlers.get("session.compaction.ended")({ data: { sessionID: "session-1" } })
  assert.equal(calls.get("message.sync"), undefined)

  releaseLightRefresh()
  await historyRefresh
  await flush()
  assert.equal(calls.get("message.invalidate"), 1)
  assert.equal(calls.get("message.sync"), 1)
  tracker.dispose()
})

test("compaction still refreshes history when the overlapping execution refresh fails", async () => {
  const { context, handlers, calls } = makeContext()
  context.data.session.message.list = () => [{}]
  let rejectLightRefresh
  let resolveHistoryRefresh
  const historyRefresh = new Promise((resolve) => { resolveHistoryRefresh = resolve })
  let sessionSyncs = 0
  context.data.session.sync = () => {
    sessionSyncs++
    if (sessionSyncs === 1) return new Promise((_, reject) => { rejectLightRefresh = reject })
    if (sessionSyncs === 2) resolveHistoryRefresh()
    return Promise.resolve()
  }
  const tracker = createSessionTracker(context, context.location)
  const flush = () => new Promise((resolve) => setImmediate(resolve))

  handlers.get("session.execution.started")({ data: { sessionID: "session-1" } })
  handlers.get("session.compaction.ended")({ data: { sessionID: "session-1" } })
  rejectLightRefresh(new Error("temporary session sync failure"))
  await historyRefresh
  await flush()

  assert.equal(calls.get("message.invalidate"), 1)
  assert.equal(calls.get("message.sync"), 1)
  tracker.dispose()
})

test("keeps a session with messages out of pending-input status when OpenCode 2.6 omits empty permission and form lists", () => {
  const { context } = makeContext()
  context.data.session.get = () => ({ id: "session-1", location: context.location, title: "session" })
  context.data.session.cost = () => 0
  context.data.session.status = () => "idle"
  context.data.session.message.list = () => [{ id: "msg_1" }]
  context.data.session.permission.list = () => undefined
  context.data.session.form.list = () => undefined
  const tracker = createSessionTracker(context, context.location)
  const data = tracker.dashboardContext.data

  const rows = buildDashboardRows({
    sessionIDs: ["session-1"],
    getSession: (id) => data.session.get(id),
    getCost: (id) => data.session.cost(id),
    getMessages: (id) => data.session.message.list(id),
    getModels: () => [],
    getStatus: (id) => data.session.status(id),
    hasPendingQuestion: (id) =>
      (data.session.permission.list(id) ?? []).length > 0 ||
      (data.session.form.list(id, context.location) ?? []).length > 0,
    isExecuting: () => false,
    getExecutionResult: () => undefined,
  })

  assert.equal(rows[0].status, "idle")
  tracker.dispose()
})

test("stops exposing stale pending permission and form lists once the host clears them", () => {
  const { context } = makeContext()
  context.data.session.permission.list = () => [{ id: "per_1" }]
  context.data.session.form.list = () => [{ id: "form_1" }]
  const tracker = createSessionTracker(context, context.location)
  const data = tracker.dashboardContext.data

  assert.equal((data.session.permission.list("session-1") ?? []).length, 1)
  assert.equal((data.session.form.list("session-1", context.location) ?? []).length, 1)
  context.data.session.permission.list = () => undefined
  context.data.session.form.list = () => undefined
  assert.equal(data.session.permission.list("session-1"), undefined)
  assert.equal(data.session.form.list("session-1", context.location), undefined)
  tracker.dispose()
})

test("keeps retained location collection caches separate by collection", () => {
  const { context } = makeContext()
  const models = [{ providerID: "p", modelID: "m" }]
  context.data.location.model.list = () => models
  context.data.location.provider.list = () => undefined
  context.data.location.skill.list = () => undefined
  const tracker = createSessionTracker(context, context.location)
  const data = tracker.dashboardContext.data

  assert.deepEqual(data.location.model.list(context.location), models)
  assert.equal(data.location.provider.list(context.location), undefined)
  assert.equal(data.location.skill.list(context.location), undefined)
  tracker.dispose()
})

test("retains last-known render data until a replacement arrives", () => {
  const { context } = makeContext()
  let session = { title: "Known title" }
  let family = ["child"]
  context.data.session.get = () => session
  context.data.session.family = () => family
  const tracker = createSessionTracker(context, context.location)

  assert.equal(tracker.dashboardContext.data.session.get("session-1").title, "Known title")
  assert.deepEqual(tracker.sessionFamily("session-1"), ["child"])
  session = undefined
  family = undefined
  assert.equal(tracker.dashboardContext.data.session.get("session-1").title, "Known title")
  assert.deepEqual(tracker.sessionFamily("session-1"), ["child"])
  session = { title: "Updated title" }
  family = []
  assert.equal(tracker.dashboardContext.data.session.get("session-1").title, "Updated title")
  assert.deepEqual(tracker.sessionFamily("session-1"), [])
  tracker.dispose()
})

test("retains execution state when switching the displayed family away and back", () => {
  const { context, handlers } = makeContext()
  let family = ["live", "running"]
  context.data.session.family = () => family
  const tracker = createSessionTracker(context, context.location)
  tracker.sessionFamily("main")
  handlers.get("session.execution.started")({ data: { sessionID: "live" } })
  handlers.get("session.execution.started")({ data: { sessionID: "running" } })
  handlers.get("session.execution.succeeded")({ data: { sessionID: "live" } })
  assert.deepEqual([...tracker.executingSessionIDs()], ["running"])
  assert.deepEqual([...tracker.executionResults()], [["live", "success"]])

  family = ["other"]
  assert.deepEqual(tracker.sessionFamily("other"), ["other"])
  assert.deepEqual([...tracker.executingSessionIDs()], ["running"])
  assert.deepEqual([...tracker.executionResults()], [["live", "success"]])

  family = ["live", "running"]
  assert.deepEqual(tracker.sessionFamily("main"), ["live", "running"])
  assert.deepEqual([...tracker.executingSessionIDs()], ["running"])
  assert.deepEqual([...tracker.executionResults()], [["live", "success"]])
  tracker.dispose()
})

test("preserves execution-result finish order across a family switch", () => {
  const { context, handlers } = makeContext()
  let family = ["first", "second", "third"]
  context.data.session.family = () => family
  const tracker = createSessionTracker(context, context.location)
  tracker.sessionFamily("main")

  for (const sessionID of family) {
    handlers.get("session.execution.succeeded")({ data: { sessionID } })
  }
  assert.deepEqual([...tracker.executionResults().keys()], ["first", "second", "third"])

  family = ["nested"]
  tracker.sessionFamily("other")
  family = ["first", "second", "third"]
  tracker.sessionFamily("main")
  assert.deepEqual([...tracker.executionResults().keys()], ["first", "second", "third"])
  tracker.dispose()
})

test("records execution starts and finishes while another family is displayed", () => {
  const { context, handlers, calls } = makeContext()
  const families = { main: ["child"], other: [] }
  context.data.session.family = (id) => families[id]
  const tracker = createSessionTracker(context, context.location)
  tracker.sessionFamily("main")
  tracker.sessionFamily("other")

  handlers.get("session.execution.succeeded")({ data: { sessionID: "child" } })
  assert.deepEqual([...tracker.executionResults()], [["child", "success"]])
  assert.equal(calls.size, 0)

  handlers.get("session.execution.started")({ data: { sessionID: "outside" } })
  assert.deepEqual([...tracker.executingSessionIDs()], ["outside"])
  assert.equal(calls.size, 0)
  tracker.dispose()
})

test("keeps the 100 most recent execution results in finish order and clears execution state on dispose", () => {
  const { context, handlers } = makeContext()
  const tracker = createSessionTracker(context, context.location)
  const finish = (name, sessionID) => handlers.get(`session.execution.${name}`)({ data: { sessionID } })

  for (let index = 0; index < 105; index++) {
    finish("started", `session-${index}`)
    finish(index % 2 === 0 ? "succeeded" : "failed", `session-${index}`)
  }

  assert.equal(tracker.executionResults().size, 100)
  assert.deepEqual(
    [...tracker.executionResults().keys()],
    Array.from({ length: 100 }, (_, index) => `session-${index + 5}`),
  )
  assert.equal(tracker.executionResults().get("session-4"), undefined)
  assert.equal(tracker.executionResults().get("session-5"), "error")
  assert.equal(tracker.executionResults().get("session-104"), "success")

  // A repeated finish on the oldest retained key moves it to the newest position;
  // the next new finish then evicts the new oldest key.
  finish("succeeded", "session-5")
  assert.deepEqual(
    [...tracker.executionResults().keys()],
    [...Array.from({ length: 99 }, (_, index) => `session-${index + 6}`), "session-5"],
  )
  assert.equal(tracker.executionResults().get("session-5"), "success")
  finish("succeeded", "session-105")
  assert.deepEqual(
    [...tracker.executionResults().keys()],
    [...Array.from({ length: 98 }, (_, index) => `session-${index + 7}`), "session-5", "session-105"],
  )
  assert.equal(tracker.executionResults().get("session-6"), undefined)

  finish("started", "in-flight")
  assert.deepEqual([...tracker.executingSessionIDs()], ["in-flight"])

  tracker.dispose()
  assert.equal(tracker.executionResults().size, 0)
  assert.equal(tracker.executingSessionIDs().size, 0)
})

test("prunes cached families for roots outside the active session family", () => {
  const { context } = makeContext()
  const families = { main: ["live", "stale"], stale: ["nested"] }
  context.data.session.family = (id) => families[id]
  const tracker = createSessionTracker(context, context.location)

  assert.deepEqual(tracker.sessionFamily("stale"), ["nested"])
  assert.deepEqual(tracker.sessionFamily("main"), ["live", "stale"])
  families.main = ["live"]
  assert.deepEqual(tracker.sessionFamily("main"), ["live"])
  families.stale = undefined
  assert.deepEqual(tracker.sessionFamily("stale"), [])
  tracker.dispose()
})

test("disposes listeners once and ignores refreshes afterward", async () => {
  const { context, handlers, calls } = makeContext()
  const tracker = createSessionTracker(context, context.location)
  assert.ok(handlers.size > 0)
  tracker.dispose()
  tracker.dispose()

  assert.equal(handlers.size, 0)
  await tracker.refreshSession("session-1")
  assert.equal(calls.get("session.sync"), undefined)
})

test("stops a pending refresh after disposal when initial syncs settle", async () => {
  const { context, calls, count } = makeContext()
  let releaseSessionSync
  context.data.session.sync = () => {
    count("session.sync")
    return new Promise((resolve) => { releaseSessionSync = resolve })
  }
  context.data.session.message.more = () => {
    count("message.more")
    return true
  }
  const tracker = createSessionTracker(context, context.location)
  const refresh = tracker.refreshSession("session-1")

  tracker.dispose()
  releaseSessionSync()
  await refresh

  assert.equal(calls.get("message.more"), undefined)
  assert.equal(calls.get("message.loadMore"), undefined)
  assert.equal(calls.get("form.invalidate"), undefined)
  assert.equal(calls.get("form.sync"), undefined)
})

test("stops a pending refresh after disposal when transcript backfill settles", async () => {
  const { context, calls, count } = makeContext()
  let releaseBackfill
  let startedBackfill
  const backfillStarted = new Promise((resolve) => { startedBackfill = resolve })
  context.data.session.message.more = () => true
  context.data.session.message.loadMore = () => {
    count("message.loadMore")
    startedBackfill()
    return new Promise((resolve) => { releaseBackfill = resolve })
  }
  const tracker = createSessionTracker(context, context.location)
  const refresh = tracker.refreshSession("session-1")

  await backfillStarted
  tracker.dispose()
  releaseBackfill()
  await refresh

  assert.equal(calls.get("form.invalidate"), undefined)
  assert.equal(calls.get("form.sync"), undefined)
})

test("stops waiting for an active page load after disposal", async () => {
  const { context, calls, count } = makeContext()
  const [loading] = createSignal(true)
  context.data.session.message.more = () => true
  context.data.session.message.loading = () => loading()
  context.data.session.message.loadMore = () => {
    count("message.loadMore")
    return Promise.resolve()
  }
  const tracker = createSessionTracker(context, context.location)
  const refresh = tracker.refreshSession("session-1")
  await new Promise((resolve) => setImmediate(resolve))

  tracker.dispose()
  await refresh

  assert.equal(calls.get("message.loadMore"), undefined)
  assert.equal(calls.get("form.invalidate"), undefined)
  assert.equal(calls.get("form.sync"), undefined)
})

test("cleans earlier listeners when event registration fails", () => {
  const { context, handlers } = makeContext()
  const on = context.data.on
  context.data.on = (name, handler) => {
    if (name === "session.status") throw new Error("setup failed")
    return on(name, handler)
  }

  assert.throws(() => createSessionTracker(context, context.location), /setup failed/)
  assert.equal(handlers.size, 0)
})

test("keeps the main cache block and filters stale subagents only while collapsed", () => {
  const now = 1_000_000
  const fresh = now - (5 * 60_000) + 1
  const stale = now - (5 * 60_000)

  assert.equal(cacheAgentVisible(true, undefined, now, true), true)
  assert.equal(cacheAgentVisible(true, stale, now, true), true)
  assert.equal(cacheAgentVisible(false, fresh, now, true), true)
  assert.equal(cacheAgentVisible(false, stale, now, true), false)
  assert.equal(cacheAgentVisible(false, undefined, now, true), false)
  assert.equal(cacheAgentVisible(false, stale, now, false), true)
  assert.equal(cacheAgentVisible(false, undefined, now, false), true)
})

test("scopes dashboard timers to eligible data and cleans them on scope changes", (t) => {
  const active = new Map()
  let nextHandle = 0
  t.mock.method(globalThis, "setInterval", (callback, delay) => {
    const handle = ++nextHandle
    active.set(handle, { callback, delay })
    return handle
  })
  t.mock.method(globalThis, "clearInterval", (handle) => active.delete(handle))

  assert.equal(cacheTtlTimerEligible(undefined), false)
  assert.equal(cacheTtlTimerEligible(Number.NaN), false)
  assert.equal(cacheTtlTimerEligible(Date.now()), true)

  let timer
  timer = syncDashboardTimer(timer, "session-1", false, () => {}, 1_000)
  assert.equal(timer, undefined)
  timer = syncDashboardTimer(timer, "session-1", true, () => {}, 1_000)
  const firstHandle = timer.handle
  assert.equal(active.get(firstHandle).delay, 1_000)

  timer = syncDashboardTimer(timer, "session-2", true, () => {}, 90)
  assert.equal(active.has(firstHandle), false)
  const secondHandle = timer.handle
  assert.equal(active.get(secondHandle).delay, 90)

  timer = syncDashboardTimer(timer, "session-2", false, () => {}, 90)
  assert.equal(timer, undefined)
  assert.equal(active.size, 0)

  timer = syncDashboardTimer(timer, "session-2", true, () => {}, 1_000)
  clearDashboardTimer(timer)
  assert.equal(active.size, 0)
})
