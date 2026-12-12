import pino from "pino";
import { getContext } from "./context.js";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  mixin() {
    const ctx = getContext();
    if (!ctx) return {};
    return {
      businessProcessId: ctx.businessProcessId,
      ...(ctx.userId ? { userId: ctx.userId } : {}),
    };
  },
});
