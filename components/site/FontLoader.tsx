"use client";

import { useEffect } from "react";

// The site's webfonts, loaded after hydration so first paint never waits on a
// cross-origin stylesheet round trip. The same css2 URLs the design approved
// (Atkinson Hyperlegible for body, Archivo for headings, display=swap): the
// font stacks in app/globals.css fall back to system-ui until these arrive,
// then the webfonts swap in. Render-blocking fontLinks in site-config would
// delay the server-rendered generator's first paint, so they stay empty and
// this component appends the stylesheets to <head> once, deduped by href.
const FONT_STYLESHEETS = [
  "https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap",
  "https://fonts.googleapis.com/css2?family=Archivo:wght@400;700&display=swap",
];

export function FontLoader() {
  useEffect(() => {
    for (const href of FONT_STYLESHEETS) {
      if (document.head.querySelector(`link[rel="stylesheet"][href="${href}"]`)) continue;
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      document.head.appendChild(link);
    }
  }, []);
  return null;
}
