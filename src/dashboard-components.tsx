import { TextAttributes } from "@opentui/core"
import { createMemo, createSignal, For } from "solid-js"
import stringWidth from "string-width"
import { formatLoadedSkillNames } from "./skills.mjs"
import { truncateAgentTitle } from "./agents.mjs"
import { contextFillColor } from "./theme.mjs"
import { usageBarWidths } from "./usage.mjs"
import { limitBarColor, limitMeterRuns } from "./usage-limits.mjs"

const statusIcons = { question: "?", complete: "✓", aborted: "●", error: "×", idle: "●" }

export function clickOnRelease(callback, stopPropagation = false) {
  let armed = false
  return {
    onMouseDown(event) {
      if (stopPropagation) event.stopPropagation()
      armed = event.button === 0
    },
    onMouseDrag() {
      armed = false
    },
    onMouseUp(event) {
      if (stopPropagation) event.stopPropagation()
      const click = armed && event.button === 0
      armed = false
      if (click) callback(event)
    },
  }
}

export function BarLegend(props) {
  return (
    <box width="100%" flexDirection="row" flexWrap="wrap">
      <For each={props.items}>
        {(item) => (
          <box flexDirection="row">
            <text fg={item.color}>■</text>
            <text fg={props.colors().text.muted}> {item.label} </text>
          </box>
        )}
      </For>
    </box>
  )
}

export function UsageStat(props) {
  return (
    <box width="100%" flexDirection="row" justifyContent="space-between">
      <box flexDirection="row">
        {props.markerColor ? <text fg={props.markerColor}>■ </text> : null}
        <text fg={props.labelColor ?? props.colors().text.muted}>{props.label}</text>
      </box>
      <text fg={props.valueColor ?? props.colors().text.muted} wrapMode="none">{props.value}</text>
    </box>
  )
}

export function CollapsibleHeader(props) {
  const toggleClick = clickOnRelease(props.onToggle, true)
  return (
    <box
      width="100%"
      flexDirection="row"
      justifyContent="space-between"
      {...toggleClick}
    >
      <box flexDirection="row" flexBasis={0} flexGrow={1} minWidth={0} overflow="hidden">
        <text fg={props.colors().text.muted}>{props.collapsed ? "▸ " : "▾ "}</text>
        <text
          fg={props.colors().text.base}
          wrapMode="none"
        >{props.label}</text>
        {props.detail ? <text fg={props.colors().text.muted} wrapMode="none">{props.detail}</text> : null}
      </box>
      {props.summary !== undefined ? (
        <text fg={props.summaryColor ?? props.colors().text.base} flexShrink={0} wrapMode="none">
          {props.summary}
        </text>
      ) : null}
    </box>
  )
}

export function TokenUsageBar(props) {
  const [width, setWidth] = createSignal(0)
  const widths = createMemo(() => usageBarWidths(
    props.segments.map((segment) => segment.value),
    width(),
  ))
  return (
    <box
      width="100%"
      height={1}
      flexDirection="row"
      overflow="hidden"
      onSizeChange={function () { setWidth(this.width) }}
    >
      <For each={widths()}>
        {(segmentWidth, index) => (
          <box width={segmentWidth} minWidth={0} height={1} overflow="hidden">
            <text fg={props.segments[index()].color} attributes={props.segments[index()].attributes} wrapMode="none">{"━".repeat(segmentWidth)}</text>
          </box>
        )}
      </For>
    </box>
  )
}

