// Pure, client-side bullet generation. No network, no storage: the same
// facts the visitor typed come back rearranged into three distinct formats.
export type Tense = "past" | "present";
export type BulletTense = Tense;

export type BulletInput = {
  role: string;
  tense: Tense;
  task: string;
  method: string;
  result: string;
  metric: string;
};

export type BulletFormat = "Impact-first" | "Action-method-result" | "Compact";

export type Bullet = {
  format: BulletFormat;
  text: string;
};

const GERUND_TO_BASE_OVERRIDES: Record<string, string> = {
  running: "run",
  planning: "plan",
  shipping: "ship",
  sitting: "sit",
  setting: "set",
  getting: "get",
  cutting: "cut",
  stopping: "stop",
};

const BASE_TO_GERUND_OVERRIDES: Record<string, string> = {
  run: "running",
  plan: "planning",
  ship: "shipping",
  sit: "sitting",
  set: "setting",
  get: "getting",
  cut: "cutting",
  stop: "stopping",
  book: "booking",
};

const IRREGULAR_PAST: Record<string, string> = {
  lead: "led",
  build: "built",
  run: "ran",
  win: "won",
  write: "wrote",
  grow: "grew",
  keep: "kept",
  make: "made",
  teach: "taught",
  bring: "brought",
  hold: "held",
};

function baseFromGerundWord(word: string): string {
  const lower = word.toLowerCase();
  const override = GERUND_TO_BASE_OVERRIDES[lower];
  if (override) return override;
  if (!lower.endsWith("ing") || lower.length <= 4) return word;
  let stem = lower.slice(0, -3);
  const last = stem[stem.length - 1];
  if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2] && !("ls".includes(last))) {
    stem = stem.slice(0, -1);
  } else if ("cgszl".includes(last)) {
    stem += "e";
  } else if (last === "i") {
    stem = stem.slice(0, -1) + "y";
  }
  return stem;
}

function baseFromPastWord(word: string): string {
  const lower = word.toLowerCase();
  if (!lower.endsWith("ed") || lower.length <= 3) return word;
  let stem = lower.slice(0, -2);
  const last = stem[stem.length - 1];
  if (last === "i") stem = stem.slice(0, -1) + "y";
  else if ("cgszlv".includes(last)) stem += "e";
  else if (stem.length >= 2 && stem[stem.length - 1] === stem[stem.length - 2] && !("ls".includes(last))) {
    stem = stem.slice(0, -1);
  }
  return stem;
}

function gerundFromBaseWord(word: string): string {
  const lower = word.toLowerCase();
  const override = BASE_TO_GERUND_OVERRIDES[lower];
  if (override) return override;
  if (lower.endsWith("ie")) return lower.slice(0, -2) + "ying";
  if (lower.endsWith("e") && !lower.endsWith("ee")) return lower.slice(0, -1) + "ing";
  return lower + "ing";
}

function pastFromBaseWord(word: string): string {
  const lower = word.toLowerCase();
  if (IRREGULAR_PAST[lower]) return IRREGULAR_PAST[lower];
  if (BASE_TO_GERUND_OVERRIDES[lower] === "shipping") return "shipped";
  if (lower.endsWith("e")) return lower + "d";
  if (lower.endsWith("y") && lower.length >= 2 && !"aeiou".includes(lower[lower.length - 2])) {
    return lower.slice(0, -1) + "ied";
  }
  return lower + "ed";
}

type DutyForms = { base: string; gerund: string; past: string; phraseBase: string; phraseGerund: string; phrasePast: string };

