"use client";

// First-party measurement (owner-accounts.md, "Analytics"): one loader for
// every vendor tag in lib/site-config.json's analyticsTags. It renders
// nothing; on a production build only it appends each tag to document.head
// once. The vendors' bootstrap is ordinary code here, never script text:
// GA4, GTM and Clarity need a short inline setup before their script loads,
// and writing that setup as a string would need an unsafe-inline CSP entry.
// The only URLs named in this file are the vendors' own endpoints and the
// Plausible src read from the config, never written.
import { useEffect } from "react";
import siteConfig from "@/lib/site-config.json";

type AnalyticsTags = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string };
};

function loadAnalytics() {
  const tags = (siteConfig as { analyticsTags?: AnalyticsTags }).analyticsTags ?? {};
  const head = document.head;
  const addScript = (src: string, attrs: Record<string, string> = {}) => {
    // Never add a vendor's tag twice if the page already carries it.
    if (head.querySelectorAll(`script[src="${CSS.escape(src)}"]`).length > 0) return;
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    for (const [key, value] of Object.entries(attrs)) script.setAttribute(key, value);
    head.appendChild(script);
  };

  // Google Analytics 4
  if (tags.ga4) {
    const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
    w.dataLayer = w.dataLayer || [];
    w.gtag = function gtag() {
      // arguments, exactly as the vendor's snippet pushes them (an array
      // instead would wrap the payload one level too deep).
      (w.dataLayer as unknown[]).push(arguments);
    };
    w.gtag("js", new Date());
    w.gtag("config", tags.ga4);
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
  }

  // Microsoft Clarity
  if (tags.clarity) {
    const w = window as unknown as { clarity?: ((...args: unknown[]) => void) & { q?: unknown[] } };
    w.clarity =
      w.clarity ||
      function clarity(...args: unknown[]) {
        (w.clarity!.q = w.clarity!.q || []).push(args);
      };
    addScript(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
  }

  // Google Tag Manager
  if (tags.gtm) {
    const w = window as unknown as { dataLayer?: Record<string, unknown>[] };
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    addScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
  }

  // Cloudflare Web Analytics
  if (tags.cloudflare) {
    addScript("https://static.cloudflareinsights.com/beacon.min.js", {
      "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
    });
  }

  // Plausible: the src comes from the config, read only, https only.
  if (tags.plausible?.src && tags.plausible.domain) {
    try {
      if (new URL(tags.plausible.src).protocol === "https:") {
        addScript(tags.plausible.src, { "data-domain": tags.plausible.domain });
      }
    } catch {
      // An unparsable src is skipped, never guessed at.
    }
  }
}

export function Analytics() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    loadAnalytics();
  }, []);
  return null;
}
