import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";

const originalGitSha = process.env.GIT_SHA;

afterEach(() => {
  if (originalGitSha === undefined) delete process.env.GIT_SHA;
  else process.env.GIT_SHA = originalGitSha;
});

describe("GET /version", () => {
  it("returns the short build SHA", async () => {
    process.env.GIT_SHA = "0123456789abcdef";
    const app = buildApp();

    const response = await app.inject({ method: "GET", url: "/version" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ sha: "0123456" });
    await app.close();
  });

  it("returns dev when no build SHA is set", async () => {
    delete process.env.GIT_SHA;
    const app = buildApp();

    const response = await app.inject({ method: "GET", url: "/version" });

    expect(response.json()).toEqual({ sha: "dev" });
    await app.close();
  });
});
