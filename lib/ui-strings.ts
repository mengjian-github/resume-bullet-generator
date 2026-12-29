// Every word the site's own code writes for a visitor (tool labels, states,
// errors, aria-labels), by key. Pages pass uiStringsFor(language) to client
// tools as props; client components never import site config.
export const en = {
  brandName: "Resume Bullet Generator",
  skipToContent: "Skip to content",
  navBulletGenerator: "Bullet Generator",
  navActionVerbs: "Action Verbs",
  navMethodology: "How It Works",
  navContact: "Contact",
  headerCta: "Generate bullets",
  openMenu: "Open menu",
  closeMenu: "Close menu",
  footerNote: "Runs entirely in your browser. No sign-up, no uploads, no stored drafts.",

  // Generator tool
  generatorLegend: "Resume bullet generator",
  fieldRole: "Job category",
  fieldTense: "Tense",
  fieldDuty: "Duty / task",
  fieldDutyHint: "One real task you owned, e.g. qualifying inbound leads",
  fieldMethod: "Method",
  fieldMethodHint: "How you did it, e.g. phone follow-up and CRM notes",
  fieldResult: "Result",
  fieldResultHint: "Optional: what it produced, e.g. booking product demos",
  fieldMetric: "Metric (optional)",
  fieldMetricHint: "A number you can defend, e.g. 18 per quarter",
  tensePast: "Past",
  tensePresent: "Present",
  roleOptions: ["Engineering", "Design", "Sales", "Operations", "Other"],
  loadSample: "Load sample",
  sampleEngineering: "Engineering sample",
  sampleSupport: "Support sample",
  generate: "Generate 3 bullets",
  workingStage1: "Reading your role, duty, method and result…",
  workingStage2: "Writing three formats from your own words…",
  errorBlankDuty: "Enter a duty or task to generate bullets.",
  resultHeading: "Your three bullets",
  resultHint: "Edit any line in place. Pin the ones you want to keep, in the order you want them.",
  pin: "Pin",
  unpin: "Unpin",
  edit: "Edit",
  save: "Save",
  copy: "Copy",
  copied: "Copied",
  moveUp: "Move up",
  moveDown: "Move down",
  remove: "Remove",
  pinnedHeading: "Pinned bullets",
  pinnedEmpty: "Nothing pinned yet. Pin a bullet above to build your shortlist.",
  copyAll: "Copy all",
  exportTxt: "Export TXT",
  clear: "Clear everything",
  staleNote: "Inputs changed since this draft — regenerate to update it.",
  exportFileStale: "Update the draft first: press Generate 3 bullets again.",
  txtFilename: "resume-bullets.txt",
  sampleCaption: "Sample — an example only; generating never stores your inputs.",

  // Verb finder
  verbFinderLegend: "Action verb finder",
  verbCategory: "Filter by category",
  verbCategoryAny: "Any category",
  verbTense: "Tense",
  verbsCountSuffix: "verbs",
  verbCopy: "Copy",
  verbCopied: "Copied",
  verbEmpty: "No verbs in this filter yet.",

  // Contact form
  contactEmailLabel: "Your email",
  contactMessageLabel: "Your message",
  contactSubmit: "Send message",
  contactSending: "Sending…",
  contactStored: "Message received — thank you. We reply by email.",
  contactFailed: "Sending failed. Check your connection and try again.",
} as const;

export type UiStrings = typeof en;

export const languages = { en } as const;
export type Language = keyof typeof languages;

export function uiStringsFor(language: Language): UiStrings {
  return languages[language] ?? en;
}
