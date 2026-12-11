import * as Sentry from "@sentry/nextjs";
import { SENTRY_TUNNEL_PATH, sentryBaseOptions } from "./sentry.shared";

Sentry.init({
  ...sentryBaseOptions,
  integrations: [Sentry.serveTunnelIntegration({ path: SENTRY_TUNNEL_PATH })],
});
