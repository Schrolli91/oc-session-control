import assert from "node:assert/strict"
import test from "node:test"
import { createSkillInsertion } from "./skill-insertion.mjs"

const location = { directory: "/project", workspaceID: "workspace" }
const route = { type: "session", sessionID: "session-1" }
const promptEditor = { kind: "prompt", traits: { owner: "opencode", role: "prompt", status: "IDLE" } }
const filterEditor = { kind: "filter", traits: { owner: "opencode", role: "prompt", status: "FILTER" } }

const flush = () => new Promise((resolve) => setImmediate(resolve))

function makeHost(configure = () => {}) {
  const state = {
    route: { ...route },
    editor: promptEditor,
    skills: [{ id: "one" }, { id: "two" }, { id: "three" }],
    location,
    destroyed: false,
    commands: ["prompt.skills"],
    focus: [],
    frames: new Set(),
    removedFrames: [],
    timers: new Map(),
    dispatches: [],
    warnings: [],
    nextTimer: 0,
  }
  const host = {
    currentEditor: () => state.editor,
    isPromptEditor: (editor) => editor?.traits?.owner === "opencode" && editor?.traits?.role === "prompt",
    isPromptBusy: (editor) => editor?.traits?.status === "SHELL",
    hasSkillPicker: () => state.commands.includes("prompt.skills"),
    isFilterEditor: (editor) => editor?.kind === "filter",
    isDestroyed: () => state.destroyed,
    currentRoute: () => state.route,
    dispatch: (command) => state.dispatches.push(command),
    listSkills: () => state.skills,
    sessionLocation: () => state.location,
    warn: (message) => state.warnings.push(message),
    registerFocus: (callback) => state.focus.push(callback),
    unregisterFocus: (callback) => { state.focus = state.focus.filter((entry) => entry !== callback) },
    addFrameCallback: (callback) => state.frames.add(callback),
    removeFrameCallback: (callback) => {
      state.removedFrames.push(callback)
      state.frames.delete(callback)
    },
    setTimer: (callback, ms) => {
      const handle = ++state.nextTimer
      state.timers.set(handle, { callback, ms })
      return handle
    },
    clearTimer: (handle) => state.timers.delete(handle),
  }
  configure({ host, state })
  return { host, state }
}

test("inserts the selected skill through the native picker sequence", async () => {
  const { host, state } = makeHost()
  const insertion = createSkillInsertion(host)

  insertion.insertSkill({ id: "three" }, "session-1", state.location)
  await flush()

  assert.deepEqual(state.dispatches, ["prompt.skills"])
  assert.equal(state.frames.size, 1)
  assert.equal(state.focus.length, 1)
  assert.equal(state.timers.size, 1)

  state.editor = filterEditor
  state.focus[0]()
  await flush()

  assert.deepEqual(state.dispatches, [
    "prompt.skills",
    "dialog.select.home",
    "dialog.select.next",
    "dialog.select.next",
    "dialog.select.submit",
  ])
  assert.equal(state.timers.size, 0)
  assert.equal(state.frames.size, 0)
  assert.equal(state.removedFrames.length, 1)
  assert.equal(state.focus.length, 0)
  assert.deepEqual(state.warnings, [])
})

test("cleans up before the frame callback is registered", async () => {
  const { host, state } = makeHost()
  const insertion = createSkillInsertion(host)

  insertion.insertSkill({ id: "one" }, "session-1", state.location)
  insertion.dispose()
  await flush()

  assert.equal(state.timers.size, 0)
  assert.equal(state.focus.length, 0)
  assert.equal(state.frames.size, 0)
  assert.equal(state.removedFrames.length, 0)
  assert.deepEqual(state.dispatches, [])
})

test("ignores insertion when the focused editor is not a prompt", () => {
  const { host, state } = makeHost(({ state }) => {
    state.editor = { kind: "shell", traits: { owner: "opencode", role: "editor", status: "SHELL" } }
  })
  const insertion = createSkillInsertion(host)

  insertion.insertSkill({ id: "one" }, "session-1", state.location)

  assert.deepEqual(state.dispatches, [])
  assert.equal(state.timers.size, 0)
  assert.equal(state.focus.length, 0)
  assert.equal(state.frames.size, 0)
  assert.deepEqual(state.warnings, [])
})

test("cancels the picker without a warning when the prompt regains focus", async () => {
  const { host, state } = makeHost()
  const insertion = createSkillInsertion(host)

  insertion.insertSkill({ id: "one" }, "session-1", state.location)
  await flush()
  assert.deepEqual(state.dispatches, ["prompt.skills"])

  // The native picker closed and the original prompt is focused again.
  state.focus[0]()
  await flush()

  assert.deepEqual(state.dispatches, ["prompt.skills"])
  assert.deepEqual(state.warnings, [])
  assert.equal(state.timers.size, 0)
  assert.equal(state.focus.length, 0)
  assert.equal(state.frames.size, 0)
  assert.equal(state.removedFrames.length, 1)
})

test("survives a synchronous focus callback during listener registration", async () => {
  const { host, state } = makeHost(({ host, state }) => {
    host.registerFocus = (callback) => {
      state.focus.push(callback)
      state.route = { type: "session", sessionID: "other" }
      callback()
    }
  })
  const insertion = createSkillInsertion(host)

  assert.doesNotThrow(() => insertion.insertSkill({ id: "one" }, "session-1", state.location))
  await flush()

  assert.equal(state.timers.size, 0)
  assert.equal(state.focus.length, 0)
  assert.equal(state.frames.size, 0)
  assert.equal(state.removedFrames.length, 0)
  assert.deepEqual(state.dispatches, [])
  assert.deepEqual(state.warnings, ["Session changed; try again"])
})

test("cleans up when focus listener registration throws", async () => {
  const { host, state } = makeHost(({ host }) => {
    host.registerFocus = () => { throw new Error("listener failed") }
  })
  const insertion = createSkillInsertion(host)

  assert.doesNotThrow(() => insertion.insertSkill({ id: "one" }, "session-1", state.location))
  await flush()

  assert.equal(state.timers.size, 0)
  assert.equal(state.focus.length, 0)
  assert.equal(state.frames.size, 0)
  assert.equal(state.removedFrames.length, 0)
  assert.deepEqual(state.dispatches, [])
})
