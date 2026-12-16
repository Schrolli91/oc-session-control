import { Plugin } from "@opencode/plugin/tui"
import { CliRenderEvents, InputRenderable } from "@opentui/core"
import { Dashboard } from "./dashboard.tsx"
import { getSessionLocation } from "./agents.mjs"
import { createSkillInsertion } from "./skill-insertion.mjs"
import { getThemeColors } from "./theme.mjs"
import { createSessionTracker } from "./session-tracker.ts"
import open from "open"
import { checkForUpdate, RELEASES_PAGE_URL } from "./update-check.mjs"

export default Plugin.define({
  id: "oc-session-control",
  setup(context) {
    const location = context.location ?? context.data.location.default()
    const sessionLocation = (id) => getSessionLocation(context.data.session.get(id), location)
    const tracker = createSessionTracker(context, location)
    const updateCheck = checkForUpdate()
    const openReleases = () => { void open(RELEASES_PAGE_URL).catch(() => {}) }
    const openUsageURL = (url) => { void open(url).catch(() => {}) }
    const {
      dashboardContext,
      executingSessionIDs,
      executionResults,
      sessionFamily,
      refreshSession,
    } = tracker
    const skillInsertion = createSkillInsertion({
      registerFocus: (callback) => context.renderer.on(CliRenderEvents.FOCUSED_EDITOR, callback),
      unregisterFocus: (callback) => context.renderer.off(CliRenderEvents.FOCUSED_EDITOR, callback),
      addFrameCallback: (callback) => context.renderer.setFrameCallback(callback),
      removeFrameCallback: (callback) => context.renderer.removeFrameCallback(callback),
      setTimer: (callback, ms) => setTimeout(callback, ms),
      clearTimer: (handle) => clearTimeout(handle),
      currentEditor: () => context.renderer.currentFocusedEditor,
      isPromptEditor: (editor) => {
        const traits = editor?.traits as { owner?: string; role?: string } | undefined
        return traits?.owner === "opencode" && traits?.role === "prompt"
      },
      isPromptBusy: (editor) => {
        const traits = editor?.traits as { status?: string } | undefined
        return traits?.status === "SHELL"
      },
      hasSkillPicker: () => context.keymap.commands().some((command) => command.id === "prompt.skills"),
      isFilterEditor: (editor) => editor instanceof InputRenderable && editor.traits.status === "FILTER",
      isDestroyed: (prompt) => prompt.isDestroyed,
      currentRoute: () => context.ui.router.current(),
      dispatch: (command) => context.keymap.dispatch(command),
      listSkills: (target) => context.data.location.skill.list(target),
      sessionLocation: (id) => sessionLocation(id),
      warn: (message) => context.ui.toast.show({ title: "Skills", variant: "warning", message }),
    })

    let stopSidebar
    try {
      stopSidebar = context.ui.slot({
        append: "sidebar.content",
        render: ({ sessionID }) => sessionID
          ? <Dashboard
            context={dashboardContext}
            updateCheck={updateCheck}
            openReleases={openReleases}
            openUsageURL={openUsageURL}
            location={location}
            sessionFamily={sessionFamily}
            executingSessionIDs={executingSessionIDs}
            executionResults={executionResults}
            refreshSession={refreshSession}
            insertSkill={skillInsertion.insertSkill}
            sessionID={sessionID}
          />
          : <text fg={getThemeColors(context.theme, context.themeMode).text.muted}>Open a session to see usage.</text>,
      })
    } catch (error) {
      skillInsertion.dispose()
      tracker.dispose()
      throw error
    }

    return () => {
      skillInsertion.dispose()
      stopSidebar()
      tracker.dispose()
    }
  },
})
