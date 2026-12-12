// Next.js calls this whenever a page, an action or an API address crashes on the server.
import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { send } = await import("@/lib/report");
  // routePath is the pattern ("/[lang]/order/[id]"), not the address with the customer's order in it
  await send(error, { route: context.routePath, kind: context.routeType, method: request.method });
};
