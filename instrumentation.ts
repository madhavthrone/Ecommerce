import type { Instrumentation } from "next";
import { sendErrorAlert } from "@/lib/error-alerts";

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context,
) => {
  const value = error instanceof Error ? error : new Error("Unknown server error");
  const digest = "digest" in value && typeof value.digest === "string" ? value.digest : undefined;
  await sendErrorAlert({
    source: `server-${context.routeType}`,
    message: value.message.slice(0, 500),
    digest,
    route: request.path.split("?")[0],
    method: request.method,
  });
};
