import { fromHtml } from "hast-util-from-html"
import { visit } from "unist-util-visit"
import { parse } from "yaml"
import { z } from "zod"
import type { Paragraph, Root } from "mdast"

// SVG coordinates. The article scales both figures to its reading width.
const width = 460

async function timeline(source: string, id: string) {
  const { createMermaid } = await import("@mermaid-js/mermaid-base")
  const { gantt } = await import("@mermaid-js/diagram-gantt")
  const mermaid = createMermaid({ diagrams: [gantt] })
  const { svg } = await mermaid.render(id, source, {
    availableWidth: width,
    config: {
      gantt: {
        useMaxWidth: false,
        barHeight: 30,
        barGap: 10,
        leftPadding: 80,
        rightPadding: 10,
        topPadding: 55,
        gridLineStartPadding: 50,
        fontSize: 16,
        sectionFontSize: 16,
      },
    },
  })
  return { svg }
}

const timings = z
  .strictObject({
    stages: z.array(z.string().min(1)).nonempty(),
    seconds: z.record(z.string(), z.array(z.int().nonnegative().nullable())),
  })
  .refine(
    ({ stages, seconds }) =>
      Object.keys(seconds).length > 0 &&
      Object.values(seconds).every((row) => row.length === stages.length),
    "Supply a duration or null for each stage"
  )

function elapsed(seconds: number) {
  return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, "0")}s`
}

async function bars(source: string) {
  const { stages, seconds } = timings.parse(parse(source))
  const rows = Object.entries(seconds)
  const { init } = await import("echarts")
  const chart = init(null, null, {
    renderer: "svg",
    ssr: true,
    width,
    height: 44 + stages.length * (25 * rows.length + 20),
  })
  const textStyle = {
    color: "var(--ink)",
    fontSize: 17,
    fontFamily: "var(--font-sans-family)",
  }
  try {
    chart.setOption({
      animation: false,
      color: ["var(--ink-soft)", "var(--persimmon-text)", "var(--indigo-text)"],
      legend: {
        top: 0,
        selectedMode: false,
        itemWidth: 13,
        itemHeight: 13,
        itemGap: 24,
        textStyle,
      },
      grid: { top: 44, bottom: 0, left: 100, right: 92 },
      xAxis: { type: "value", show: false, max: "dataMax" },
      yAxis: {
        type: "category",
        inverse: true,
        data: stages,
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: textStyle,
      },
      series: rows.map(([name, data]) => ({
        name,
        data,
        type: "bar",
        silent: true,
        barWidth: 19,
        itemStyle: { borderRadius: 3 },
        label: {
          ...textStyle,
          show: true,
          position: "right",
          formatter: ({ value }: { value: number }) => elapsed(value),
        },
      })),
    })
    const label = rows
      .map(([name, data]) =>
        [
          name,
          ...data.map(
            (value, i) =>
              stages[i] +
              " " +
              (value === null ? "unavailable" : elapsed(value))
          ),
        ].join(", ")
      )
      .join(". ")
    return { svg: chart.renderToSVGString(), label }
  } finally {
    chart.dispose()
  }
}

type Plot = { svg: string; label?: string }
const renderers = new Map<
  string,
  (source: string, id: string) => Promise<Plot>
>([
  ["mermaid", timeline],
  ["echarts", bars],
])

// Index captions only. The MDX compiler visits its own tree to emit inline SVG.
export function chartCaptions(tree: Root) {
  visit(tree, "code", (node) => {
    if (renderers.has(node.lang ?? "")) node.value = node.meta ?? ""
  })
}

function figure({ svg: markup, label }: Plot, caption: string): Paragraph {
  const [svg] = fromHtml(markup, { fragment: true }).children
  if (svg?.type !== "element" || svg.tagName !== "svg")
    throw new Error("Expected SVG")
  // Static plots don't need ECharts' hover rules.
  svg.children = svg.children.filter(
    (child) => child.type !== "element" || child.tagName !== "style"
  )
  svg.properties.role = "img"
  svg.properties.ariaLabel = label ?? caption
  return {
    type: "paragraph",
    children: [],
    data: {
      hName: "figure",
      hProperties: { className: ["article-chart"] },
      hChildren: [
        svg,
        {
          type: "element",
          tagName: "figcaption",
          properties: {},
          children: [{ type: "text", value: caption }],
        },
      ],
    },
  }
}

export function remarkCharts() {
  return async (tree: Root) => {
    const pending: Promise<void>[] = []
    visit(tree, "code", (node, index, parent) => {
      const render = renderers.get(node.lang ?? "")
      if (!render || !parent || index === undefined) return
      const caption = node.meta?.trim()
      if (!caption) throw new Error(`Missing caption for ${node.lang} chart`)
      const plot = render(node.value, `plot-${pending.length}`)
      pending.push(
        plot.then((result) => {
          parent.children[index] = figure(result, caption)
        })
      )
    })
    await Promise.all(pending)
  }
}
