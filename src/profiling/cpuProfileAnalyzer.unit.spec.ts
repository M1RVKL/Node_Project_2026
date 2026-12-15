import { describe, expect, it } from "vitest";
import {
  analyzeCpuProfile,
  renderCpuAnalysisMarkdown,
  type RawCpuProfile,
} from "./cpuProfileAnalyzer.js";

describe("analyzeCpuProfile", () => {
  it("computes self time, total time, categories, and separates logging from HTTP socket I/O", () => {
    const profile: RawCpuProfile = {
      startTime: 0,
      endTime: 12_000,
      nodes: [
        {
          id: 1,
          callFrame: { functionName: "(root)", url: "", lineNumber: -1 },
          children: [2, 3, 4, 6],
        },
        {
          id: 2,
          callFrame: { functionName: "(idle)", url: "", lineNumber: -1 },
        },
        {
          id: 3,
          callFrame: {
            functionName: "getBracket",
            url: "file:///app/dist/bracket/bracket.service.js",
            lineNumber: 75,
          },
          children: [5],
        },
        {
          id: 4,
          callFrame: {
            functionName: "(garbage collector)",
            url: "",
            lineNumber: -1,
          },
        },
        {
          id: 5,
          callFrame: {
            functionName: "actualWrite",
            url: "file:///app/node_modules/sonic-boom/index.js",
            lineNumber: 635,
          },
          children: [8],
        },
        {
          id: 6,
          callFrame: {
            functionName: "Socket._writev",
            url: "node:net",
            lineNumber: 972,
          },
          children: [7],
        },
        {
          id: 7,
          callFrame: {
            functionName: "writev",
            url: "",
            lineNumber: -1,
          },
        },
        {
          id: 8,
          callFrame: {
            functionName: "writeString",
            url: "",
            lineNumber: -1,
          },
        },
      ],
      samples: [2, 3, 8, 4, 7],
      timeDeltas: [4_000, 2_000, 3_000, 1_000, 2_000],
    };

    const result = analyzeCpuProfile("server.cpuprofile", profile);

    expect(result.samplingDurationMs).toBe(12);
    expect(result.totalSampledTimeMs).toBe(12);
    expect(result.totalSamples).toBe(5);
    expect(result.activeTimeMs).toBe(8);
    expect(result.categories.idle.timeMs).toBe(4);
    expect(result.categories.application.timeMs).toBe(2);
    expect(result.categories.gc.timeMs).toBe(1);
    expect(result.loggingCost.timeMs).toBe(3);
    expect(result.loggingCost.percentOfActive).toBe(37.5);
    expect(result.httpSocketCost.timeMs).toBe(2);
    expect(result.httpSocketCost.percentOfActive).toBe(25);
    expect(result.topBySelfTime[0]?.functionName).toBe("writeString");
    expect(result.topByTotalTime[0]?.functionName).toBe("getBracket");

    const markdown = renderCpuAnalysisMarkdown([result]);
    expect(markdown).toContain("Top functions by self time");
    expect(markdown).toContain("excluding HTTP sockets");
  });
});
