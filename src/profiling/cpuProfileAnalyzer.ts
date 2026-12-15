export interface CpuProfileCallFrame {
  functionName: string;
  scriptId?: string;
  url: string;
  lineNumber: number;
  columnNumber?: number;
}

export interface CpuProfileNode {
  id: number;
  callFrame: CpuProfileCallFrame;
  hitCount?: number;
  children?: number[];
}

export interface RawCpuProfile {
  nodes: CpuProfileNode[];
  startTime: number;
  endTime: number;
  samples?: number[];
  timeDeltas?: number[];
}

export interface FunctionCpuMetric {
  functionName: string;
  url: string;
  lineNumber: number;
  category: "application" | "dependencies" | "nodeRuntime" | "gc" | "idle";
  selfTimeMs: number;
  selfPercent: number;
  totalTimeMs: number;
  totalPercent: number;
}

export interface CallStackSummary {
  selfTimeMs: number;
  selfPercent: number;
  frames: string[];
}

export interface CpuProfileAnalysis {
  fileName: string;
  samplingDurationMs: number;
  totalSampledTimeMs: number;
  totalSamples: number;
  activeTimeMs: number;
  categories: Record<
    "application" | "dependencies" | "nodeRuntime" | "gc" | "idle",
    { timeMs: number; percent: number }
  >;
  loggingCost: {
    timeMs: number;
    percentOfTotal: number;
    percentOfActive: number;
    matchedFunctions: string[];
  };
  httpSocketCost: {
    timeMs: number;
    percentOfTotal: number;
    percentOfActive: number;
  };
  topBySelfTime: FunctionCpuMetric[];
  topByTotalTime: FunctionCpuMetric[];
  topCallStacks: CallStackSummary[];
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function classifyFrame(
  frame: CpuProfileCallFrame,
): FunctionCpuMetric["category"] {
  const name = frame.functionName;
  const url = frame.url || "";
  if (name === "(idle)") return "idle";
  if (name === "(garbage collector)") return "gc";
  if (url.includes("node_modules")) return "dependencies";
  if (
    (url.includes("/app/dist/") ||
      url.includes("/src/") ||
      url.includes("\\src\\")) &&
    !url.includes("node_modules")
  ) {
    return "application";
  }
  return "nodeRuntime";
}

function isLoggingFrame(frame: CpuProfileCallFrame): boolean {
  const url = (frame.url || "").toLowerCase();
  return (
    url.includes("pino") ||
    url.includes("sonic-boom") ||
    url.includes("shared/logger") ||
    url.includes("shared\\logger")
  );
}

function isHttpSocketFrame(frame: CpuProfileCallFrame): boolean {
  const name = frame.functionName || "";
  const url = (frame.url || "").toLowerCase();
  return (
    url.includes("node:_http_") ||
    url.includes("node:net") ||
    name.includes("Socket._write")
  );
}

function frameKey(frame: CpuProfileCallFrame): string {
  return `${frame.functionName || "(anonymous)"}|${frame.url || ""}|${frame.lineNumber}`;
}

export function analyzeCpuProfile(
  fileName: string,
  profile: RawCpuProfile,
): CpuProfileAnalysis {
  const nodesById = new Map<number, CpuProfileNode>();
  const parentById = new Map<number, number>();
  for (const node of profile.nodes) {
    nodesById.set(node.id, node);
    for (const childId of node.children ?? []) {
      parentById.set(childId, node.id);
    }
  }

  const samples = profile.samples ?? [];
  const deltas = profile.timeDeltas ?? [];
  const samplingDurationMs = round2(
    Math.max(0, (profile.endTime - profile.startTime) / 1000),
  );
  const fallbackDeltaUs =
    samples.length > 0
      ? Math.max(0, profile.endTime - profile.startTime) / samples.length
      : 0;

  let totalTimeUs = 0;
  const selfTimeUsByKey = new Map<
    string,
    {
      frame: CpuProfileCallFrame;
      category: FunctionCpuMetric["category"];
      timeUs: number;
    }
  >();
  const totalTimeUsByKey = new Map<
    string,
    {
      frame: CpuProfileCallFrame;
      category: FunctionCpuMetric["category"];
      timeUs: number;
    }
  >();
  const categoryTimeUs: Record<FunctionCpuMetric["category"], number> = {
    application: 0,
    dependencies: 0,
    nodeRuntime: 0,
    gc: 0,
    idle: 0,
  };
  const stackTimeUs = new Map<string, { frames: string[]; timeUs: number }>();
  let loggingTimeUs = 0;
  let httpSocketTimeUs = 0;
  const matchedLoggingFunctions = new Set<string>();

  for (let i = 0; i < samples.length; i += 1) {
    const sampleId = samples[i];
    const deltaUs =
      i < deltas.length && Number.isFinite(deltas[i])
        ? deltas[i]
        : fallbackDeltaUs;
    totalTimeUs += deltaUs;

    const leaf = nodesById.get(sampleId);
    if (!leaf) continue;

    const category = classifyFrame(leaf.callFrame);
    categoryTimeUs[category] += deltaUs;

    const leafKey = frameKey(leaf.callFrame);
    const existingSelf = selfTimeUsByKey.get(leafKey);
    if (existingSelf) {
      existingSelf.timeUs += deltaUs;
    } else {
      selfTimeUsByKey.set(leafKey, {
        frame: leaf.callFrame,
        category,
        timeUs: deltaUs,
      });
    }

    const seenInStack = new Set<string>();
    const stackFrames: string[] = [];
    let loggingHit = false;
    let httpSocketHit = false;
    let cursor: number | undefined = sampleId;
    while (cursor !== undefined) {
      const node = nodesById.get(cursor);
      if (!node) break;
      const name = node.callFrame.functionName || "(anonymous)";
      if (name !== "(root)") {
        const key = frameKey(node.callFrame);
        if (!seenInStack.has(key)) {
          seenInStack.add(key);
          const existingTotal = totalTimeUsByKey.get(key);
          if (existingTotal) {
            existingTotal.timeUs += deltaUs;
          } else {
            totalTimeUsByKey.set(key, {
              frame: node.callFrame,
              category: classifyFrame(node.callFrame),
              timeUs: deltaUs,
            });
          }
        }
        if (isLoggingFrame(node.callFrame)) {
          loggingHit = true;
          matchedLoggingFunctions.add(
            `${name} (${node.callFrame.url || "native"}:${node.callFrame.lineNumber})`,
          );
        }
        if (isHttpSocketFrame(node.callFrame)) {
          httpSocketHit = true;
        }
        stackFrames.push(
          `${name} (${node.callFrame.url || "native"}:${node.callFrame.lineNumber})`,
        );
      }
      cursor = parentById.get(cursor);
    }

    if (loggingHit && category !== "idle") {
      loggingTimeUs += deltaUs;
    }
    if (httpSocketHit && !loggingHit && category !== "idle") {
      httpSocketTimeUs += deltaUs;
    }

    if (category !== "idle" && stackFrames.length > 0) {
      const ordered = stackFrames.reverse();
      const stackKey = ordered.join(" -> ");
      const existingStack = stackTimeUs.get(stackKey);
      if (existingStack) {
        existingStack.timeUs += deltaUs;
      } else {
        stackTimeUs.set(stackKey, { frames: ordered, timeUs: deltaUs });
      }
    }
  }

  const totalSampledTimeMs = round2(totalTimeUs / 1000);
  const activeTimeUs = Math.max(0, totalTimeUs - categoryTimeUs.idle);
  const activeTimeMs = round2(activeTimeUs / 1000);
  const pct = (part: number, whole: number): number =>
    whole > 0 ? round2((part / whole) * 100) : 0;

  const toMetric = (
    key: string,
    entry: {
      frame: CpuProfileCallFrame;
      category: FunctionCpuMetric["category"];
    },
  ): FunctionCpuMetric => {
    const selfUs = selfTimeUsByKey.get(key)?.timeUs ?? 0;
    const totalUs = totalTimeUsByKey.get(key)?.timeUs ?? 0;
    return {
      functionName: entry.frame.functionName || "(anonymous)",
      url: entry.frame.url || "native",
      lineNumber: entry.frame.lineNumber,
      category: entry.category,
      selfTimeMs: round2(selfUs / 1000),
      selfPercent: pct(selfUs, totalTimeUs),
      totalTimeMs: round2(totalUs / 1000),
      totalPercent: pct(totalUs, totalTimeUs),
    };
  };

  const topBySelfTime = [...selfTimeUsByKey.entries()]
    .filter(([, entry]) => entry.category !== "idle")
    .sort((a, b) => b[1].timeUs - a[1].timeUs)
    .slice(0, 15)
    .map(([key, entry]) => toMetric(key, entry));

  const topByTotalTime = [...totalTimeUsByKey.entries()]
    .filter(([, entry]) => entry.category !== "idle")
    .sort((a, b) => b[1].timeUs - a[1].timeUs)
    .slice(0, 15)
    .map(([key, entry]) => toMetric(key, entry));

  const topCallStacks = [...stackTimeUs.values()]
    .sort((a, b) => b.timeUs - a.timeUs)
    .slice(0, 8)
    .map((entry) => ({
      selfTimeMs: round2(entry.timeUs / 1000),
      selfPercent: pct(entry.timeUs, totalTimeUs),
      frames: entry.frames,
    }));

  return {
    fileName,
    samplingDurationMs,
    totalSampledTimeMs,
    totalSamples: samples.length,
    activeTimeMs,
    categories: {
      application: {
        timeMs: round2(categoryTimeUs.application / 1000),
        percent: pct(categoryTimeUs.application, totalTimeUs),
      },
      dependencies: {
        timeMs: round2(categoryTimeUs.dependencies / 1000),
        percent: pct(categoryTimeUs.dependencies, totalTimeUs),
      },
      nodeRuntime: {
        timeMs: round2(categoryTimeUs.nodeRuntime / 1000),
        percent: pct(categoryTimeUs.nodeRuntime, totalTimeUs),
      },
      gc: {
        timeMs: round2(categoryTimeUs.gc / 1000),
        percent: pct(categoryTimeUs.gc, totalTimeUs),
      },
      idle: {
        timeMs: round2(categoryTimeUs.idle / 1000),
        percent: pct(categoryTimeUs.idle, totalTimeUs),
      },
    },
    loggingCost: {
      timeMs: round2(loggingTimeUs / 1000),
      percentOfTotal: pct(loggingTimeUs, totalTimeUs),
      percentOfActive: pct(loggingTimeUs, activeTimeUs),
      matchedFunctions: [...matchedLoggingFunctions].slice(0, 15),
    },
    httpSocketCost: {
      timeMs: round2(httpSocketTimeUs / 1000),
      percentOfTotal: pct(httpSocketTimeUs, totalTimeUs),
      percentOfActive: pct(httpSocketTimeUs, activeTimeUs),
    },
    topBySelfTime,
    topByTotalTime,
    topCallStacks,
  };
}

export function renderCpuAnalysisMarkdown(
  analyses: CpuProfileAnalysis[],
): string {
  if (analyses.length === 0) {
    return "# CPU Profile Analysis\n\nNo `.cpuprofile` files were found for this run.\n";
  }

  const lines: string[] = ["# CPU Profile Analysis", ""];

  for (const analysis of analyses) {
    lines.push(`## Profile: \`${analysis.fileName}\``, "");
    lines.push(
      `- **Sampling duration:** ${analysis.samplingDurationMs.toFixed(2)} ms`,
      `- **Total sampled CPU time:** ${analysis.totalSampledTimeMs.toFixed(2)} ms (${analysis.totalSamples} samples)`,
      `- **Active (non-idle) CPU time:** ${analysis.activeTimeMs.toFixed(2)} ms`,
      `- **Breakdown:** application ${analysis.categories.application.timeMs.toFixed(2)} ms (${analysis.categories.application.percent}%), dependencies ${analysis.categories.dependencies.timeMs.toFixed(2)} ms (${analysis.categories.dependencies.percent}%), Node runtime/native ${analysis.categories.nodeRuntime.timeMs.toFixed(2)} ms (${analysis.categories.nodeRuntime.percent}%), GC ${analysis.categories.gc.timeMs.toFixed(2)} ms (${analysis.categories.gc.percent}%), idle ${analysis.categories.idle.timeMs.toFixed(2)} ms (${analysis.categories.idle.percent}%).`,
      `- **Logging cost (\`pino\` / \`sonic-boom\` / \`shared/logger\` stacks only, excluding HTTP sockets):** ${analysis.loggingCost.timeMs.toFixed(2)} ms (${analysis.loggingCost.percentOfTotal}% of total sampled time, ${analysis.loggingCost.percentOfActive}% of active CPU time).`,
      `- **HTTP socket I/O cost (\`node:_http_*\` / \`node:net\` / \`Socket._write*\`, excluding logging):** ${analysis.httpSocketCost.timeMs.toFixed(2)} ms (${analysis.httpSocketCost.percentOfTotal}% of total sampled time, ${analysis.httpSocketCost.percentOfActive}% of active CPU time).`,
      "",
    );

    if (analysis.topBySelfTime.length > 0) {
      lines.push(
        "### Top functions by self time (non-idle)",
        "",
        "| Function | Category | Self (ms) | Self (%) | Total (ms) | Total (%) | Location |",
        "| --- | --- | ---: | ---: | ---: | ---: | --- |",
        ...analysis.topBySelfTime.map(
          (fn) =>
            `| \`${fn.functionName}\` | ${fn.category} | ${fn.selfTimeMs.toFixed(2)} | ${fn.selfPercent.toFixed(2)}% | ${fn.totalTimeMs.toFixed(2)} | ${fn.totalPercent.toFixed(2)}% | \`${fn.url}:${fn.lineNumber}\` |`,
        ),
        "",
      );
    }

    if (analysis.topByTotalTime.length > 0) {
      lines.push(
        "### Top functions by total (inclusive) time (non-idle)",
        "",
        "| Function | Category | Total (ms) | Total (%) | Self (ms) | Location |",
        "| --- | --- | ---: | ---: | ---: | --- |",
        ...analysis.topByTotalTime.map(
          (fn) =>
            `| \`${fn.functionName}\` | ${fn.category} | ${fn.totalTimeMs.toFixed(2)} | ${fn.totalPercent.toFixed(2)}% | ${fn.selfTimeMs.toFixed(2)} | \`${fn.url}:${fn.lineNumber}\` |`,
        ),
        "",
      );
    }

    if (analysis.topCallStacks.length > 0) {
      lines.push("### Top non-idle call stacks", "");
      for (const stack of analysis.topCallStacks) {
        lines.push(
          `- **${stack.selfTimeMs.toFixed(2)} ms (${stack.selfPercent.toFixed(2)}%):** \`${stack.frames.slice(-5).join(" -> ")}\``,
        );
      }
      lines.push("");
    }
  }

  return `${lines.join("\n")}\n`;
}
