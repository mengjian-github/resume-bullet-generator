// The fixed, local action-verb library: thirteen outcome categories, each with
// present-tense verbs and their past forms. Nothing here is fetched.
export type VerbCategory = {
  id: string;
  label: string;
  present: string[];
  past: string[];
};

export const VERB_CATEGORIES: VerbCategory[] = [
  { id: "built", label: "Built something from nothing", present: ["Build", "Design", "Create", "Launch", "Prototype", "Establish"], past: ["Built", "Designed", "Created", "Launched", "Prototyped", "Established"] },
  { id: "improved", label: "Improved a process or result", present: ["Streamline", "Simplify", "Redesign", "Automate", "Standardise"], past: ["Streamlined", "Simplified", "Redesigned", "Automated", "Standardised"] },
  { id: "grew", label: "Grew revenue or users", present: ["Increase", "Grow", "Raise", "Convert", "Expand"], past: ["Increased", "Grew", "Raised", "Converted", "Expanded"] },
  { id: "led", label: "Led other people", present: ["Lead", "Direct", "Coordinate", "Manage", "Mentor"], past: ["Led", "Directed", "Coordinated", "Managed", "Mentored"] },
  { id: "solved", label: "Solved a problem", present: ["Resolve", "Diagnose", "Troubleshoot", "Fix", "Eliminate"], past: ["Resolved", "Diagnosed", "Troubleshot", "Fixed", "Eliminated"] },
  { id: "advised", label: "Explained and advised", present: ["Advise", "Brief", "Coach", "Consult", "Present"], past: ["Advised", "Briefed", "Coached", "Consulted", "Presented"] },
  { id: "analysed", label: "Analysed and researched", present: ["Analyse", "Research", "Evaluate", "Model", "Forecast"], past: ["Analysed", "Researched", "Evaluated", "Modelled", "Forecast"] },
  { id: "operations", label: "Ran and owned operations", present: ["Run", "Maintain", "Schedule", "Monitor", "Oversee"], past: ["Ran", "Maintained", "Scheduled", "Monitored", "Oversaw"] },
  { id: "supported", label: "Supported customers or teams", present: ["Support", "Assist", "Onboard", "Train", "Respond"], past: ["Supported", "Assisted", "Onboarded", "Trained", "Responded"] },
  { id: "sold", label: "Sold and persuaded", present: ["Sell", "Pitch", "Negotiate", "Close", "Prospect"], past: ["Sold", "Pitched", "Negotiated", "Closed", "Prospected"] },
  { id: "wrote", label: "Wrote and produced", present: ["Write", "Draft", "Edit", "Publish", "Document"], past: ["Wrote", "Drafted", "Edited", "Published", "Documented"] },
  { id: "tracked", label: "Tracked and reported", present: ["Track", "Report", "Audit", "Reconcile", "Maintain"], past: ["Tracked", "Reported", "Audited", "Reconciled", "Maintained"] },
  { id: "prevented", label: "Prevented or reduced harm", present: ["Prevent", "Reduce", "Safeguard", "Verify", "Inspect"], past: ["Prevented", "Reduced", "Safeguarded", "Verified", "Inspected"] },
];

export type VerbTense = "past" | "present";

export function verbsFor(categoryId: string, tense: VerbTense): string[] {
  const category = VERB_CATEGORIES.find((c) => c.id === categoryId) ?? VERB_CATEGORIES[0];
  return tense === "present" ? category.present : category.past;
}
