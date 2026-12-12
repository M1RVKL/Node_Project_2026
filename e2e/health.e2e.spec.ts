import { expect, test } from "@playwright/test";

test("GET /health returns 200 and ok status", async ({ request }) => {
  const response = await request.get("/health");

  expect(response.status()).toBe(200);
  await expect(response.json()).resolves.toEqual({ status: "ok" });
});
