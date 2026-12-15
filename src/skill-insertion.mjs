import { locationKey } from "./agents.mjs"

// Owns the native skill-picker flow: open the picker, follow the focused editor
// until the filter list appears, then select the requested skill. The host
// adapter keeps the renderer, keymap, router, and timer details outside.
export function createSkillInsertion(host) {
  let stopActive

  const insertSkill = (skill, sessionID, skillLocation) => {
    const editor = host.currentEditor()
    if (!host.isPromptEditor(editor)) {
      stopActive?.()
      return
    }
    const currentRoute = host.currentRoute()
    if (currentRoute.type !== "session" || currentRoute.sessionID !== sessionID) {
      host.warn("Open the matching session before inserting a skill")
      return
    }
    const skills = host.listSkills(skillLocation)
    const index = skills?.findIndex((entry) => entry.id === skill.id) ?? -1
    if (!skills || index < 0) {
      host.warn("Skill is no longer available")
      return
    }
    const ids = skills.map((entry) => entry.id)
    const route = JSON.stringify(currentRoute)
    stopActive?.()

    let prompt
    let active = true
    let releaseFrame
    let frameRegistered = false
    let timer
    const frameGate = new Promise((resolve) => { releaseFrame = resolve })
    const beforeFrame = () => frameGate
    // The timer handle exists before `stop` can run, so a synchronous focus
    // callback during registration can always clear it.
    const stop = () => {
      if (!active) return
      active = false
      if (timer !== undefined) host.clearTimer(timer)
      host.unregisterFocus(ready)
      if (frameRegistered) {
        frameRegistered = false
        host.removeFrameCallback(beforeFrame)
      }
      releaseFrame?.()
      if (stopActive === stop) stopActive = undefined
    }
    function ready() {
      if (!active) return
      const routeNow = host.currentRoute()
      if (JSON.stringify(routeNow) !== route) {
        stop()
        host.warn("Session changed; try again")
        return
      }
      const editor = host.currentEditor()
      if (!prompt) {
        if (!host.isPromptEditor(editor)) return
        if (host.isPromptBusy(editor)) {
          stop()
          host.warn("Prompt busy; try again")
          return
        }
        if (!host.hasSkillPicker()) {
          stop()
          host.warn("Native skill picker is unavailable")
          return
        }
        prompt = editor
        host.addFrameCallback(beforeFrame)
        frameRegistered = true
        host.dispatch("prompt.skills")
        return
      }
      if (editor === prompt) {
        stop()
        return // Native picker was cancelled.
      }
      if (!host.isFilterEditor(editor)) return
      stop()
      const routeLocation = host.sessionLocation(sessionID)
      const currentSkills = host.listSkills(skillLocation)
      if (
        host.isDestroyed(prompt) || locationKey(routeLocation) !== locationKey(skillLocation) ||
        !currentSkills || currentSkills.length !== ids.length ||
        currentSkills.some((entry, position) => entry.id !== ids[position])
      ) {
        host.warn("Skills or session changed; pick the skill again")
        return
      }
      host.dispatch("dialog.select.home")
      for (let position = 0; position < index; position += 1) host.dispatch("dialog.select.next")
      host.dispatch("dialog.select.submit")
    }

    timer = host.setTimer(() => {
      stop()
      host.warn("Native skill picker timed out; close it and try again")
    }, 5_000)
    stopActive = stop
    try {
      host.registerFocus(ready)
    } catch {
      stop()
      return
    }
    queueMicrotask(ready)
  }

  const dispose = () => {
    stopActive?.()
  }

  return { insertSkill, dispose }
}
