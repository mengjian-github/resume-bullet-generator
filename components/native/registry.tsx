import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage";
import ActionVerbsPage from "./ActionVerbsPage";
import ContactPage from "./ContactPage";
import LegalPage from "./LegalPage";
import MethodologyPage from "./MethodologyPage";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/action-verbs/": ActionVerbsPage,
  "/contact/": ContactPage,
  "/cookies/": LegalPage,
  "/methodology/": MethodologyPage,
  "/privacy/": LegalPage,
  "/terms/": LegalPage,
};

