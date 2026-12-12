import { AsyncLocalStorage } from "node:async_hooks";

export interface RequestContext {
  businessProcessId: string;
  userId?: string;
}

export const requestContext = new AsyncLocalStorage<RequestContext>();

export function getContext(): RequestContext | undefined {
  return requestContext.getStore();
}
