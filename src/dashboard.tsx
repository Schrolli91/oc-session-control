import stringWidth from "string-width"
import { createEffect, createMemo, createSignal, For, onCleanup } from "solid-js"
import { TextAttributes } from "@opentui/core"
import {
  AgentEntry,
  BarLegend,
  clickOnRelease,
  CollapsibleHeader,
  LimitMeterRow,
  SectionDivider,
  TokenUsageBar,
  UsageStat,
  WorkspaceRow,
} from "./dashboard-components.tsx"
import { formatModelDetails } from "./model-details.mjs"
import {
  estimateSkillTokens,
  getLoadedSkillOrder,
  getVisibleSkills,
  skillsForDisplay,
  sortSkillsByLoadOrder,
} from "./skills.mjs"
import { getSessionLocation, locationKey, truncateAgentTitle } from "./agents.mjs"
import { getThemeColors } from "./theme.mjs"
import { buildDashboardRows, buildDashboardViewModel, sessionIDsForFamily } from "./view-model.mjs"
import { aggregateCosts, buildSessionCostRows, formatTotal } from "./costs.mjs"
import { cacheAgentVisible, cacheTtlTimerEligible, clearDashboardTimer, syncDashboardTimer } from "./dashboard-timers.mjs"
import {
  aggregateUsage,
  buildUsageBreakdown,
  cacheTtlStatus,
  completeCacheHitRate,
  elapsedSince,
  formatElapsed,
  formatPercentage,
  formatPercentageChange,
  formatTokenCount,
  formatTokenTotal,
  formatTokenTotalWithUnit,
  sessionCacheStats,
} from "./usage.mjs"
import {
  goLimitRows,
  goLimitWorkspace,
  isGoSubscriptionModel,
  resolveUsageLimitsClient,
} from "./usage-limits.mjs"

const SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]

