import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { startRuntimeMetrics } from "./runtimeMetrics.js";

describe("startRuntimeMetrics", () => {
  let temporaryDirectory: string | undefined;

  afterEach(async () => {
    if (temporaryDirectory) {
      await rm(temporaryDirectory, { recursive: true, force: true });
      temporaryDirectory = undefined;
    }
  });

  it("writes RAM and Event Loop samples and documents the I/O wait limit", async () => {
    temporaryDirectory = await mkdtemp(join(tmpdir(), "runtime-metrics-"));
    const outputPath = join(temporaryDirectory, "runtime-metrics.jsonl");
    const stop = startRuntimeMetrics(outputPath);

    await new Promise((resolve) => setTimeout(resolve, 1_050));
    await stop();

    const lines = (await readFile(outputPath, "utf8"))
      .split(/\r?\n/)
      .filter(Boolean);
    expect(lines.length).toBeGreaterThan(0);

    const sample = JSON.parse(lines[0]) as {
      eventLoopUtilization: number;
      eventLoopIdleProxy: number;
      eventLoopDelayMs: { max: number };
      memoryBytes: {
        rss: number;
        heapUsed: number;
        heapTotal: number;
        external: number;
      };
    };
    expect(sample.eventLoopUtilization).toBeGreaterThanOrEqual(0);
    expect(sample.eventLoopIdleProxy).toBeGreaterThanOrEqual(0);
    expect(sample.eventLoopDelayMs.max).toBeGreaterThanOrEqual(0);
    expect(sample.memoryBytes.rss).toBeGreaterThan(0);
    expect(sample.memoryBytes.heapUsed).toBeGreaterThan(0);
    expect(sample.memoryBytes.heapTotal).toBeGreaterThan(0);
    expect(sample.memoryBytes.external).toBeGreaterThanOrEqual(0);

    const metadata = await readFile(`${outputPath}.meta.json`, "utf8");
    expect(metadata).toContain("not a direct I/O wait measurement");
  });
});