// Go allowance meter: usage fills from the left, one dot marks how far the
// window's time has progressed, and the remainder stays dimmed. The marker is
// neutral-colored so it reads against every fill color. Colors are read inside
// the JSX so a theme change recolors existing runs.
export function LimitMeter(props) {
  const [width, setWidth] = createSignal(0)
  const runs = createMemo(() => limitMeterRuns(props.percent, props.elapsed, width()))
  const runColor = (kind) => {
    if (kind === "tick") return props.colors().text.base
    if (kind === "fill") return limitBarColor(props.percent, props.limited, props.colors())
    return props.colors().text.faint
  }
  return (
    <box
      width="100%"
      height={1}
      flexDirection="row"
      overflow="hidden"
      onSizeChange={function () { setWidth(this.width) }}
    >
      <For each={runs() ?? []}>
        {(run) => (
          <text
            fg={runColor(run.kind)}
            attributes={run.kind === "unused" ? TextAttributes.DIM : undefined}
            wrapMode="none"
          >{(run.kind === "tick" ? "•" : "━").repeat(run.width)}</text>
        )}
      </For>
    </box>
  )
}

export function LimitMeterRow(props) {
  const colors = () => props.colors()
  return (
    <box width="100%" flexDirection="row">
      <box width={2} flexShrink={0}>
        <text fg={colors().text.muted} wrapMode="none">{props.label}</text>
      </box>
      <text fg={colors().text.muted} flexShrink={0}> </text>
      <box flexBasis={0} flexGrow={1} minWidth={0}>
        <LimitMeter
          percent={props.percent}
          elapsed={props.elapsed}
          limited={props.limited}
          colors={colors}
        />
      </box>
      <text fg={colors().text.muted} flexShrink={0}> </text>
      <text fg={colors().text.muted} flexShrink={0} wrapMode="none">{props.text.padStart(props.textWidth)}</text>
    </box>
  )
}

const workspaceLabel = "Workspace:"
const workspaceLabelWidth = stringWidth(workspaceLabel)

export function WorkspaceRow(props) {
  const colors = () => props.colors()
  const [nameWidth, setNameWidth] = createSignal(0)
  const hasURL = () => typeof props.url === "string" && props.url.length > 0
  const openClick = clickOnRelease(() => props.openUsageURL?.(props.url), true)
  return (
    <box
      width="100%"
      flexDirection="row"
      justifyContent="space-between"
      onSizeChange={function () { setNameWidth(this.width) }}
    >
      <text fg={colors().text.muted} flexShrink={0} wrapMode="none">{workspaceLabel}</text>
      <text
        fg={colors().text.muted}
        wrapMode="none"
        flexShrink={1}
        attributes={hasURL() ? TextAttributes.UNDERLINE : TextAttributes.NONE}
        {...(hasURL() ? openClick : {})}
      >{truncateAgentTitle(props.name, nameWidth() - workspaceLabelWidth - 1)}</text>
    </box>
  )
}

export function SectionDivider(props) {
  const [width, setWidth] = createSignal(0)
  const contentWidth = () => (props.icon?.length ? props.icon.length + 1 : 0) + (props.label?.length ?? 0)
  const hasLabel = () => width() >= contentWidth() + 2
  const labelWidth = () => hasLabel() ? contentWidth() + 2 : 0
  const leftWidth = () => Math.max(0, Math.floor((width() - labelWidth()) / 2))
  const rightWidth = () => Math.max(0, width() - leftWidth() - labelWidth())
  return (
    <box
      width="100%"
      height={1}
      flexDirection="row"
      justifyContent="center"
      overflow="hidden"
      onSizeChange={function () { setWidth(this.width) }}
    >
      <text fg={props.colors().text.faint} attributes={TextAttributes.DIM} wrapMode="none">{"─".repeat(leftWidth())}</text>
      {hasLabel() ? (
        <>
          <text fg={props.colors().text.faint} attributes={TextAttributes.DIM} wrapMode="none"> </text>
          {props.icon ? <text fg={props.colors().text.faint} attributes={TextAttributes.DIM} wrapMode="none">{props.icon}</text> : null}
          {props.icon ? <text fg={props.colors().text.faint} attributes={TextAttributes.DIM} wrapMode="none"> </text> : null}
          <text fg={props.colors().text.faint} attributes={TextAttributes.DIM} wrapMode="none">{props.label}</text>
          <text fg={props.colors().text.faint} attributes={TextAttributes.DIM} wrapMode="none"> </text>
        </>
      ) : null}
      <text fg={props.colors().text.faint} attributes={TextAttributes.DIM} wrapMode="none">{"─".repeat(rightWidth())}</text>
    </box>
  )
}