export function Dashboard(props) {
  const { context, location, sessionFamily, executingSessionIDs, executionResults, refreshSession, insertSkill } = props
  const [updateAvailable, setUpdateAvailable] = createSignal(null)
  void props.updateCheck?.then((available) => setUpdateAvailable(available), () => {})
  const sessionID = () => props.sessionID
  const updateClick = clickOnRelease(() => props.openReleases?.(), true)
  const sessionLocation = (id) => getSessionLocation(context.data.session.get(id), location)
  const colors = createMemo(() => getThemeColors(context.theme, context.themeMode))
  const currentSession = createMemo(() => context.data.session.get(sessionID()))
  const skillLocation = createMemo(() => currentSession()?.location ?? location)
  const agents = createMemo(() => context.data.location.agent.list(skillLocation()) ?? [])
  const registeredSkills = createMemo(() => context.data.location.skill.list(skillLocation()) ?? [])
  const visibleSkills = createMemo(() => {
    const agent = currentSession()?.agent === undefined
      ? agents()[0]
      : agents().find((entry) => entry.id === currentSession()?.agent)
    return getVisibleSkills(registeredSkills(), [
      ...(agent?.permissions ?? []),
      ...(currentSession()?.permissions ?? []),
    ])
  })
  const loadedSkillOrder = createMemo(() =>
    getLoadedSkillOrder(context.data.session.message.list(sessionID()) ?? []),
  )
  const loadedSkillIDs = createMemo(() => new Set(loadedSkillOrder()))
  const orderedSkills = createMemo(() => sortSkillsByLoadOrder(visibleSkills(), loadedSkillOrder()))
  const [skillsCollapsed, setSkillsCollapsed] = createSignal(true)
  const [sessionUsageCollapsed, setSessionUsageCollapsed] = createSignal(false)
  const [sessionTotalCollapsed, setSessionTotalCollapsed] = createSignal(false)
  const [cacheCollapsed, setCacheCollapsed] = createSignal(true)
  // shortcut: use 48 columns until the first resize reports the actual row width.
  const [cacheRowWidth, setCacheRowWidth] = createSignal(48)
  const displayedSkills = createMemo(() =>
    skillsForDisplay(orderedSkills(), loadedSkillIDs(), skillsCollapsed()),
  )
  const sessionIDs = createMemo(() => {
    const id = sessionID()
    return sessionIDsForFamily(id, sessionFamily(id))
  })
  // The host's cost() helper already rolls the whole family into the root
  // session, so rows and the family total read the raw per-session record instead.
  const ownCost = (id) => context.data.session.get(id)?.cost
  const modelsForSession = (id) => context.data.location.model.list(sessionLocation(id)) ?? []
  const providersForSession = (id) => context.data.location.provider.list(sessionLocation(id)) ?? []
  createEffect(() => {
    const locations = new Map(sessionIDs().map((id) => {
      const targetLocation = sessionLocation(id)
      return [locationKey(targetLocation), targetLocation]
    }))
    void Promise.all([...locations.values()].flatMap((targetLocation) => [
      context.data.location.skill.sync(targetLocation),
      context.data.location.agent.sync(targetLocation),
      context.data.location.model.sync(targetLocation),
      context.data.location.provider.sync(targetLocation),
    ])).catch(() => {})
  })
  const rows = createMemo(() => buildDashboardRows({
    sessionIDs: sessionIDs(),
    getSession: (id) => context.data.session.get(id),
    getCost: (id) => ownCost(id),
    getMessages: (id) => context.data.session.message.list(id),
    getModels: modelsForSession,
    getStatus: (id) => context.data.session.status(id),
    hasPendingQuestion: (id) =>
      (context.data.session.permission.list(id) ?? []).length > 0 ||
      (context.data.session.form.list(id, sessionLocation(id)) ?? []).length > 0,
    isExecuting: (id) => executingSessionIDs().has(id),
    getExecutionResult: (id) => executionResults().get(id),
    skillCatalog: registeredSkills(),
  }))
  const viewModel = createMemo(() => buildDashboardViewModel(
    rows(),
    orderedSkills(),
    loadedSkillIDs(),
    executionResults(),
  ))
  const mainRow = () => viewModel().mainRow
  const subagentRows = () => viewModel().subagentRows
  const subagentIDs = () => viewModel().subagentIDs
  const goModelSelected = createMemo(() => {
    const row = mainRow()
    return isGoSubscriptionModel(row?.modelRef, row?.modelInfo)
  })
  const goModelKey = createMemo(() => {
    const row = mainRow()
    return [
      row?.modelRef?.providerID,
      row?.modelRef?.id,
      row?.modelRef?.canonical,
      row?.modelInfo?.providerID,
      row?.modelInfo?.canonical,
    ].join("\u0000")
  })
  const [goLimitsCollapsed, setGoLimitsCollapsed] = createSignal(!goModelSelected())
  createEffect(() => {
    goModelKey()
    setGoLimitsCollapsed(!goModelSelected())
  })
  const cacheStatsBySession = createMemo(() => new Map<string, ReturnType<typeof sessionCacheStats>>(sessionIDs().map((id) => [
    id,
    sessionCacheStats(
      context.data.session.get(id),
      context.data.session.message.list(id),
    ),
  ])))
  const cacheRows = createMemo(() => {
    const rowBySessionID = viewModel().rowBySessionID
    return [mainRow(), ...subagentIDs().map((id) => rowBySessionID.get(id))]
      .filter(Boolean)
      .map((row) => row.sessionID)
  })
  const loadedVisibleSkillCount = () => viewModel().skillSummary.loadedCount
  const loadedVisibleSkillTokens = () => viewModel().skillSummary.loadedTokens
  const usage = createMemo(() => aggregateUsage(
    sessionIDs(),
    (id) => context.data.session.get(id),
    (id) => context.data.session.message.list(id),
    modelsForSession,
  ))
  const usageBreakdown = createMemo(() => usage() ? buildUsageBreakdown(usage()) : undefined)
  const hasCache = createMemo(() => Boolean(usage() || cacheRows().some(
    (id) => cacheStatsBySession().get(id)?.lastCall,
  )))
  const [now, setNow] = createSignal(Date.now())
  const displayedCacheRows = createMemo(() => cacheRows().filter((id) => cacheAgentVisible(
    viewModel().rowBySessionID.get(id)?.isMain === true,
    cacheStatsBySession().get(id)?.lastCall?.timestamp,
    now(),
    cacheCollapsed(),
  )))
  const cacheAge = (id) => elapsedSince(cacheStatsBySession().get(id)?.lastCall?.timestamp, now())
  const costs = createMemo(() =>
    aggregateCosts(sessionIDs(), (id) => ownCost(id)),
  )
  const subagentCosts = createMemo(() =>
    aggregateCosts(subagentRows().map((row) => row.sessionID), (id) => ownCost(id)),
  )
  const [spinnerFrame, setSpinnerFrame] = createSignal(0)
  let ttlTimer
  let spinnerTimer
  createEffect(() => {
    ttlTimer = syncDashboardTimer(
      ttlTimer,
      sessionID(),
      cacheTtlTimerEligible(
        displayedCacheRows().map((id) => cacheStatsBySession().get(id)?.lastCall?.timestamp).find(Number.isFinite),
      ),
      () => setNow(Date.now()),
      1_000,
    )
  })
  createEffect(() => {
    spinnerTimer = syncDashboardTimer(
      spinnerTimer,
      sessionID(),
      rows().some((row) => row.status === "working"),
      () => setSpinnerFrame((frame) => (frame + 1) % SPINNER_FRAMES.length),
      90,
    )
  })
  onCleanup(() => {
    clearDashboardTimer(spinnerTimer)
    clearDashboardTimer(ttlTimer)
  })
  const refreshFamily = async (id) => {
    if (!id) return
    await context.data.session.sync(id)
    const ids = sessionIDsForFamily(id, sessionFamily(id))
    await Promise.all(ids.map((familyID) => familyID === id
      ? refreshSession(familyID, { session: false })
      : refreshSession(familyID)))
  }
  createEffect(() => {
    const id = sessionID()
    if (id) void refreshFamily(id).catch(() => {})
  })
  // Go allowances are per workspace, not per session: the request only knows a
  // directory, so the displayed session's directory drives the poll.
  const [goLimits, setGoLimits] = createSignal<{ go?: unknown; workspace?: unknown } | undefined>()
  const goLimitDirectory = createMemo(() => sessionLocation(sessionID())?.directory)
  const goLimitMeterRows = createMemo(() => goLimitRows(goLimits()?.go, Date.now()))
  const goWorkspace = createMemo(() => goLimitWorkspace(goLimits()?.workspace))
  // Shared width of the percentage column: all three meters stay equally long.
  const goLimitTextWidth = createMemo(() =>
    goLimitMeterRows().reduce((width, row) => Math.max(width, row.text.length), 0),
  )
  createEffect(() => {
    const directory = goLimitDirectory()
    // `client.usage` is the deprecated alias; `client.experimental.usage` is current.
    // The resolver covers hosts that have not migrated off the old path yet.
    const client = resolveUsageLimitsClient(context.client)
    // The effect only runs when the directory changes: values from the previous
    // location must not be shown as current.
    setGoLimits(undefined)
    if (!directory || !client) return
    const load = async () => {
      const response = await client.limits({ location: { directory } })
      // A late response from another location must not overwrite the display.
      if (goLimitDirectory() !== directory) return
      setGoLimits(response?.data)
    }
    // Errors keep the last good payload instead of clearing the block.
    void load().catch(() => {})
    const timer = setInterval(() => { void load().catch(() => {}) }, 60_000)
    onCleanup(() => clearInterval(timer))
  })

  const openModelDetails = (model, modelRef, id) => {
    const provider = providersForSession(id).find((entry) => entry.id === modelRef.providerID)
    void context.ui.dialog.alert({
      title: "Model information",
      message: formatModelDetails(model, modelRef, provider),
    }).catch(() => {})
  }

  return (
    <box
      width="100%"
      flexDirection="column"
      // Keep one blank cell between the content and the host's overlaid sidebar scrollbar.
      paddingRight={1}
    >
      {updateAvailable() ? (
        <>
          <box
            width="100%"
            flexDirection="row"
            justifyContent="space-between"
            {...updateClick}
          >
            <box flexDirection="row">
              <text fg={colors().agentStatus.working}>↑</text>
              <text fg={colors().text.base}> </text>
              <text fg={colors().text.base} attributes={TextAttributes.UNDERLINE}>Update available</text>
            </box>
            <box flexDirection="row">
              <text fg={colors().text.base}>{updateAvailable().current}</text>
              <text fg={colors().text.muted}> → </text>
              <text fg={colors().text.base}>{updateAvailable().latest}</text>
            </box>
          </box>
          <text> </text>
        </>
      ) : null}
      <box width="100%" flexDirection="column">
        <CollapsibleHeader
          colors={colors}
          label="OpenCode Abo"
          collapsed={goLimitsCollapsed()}
          onToggle={() => setGoLimitsCollapsed((collapsed) => !collapsed)}
        />
        {!goLimitsCollapsed() ? (
          <>
            {goWorkspace() ? (
              <WorkspaceRow
                colors={colors}
                name={goWorkspace().name}
                url={goWorkspace().url}
                openUsageURL={props.openUsageURL}
              />
            ) : null}
            {goLimitMeterRows().length > 0 ? (
              <>
                <For each={goLimitMeterRows()}>
                  {(row) => <LimitMeterRow
                    colors={colors}
                    label={row.label}
                    percent={row.percent}
                    elapsed={row.elapsed}
                    limited={row.limited}
                    text={row.text}
                    textWidth={goLimitTextWidth()}
                  />}
                </For>
                {/* 2-cell label + 1-cell gap: the squares start at the meter column. */}
                <box width="100%" paddingLeft={3}>
                  <BarLegend items={[
                    { color: colors().contextFill.green, label: "<75%" },
                    { color: colors().contextFill.yellow, label: "<90%" },
                    { color: colors().contextFill.red, label: "≥90%" },
                  ]} colors={colors} />
                </box>
              </>
            ) : null}
            <text> </text>
          </>
        ) : null}
      </box>
      <SectionDivider colors={colors} label="Session Overview" />
      <CollapsibleHeader
        colors={colors}
        label="Session usage"
        summary={formatTotal(costs())}
        collapsed={sessionUsageCollapsed()}
        onToggle={() => setSessionUsageCollapsed((collapsed) => !collapsed)}
      />
      {!sessionUsageCollapsed() ? (
        <box width="100%" flexDirection="column" paddingLeft={2}>
          <For each={buildSessionCostRows(
            mainRow()?.cost,
            subagentCosts(),
            viewModel().subagentCount,
            usage()?.saved,
          )}>
            {(row) => <UsageStat
              colors={colors}
              label={row.label}
              value={row.value}
            />}
          </For>
        </box>
      ) : null}
      {usage() ? (
        <box width="100%" flexDirection="column">
          <text> </text>
          <CollapsibleHeader
            colors={colors}
            label="Session Total"
            summary={formatTokenTotalWithUnit(usageBreakdown().sessionTotal)}
            collapsed={sessionTotalCollapsed()}
            onToggle={() => setSessionTotalCollapsed((collapsed) => !collapsed)}
          />
          {!sessionTotalCollapsed() ? (
            <box width="100%" flexDirection="column" paddingLeft={2}>
              <TokenUsageBar segments={[
                { value: usageBreakdown().input.cacheHit, color: colors().usage.input.cacheHit },
                { value: usageBreakdown().input.cacheMiss, color: colors().usage.input.cacheMiss },
                { value: usageBreakdown().input.cacheWrite, color: colors().usage.input.cacheWrite },
              ]} />
              <UsageStat
                colors={colors}
                label="↓ Input"
                value={formatTokenTotalWithUnit(usageBreakdown().input.total)}
                labelColor={colors().text.base}
                valueColor={colors().text.base}
              />
              <box width="100%" flexDirection="column">
                {usageBreakdown().input.cacheHit !== undefined ? (
                  <UsageStat colors={colors} label="Cache Hit" markerColor={colors().usage.input.cacheHit} value={`${formatTokenTotal(usageBreakdown().input.cacheHit)} tok`} />
                ) : null}
                {usageBreakdown().input.cacheMiss !== undefined ? (
                  <UsageStat colors={colors} label="Cache Miss" markerColor={colors().usage.input.cacheMiss} value={`${formatTokenTotal(usageBreakdown().input.cacheMiss)} tok`} />
                ) : null}
                {usageBreakdown().input.cacheWrite !== undefined ? (
                  <UsageStat colors={colors} label="Cache Write" markerColor={colors().usage.input.cacheWrite} value={`${formatTokenTotal(usageBreakdown().input.cacheWrite)} tok`} />
                ) : null}
              </box>
              <TokenUsageBar segments={[
                { value: usageBreakdown().output.reasoning, color: colors().usage.output.reasoning },
                { value: usageBreakdown().output.response, color: colors().usage.output.response },
              ]} />
              <UsageStat
                colors={colors}
                label="↑ Output"
                value={formatTokenTotalWithUnit(usageBreakdown().output.total)}
                labelColor={colors().text.base}
                valueColor={colors().text.base}
              />
              <box width="100%" flexDirection="column">
                {usageBreakdown().output.reasoning !== undefined ? (
                  <UsageStat colors={colors} label="Reasoning" markerColor={colors().usage.output.reasoning} value={`${formatTokenTotal(usageBreakdown().output.reasoning)} tok`} />
                ) : null}
                {usageBreakdown().output.response !== undefined ? (
                  <UsageStat colors={colors} label="Response" markerColor={colors().usage.output.response} value={`${formatTokenTotal(usageBreakdown().output.response)} tok`} />
                ) : null}
              </box>
            </box>
          ) : null}
        </box>
      ) : null}
      {hasCache() ? (
        <box width="100%" flexDirection="column">
          <text> </text>
          <CollapsibleHeader
            colors={colors}
            label="Cache"
            summary={formatPercentage(completeCacheHitRate(usage()?.input, usage()?.cacheRead, usage()?.cacheWrite))}
            collapsed={cacheCollapsed()}
            onToggle={() => setCacheCollapsed((collapsed) => !collapsed)}
          />
          <box width="100%" flexDirection="column" paddingLeft={2}>
            <For each={displayedCacheRows()}>
              {(id) => {
                const row = () => viewModel().rowBySessionID.get(id)
                const stats = () => cacheStatsBySession().get(id)
                const age = () => cacheAge(id)
                const timestamp = () => stats()?.lastCall?.timestamp
                const label = () => row()?.isMain ? "◆ Mainagent" : `↳ ${row()?.label ?? id}`
                const rate = () => formatPercentage(stats()?.rate)
                return (
                  <box width="100%" flexDirection="column">
                    {row()?.isMain && subagentIDs().length === 0 ? null : (
                      <box
                        width="100%"
                        flexDirection="row"
                        onSizeChange={function () { setCacheRowWidth(this.width) }}
                      >
                        <text
                          flexBasis={0}
                          flexGrow={1}
                          flexShrink={1}
                          minWidth={0}
                          fg={colors().text.base}
                          wrapMode="none"
                        >
                          {truncateAgentTitle(label(), cacheRowWidth() - stringWidth(rate()) - 2)}
                        </text>
                        <text wrapMode="none" flexShrink={0}> </text>
                        <text fg={colors().text.muted} flexShrink={0} wrapMode="none">
                          {rate()}
                        </text>
                      </box>
                    )}
                    <box width="100%" flexDirection="row" justifyContent="space-between">
                      <box flexDirection="row">
                        <text fg={colors().text.muted}>Last Hit (</text>
                        <text fg={Number.isFinite(timestamp())
                          ? colors().cacheTTL[cacheTtlStatus(age())]
                          : colors().text.muted}>●</text>
                        <text fg={colors().text.muted}> {formatElapsed(age())})</text>
                      </box>
                      <box flexDirection="row">
                        <text fg={colors().text.muted}>{formatPercentageChange(stats()?.lastCall?.change)} </text>
                        <text fg={colors().text.muted}>{formatPercentage(stats()?.lastCall?.rate)}</text>
                      </box>
                    </box>
                  </box>
                )
              }}
            </For>
          </box>
        </box>
      ) : null}
      {hasCache() ? <text> </text> : null}
      {hasCache() ? <SectionDivider colors={colors} icon="◆" label="Mainagent" /> : null}
      {mainRow() ? <AgentEntry
        row={mainRow()}
        spinnerFrame={spinnerFrame()}
        spinnerFrames={SPINNER_FRAMES}
        colors={colors}
        onModelClick={openModelDetails}
        onSessionClick={(id) => context.ui.router.navigate({ type: "session", sessionID: id })}
      /> : null}
      {orderedSkills().length > 0 ? (
        <box width="100%" flexDirection="column" paddingLeft={2}>
          <CollapsibleHeader
            colors={colors}
            label="Skills"
            detail={` (${loadedVisibleSkillCount()}/${orderedSkills().length})`}
            summary={loadedVisibleSkillTokens() === undefined
              ? "—"
              : `~${formatTokenCount(loadedVisibleSkillTokens())} tok`}
            summaryColor={colors().text.muted}
            collapsed={skillsCollapsed()}
            onToggle={() => setSkillsCollapsed((collapsed) => !collapsed)}
          />
          <For each={displayedSkills()}>
            {(skill) => {
              const tokens = estimateSkillTokens(skill.content)
              const [nameWidth, setNameWidth] = createSignal(1)
              const skillClick = clickOnRelease(() => insertSkill(skill, sessionID(), skillLocation()), true)
              return (
                <box
                  width="100%"
                  flexDirection="row"
                  {...skillClick}
                >
                  <box width={2} flexShrink={0}>
                    <text fg={loadedSkillIDs().has(skill.id) ? colors().skills.loaded : colors().skills.unloaded}>
                      {loadedSkillIDs().has(skill.id) ? "●" : "○"}
                    </text>
                  </box>
                  <box
                    flexBasis={0}
                    flexGrow={1}
                    minWidth={0}
                    overflow="hidden"
                    onSizeChange={function () { setNameWidth(this.width) }}
                  >
                    <text
                      fg={loadedSkillIDs().has(skill.id) ? colors().skills.loaded : colors().skills.unloaded}
                      wrapMode="none"
                    >{truncateAgentTitle(skill.name || skill.id, nameWidth())}</text>
                  </box>
                  <text fg={colors().text.muted} flexShrink={0} wrapMode="none">
                    {` ${tokens === undefined ? "— tok" : `~${formatTokenCount(tokens)} tok`}`}
                  </text>
                </box>
              )
            }}
          </For>
        </box>
      ) : null}
      {subagentIDs().length > 0 ? (
        <box width="100%" flexDirection="column">
          {mainRow() ? <text> </text> : null}
          {mainRow() ? <SectionDivider colors={colors} icon="↳" label={`Subagents (${subagentIDs().length})`} /> : null}
          <For each={subagentIDs()}>
            {(id) => {
              const row = createMemo(() => viewModel().rowBySessionID.get(id))
              return row() ? <AgentEntry
                  row={row()}
                  spinnerFrame={spinnerFrame()}
                  spinnerFrames={SPINNER_FRAMES}
                  colors={colors}
                  onModelClick={openModelDetails}
                  onSessionClick={(sessionID) => context.ui.router.navigate({ type: "session", sessionID })}
                /> : null
            }}
          </For>
        </box>
      ) : null}
    </box>
  )
}
