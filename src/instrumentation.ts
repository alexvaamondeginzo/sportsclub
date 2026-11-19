import type { Instrumentation } from "next";
import { reportServerError } from "@/core/monitoring/report";

/**
 * Every error thrown while rendering, in a server action or in a route
 * handler goes to Sentry when SENTRY_DSN is set (see core/monitoring).
 * Only the route pattern is sent (/club/[club]/gestion/jugadores), never the real URL.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  await reportServerError(err, {
    routePath: context.routePath,
    routerKind: context.routerKind,
    routeType: context.routeType,
    method: request.method,
  });
};