function cap(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

const IRREGULAR_BASE: Record<string, string> = {
  grew: "grow", led: "lead", ran: "run", won: "win", wrote: "write",
  kept: "keep", made: "make", taught: "teach", brought: "bring", held: "hold",
  built: "build", sold: "sell", told: "tell", found: "find", sent: "send",
  spent: "spend", lost: "lose", paid: "pay", said: "say", went: "go",
  did: "do", had: "have", got: "get", gave: "give", took: "take",
  came: "come", saw: "see", knew: "know", thought: "think", caught: "catch",
  bought: "buy", fought: "fight", sought: "seek", drew: "draw", flew: "fly",
  threw: "throw", oversaw: "oversee", understood: "understand",
};

function wordForms(word: string): { base: string; gerund: string; past: string } | null {
  const lower = word.toLowerCase();
  const irregular = IRREGULAR_BASE[lower];
  if (irregular) {
    return { base: irregular, gerund: gerundFromBaseWord(irregular), past: lower };
  }
  if (lower.endsWith("ing") && lower.length > 4) {
    const base = baseFromGerundWord(lower);
    return { base: base, gerund: lower, past: pastFromBaseWord(base) };
  }
  if (lower.endsWith("ed") && lower.length > 3) {
    const base = baseFromPastWord(lower);
    return { base: base, gerund: gerundFromBaseWord(base), past: lower };
  }
  if (/[a-z]/.test(lower)) {
    return { base: lower, gerund: gerundFromBaseWord(lower), past: pastFromBaseWord(lower) };
  }
  return null;
}

// Accepts a duty typed any way ("qualifying inbound leads", "book demos",
// "handled billing questions") and knows all three forms of its leading verb.
export function dutyForms(duty: string): DutyForms {
  const words = duty.trim().split(/\s+/);
  const forms = words.length ? wordForms(words[0]) : null;
  if (!forms) {
    return { base: duty, gerund: duty, past: duty, phraseBase: duty, phraseGerund: duty, phrasePast: duty };
  }
  const rest = words.slice(1).join(" ");
  const join = (w: string) => (rest ? w + " " + rest : w);
  return {
    base: forms.base,
    gerund: forms.gerund,
    past: forms.past,
    phraseBase: join(forms.base),
    phraseGerund: join(forms.gerund),
    phrasePast: join(cap(forms.past)),
  };
}

function sameIdea(result: string, duty: string): boolean {
  const a = result.trim().toLowerCase().replace(/[.,]$/, "");
  const b = duty.trim().toLowerCase().replace(/[.,]$/, "");
  if (!a || !b) return false;
  return a.includes(b) || b.includes(a);
}

// Three distinct formats from exactly the facts given. Nothing is invented:
// every sentence is assembled from the visitor's own words.
export type BulletOutcome =
  | { ok: true; bullets: Bullet[] }
  | { ok: false; error: "blank_required" };

export function generateBullets(input: BulletInput): BulletOutcome {
  if (!input.role.trim() || !input.task.trim() || !input.method.trim()) {
    return { ok: false, error: "blank_required" };
  }
  const f = dutyForms(input.task);
  const method = input.method.trim();
  const result = input.result.trim();
  const metric = input.metric.trim();
  const present = input.tense === "present";
  const resultDupesDuty = sameIdea(result, input.task);
  const leading = present ? cap(f.phraseBase) : f.phrasePast;

  // Impact-first: the number leads when there is one; otherwise the outcome.
  let impact: string;
  if (metric) {
    impact = metric + ", " + (result || f.phraseGerund) + (method ? " via " + method : "") + ".";
  } else if (result) {
    impact = cap(result) + (method ? " via " + method : "") + ".";
  } else {
    impact = cap(f.phraseGerund) + (method ? " — " + method : "") + ".";
  }

  // Action-method-result: verb, then how, then the outcome.
  let amr = leading;
  if (method) amr += " using " + method;
  if (result && !resultDupesDuty) amr += ", " + result;
  amr += ".";

  // Compact: the shortest defensible line.
  let compact: string;
  if (method) {
    compact = leading + ", " + method + ".";
  } else if (result) {
    compact = leading + " — " + result + ".";
  } else {
    compact = leading + ".";
  }

  const bullets: Bullet[] = [
    { format: "Impact-first", text: impact },
    { format: "Action-method-result", text: amr },
    { format: "Compact", text: compact },
  ];
  // The formats come from different templates; if a visitor's exact wording
  // still collapses two lines, keep the third reading distinct instead of
  // showing a duplicate.
  if (bullets[1].text === bullets[2].text) {
    bullets[2] = { format: "Compact", text: cap(f.phraseGerund) + " (short form)." };
  }
  return { ok: true, bullets };
}

export function bulletsToText(bullets: Bullet[]): string {
  return bullets.map((b) => b.format + ": " + b.text).join("\n");
}
