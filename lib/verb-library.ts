// The site's own curated action-verb library, served entirely in the browser.
export type VerbCategory = "Engineering" | "Design" | "Sales" | "Operations";
export type Tense = "Past" | "Present";

export const VERB_CATEGORIES: VerbCategory[] = ["Engineering", "Design", "Sales", "Operations"];

type Entry = { past: string; present: string };

export const VERB_LIBRARY: Record<VerbCategory, Entry[]> = {
  Engineering: [
    { past: "Engineered", present: "Engineer" },
    { past: "Built", present: "Build" },
    { past: "Refactored", present: "Refactor" },
    { past: "Migrated", present: "Migrate" },
    { past: "Automated", present: "Automate" },
    { past: "Debugged", present: "Debug" },
    { past: "Shipped", present: "Ship" },
    { past: "Optimized", present: "Optimize" },
    { past: "Scaled", present: "Scale" },
    { past: "Tested", present: "Test" },
    { past: "Deployed", present: "Deploy" },
    { past: "Reduced", present: "Reduce" },
  ],
  Design: [
    { past: "Designed", present: "Design" },
    { past: "Prototyped", present: "Prototype" },
    { past: "Wireframed", present: "Wireframe" },
    { past: "Illustrated", present: "Illustrate" },
    { past: "Mapped", present: "Map" },
    { past: "Sketched", present: "Sketch" },
    { past: "Facilitated", present: "Facilitate" },
    { past: "Refined", present: "Refine" },
    { past: "Tested", present: "Test" },
    { past: "Presented", present: "Present" },
  ],
  Sales: [
    { past: "Prospected", present: "Prospect" },
    { past: "Qualified", present: "Qualify" },
    { past: "Negotiated", present: "Negotiate" },
    { past: "Upsold", present: "Upsell" },
    { past: "Retained", present: "Retain" },
    { past: "Closed", present: "Close" },
    { past: "Pitched", present: "Pitch" },
    { past: "Demoed", present: "Demo" },
    { past: "Forecasted", present: "Forecast" },
    { past: "Onboarded", present: "Onboard" },
  ],
  Operations: [
    { past: "Streamlined", present: "Streamline" },
    { past: "Coordinated", present: "Coordinate" },
    { past: "Reconciled", present: "Reconcile" },
    { past: "Scheduled", present: "Schedule" },
    { past: "Audited", present: "Audit" },
    { past: "Documented", present: "Document" },
    { past: "Tracked", present: "Track" },
    { past: "Prioritized", present: "Prioritize" },
    { past: "Organized", present: "Organize" },
    { past: "Improved", present: "Improve" },
  ],
};

export function verbsFor(category: VerbCategory | "Any category", tense: Tense): string[] {
  const cats = category === "Any category" ? VERB_CATEGORIES : [category];
  return cats.flatMap((c) => VERB_LIBRARY[c].map((e) => (tense === "Past" ? e.past : e.present)));
}