export function AgentEntry(props) {
  const row = () => props.row
  const colors = () => props.colors()
  const [titleWidth, setTitleWidth] = createSignal(1)
  const contextFill = () => row().contextPercentage
  const contextBarFill = () => Math.min(100, Math.max(0, contextFill() ?? 0))
  const contextColor = () => contextFillColor(contextFill(), colors())
  const sessionClick = clickOnRelease(() => {
    if (!row().isMain) props.onSessionClick(row().sessionID)
  })
  const modelClick = clickOnRelease(() => {
    if (row().modelRef) props.onModelClick(row().modelInfo, row().modelRef, row().sessionID)
  }, true)
  return (
    <box
      width="100%"
      flexDirection="column"
      {...sessionClick}
    >
      <box width="100%" flexDirection="row" justifyContent="space-between">
        <box flexDirection="row" flexBasis={0} flexGrow={1} minWidth={0}>
          <box width={2} flexShrink={0}>
            <text fg={colors().agentStatus[row().status]}>
              {row().status === "working" ? props.spinnerFrames[props.spinnerFrame] : statusIcons[row().status]}
            </text>
          </box>
          <box
            flexBasis={0}
            flexGrow={1}
            minWidth={0}
            overflow="hidden"
            onSizeChange={function () { setTitleWidth(this.width) }}
          >
            <text
              fg={colors().text.base}
              wrapMode="none"
            >
              {truncateAgentTitle(row().label, titleWidth() - 1)}
            </text>
          </box>
        </box>
        <text fg={row().cost === "unavailable" ? colors().text.muted : colors().cost} flexShrink={0}>{row().cost}</text>
      </box>
      <box width="100%" flexDirection="row" justifyContent="space-between" paddingLeft={2}>
        <text fg={colors().text.muted} flexShrink={0}>Model:</text>
        <text
          fg={colors().text.muted}
          wrapMode="none"
          attributes={row().modelRef ? TextAttributes.UNDERLINE : TextAttributes.NONE}
          {...modelClick}
        >{row().modelName}</text>
      </box>
      <box width="100%" flexDirection="row" justifyContent="space-between" paddingLeft={2}>
        {row().contextPercentage !== undefined ? (
          <>
            <text fg={colors().text.muted}>Context: {row().contextPercentage.toFixed(1)}%</text>
            <text fg={colors().text.muted}>{row().context}</text>
          </>
        ) : (
          <text fg={colors().text.muted}>Context: unavailable</text>
        )}
      </box>
      {!row().isMain && row().loadedSkillOrder.length > 0 ? (
        <box
          width="100%"
          paddingLeft={2}
          onMouseDown={(event) => event.stopPropagation()}
          onMouseUp={(event) => event.stopPropagation()}
        >
          <text fg={colors().text.muted} wrapMode="char">
            Skills: {formatLoadedSkillNames(row().loadedSkillOrder, row().skillCatalog)}
          </text>
        </box>
      ) : null}
      {row().isMain && contextFill() !== undefined ? (
        <box width="100%" flexDirection="column" paddingLeft={2}>
          <TokenUsageBar segments={[
            { value: contextBarFill(), color: contextColor() },
            { value: 100 - contextBarFill(), color: colors().text.faint, attributes: TextAttributes.DIM },
          ]} />
          <BarLegend items={[
            { color: colors().contextFill.green, label: "<30%" },
            { color: colors().contextFill.yellow, label: "<50%" },
            { color: colors().contextFill.orange, label: "<70%" },
            { color: colors().contextFill.red, label: "≥70%" },
          ]} colors={props.colors} />
        </box>
      ) : null}
    </box>
  )
}
