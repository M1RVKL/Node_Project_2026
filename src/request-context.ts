
import { AsyncLocalStorage } from "node:async_hooks";

type RequestContext = {
  businessProcessId: string;
};

export const requestContext = new AsyncLocalStorage<RequestContext>();

export function getBusinessProcessId(): string {
  return requestContext.getStore()?.businessProcessId ?? "system";
}
