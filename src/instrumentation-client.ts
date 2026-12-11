import * as Sentry from "@sentry/nextjs";
import { SENTRY_TUNNEL_PATH, sentryBaseOptions } from "./sentry.shared";

Sentry.init({
  ...sentryBaseOptions,
  tunnel: { path: SENTRY_TUNNEL_PATH },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
