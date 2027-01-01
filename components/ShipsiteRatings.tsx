"use client";

// Owner-accounts.md "Ratings and reviews": ask once, right after a completed
// result or download, and never again for a visitor who already answered
// (localStorage). The prompt is a small fixed card so it never reflows the page
// (the homepage CLS finding). It is marked data-shipsite-review-prompt so the
// funnel delegate counts the invitation; review_submitted is reported only on a
// successful save. No incentive, and the same thanks for every score.
import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "@/lib/shipsite-events";

const ASKED_KEY = "rbg_review_answered_v1";

type ReportedEvent = { name: string; props?: Record<string, unknown> };
type EventWindow = Window & { __shipsiteEvents?: ReportedEvent[] };

function alreadyAnswered(): boolean {
  try {
    return window.localStorage.getItem(ASKED_KEY) === "1";
  } catch {
    return false;
  }
}

function markAnswered(): void {
  try {
    window.localStorage.setItem(ASKED_KEY, "1");
  } catch {
    /* private mode: the once-per-load guard still applies */
  }
}

function ownSuccess(events: ReportedEvent[]): boolean {
  return events.some(
    (event) =>
      (event.name === "task_complete" || event.name === "export") &&
      event.props?.sample !== true,
  );
}

export function ShipsiteRatings() {
  const [stage, setStage] = useState<"hidden" | "ask" | "thanks">("hidden");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const asked = useRef(false);

  useEffect(() => {
    if (alreadyAnswered()) {
      asked.current = true;
      return;
    }
    const events = (window as EventWindow).__shipsiteEvents ?? [];
    const timer = window.setInterval(() => {
      if (asked.current) {
        window.clearInterval(timer);
        return;
      }
      if (ownSuccess((window as EventWindow).__shipsiteEvents ?? events)) {
        asked.current = true;
        window.clearInterval(timer);
        setStage("ask");
      }
    }, 400);
    return () => window.clearInterval(timer);
  }, []);

  const dismiss = useCallback(() => {
    markAnswered();
    setStage("hidden");
  }, []);

  const submit = useCallback(async () => {
    if (!rating || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch("/api/_site/reviews", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          rating,
          comment: comment.trim().slice(0, 2000),
          public: isPublic,
          path: window.location.pathname,
        }),
      });
      if (!response.ok) throw new Error(`reviews ${response.status}`);
      track("review_submitted", { rating });
      markAnswered();
      setStage("thanks");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, [rating, comment, isPublic, busy]);

  if (stage === "hidden") return null;

  return (
    <section
      aria-label="Rate the bullets you just made"
      data-shipsite-review-prompt="true"
      style={{
        position: "fixed",
        right: "16px",
        bottom: "16px",
        zIndex: 60,
        width: "min(320px, calc(100vw - 32px))",
        background: "var(--surface)",
        border: "1px solid var(--line)",
        borderRadius: "12px",
        boxShadow: "var(--shadow-soft)",
        padding: "16px",
        fontFamily: "var(--font-body)",
        color: "var(--ink)",
      }}
    >
      {stage === "thanks" ? (
        <p style={{ margin: 0, fontSize: "0.9rem", lineHeight: 1.5 }} role="status">
          Thanks — your rating helps other job seekers.
        </p>
      ) : (
        <>
          <p style={{ margin: "0 0 10px", fontWeight: 700, fontSize: "0.95rem" }}>
            Did these bullets help?
          </p>
          <div role="radiogroup" aria-label="Rating from 1 to 5" style={{ display: "flex", gap: "6px" }}>
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={rating === value}
                aria-label={`Rate ${value} of 5`}
                onClick={() => setRating(value)}
                style={{
                  width: "38px",
                  height: "38px",
                  borderRadius: "8px",
                  border: `1px solid ${rating === value ? "var(--accent)" : "var(--line)"}`,
                  background: rating === value ? "var(--accent-soft)" : "var(--surface)",
                  color: "var(--ink)",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {value}
              </button>
            ))}
          </div>
          {rating > 0 && (
            <div style={{ marginTop: "12px" }}>
              <label style={{ display: "block", fontSize: "0.8rem", color: "var(--ink-soft)", marginBottom: "4px" }} htmlFor="rbg-review-comment">
                Anything to add? (optional)
              </label>
              <textarea
                id="rbg-review-comment"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                maxLength={2000}
                rows={2}
                style={{
                  width: "100%",
                  border: "1px solid var(--line)",
                  borderRadius: "8px",
                  padding: "8px",
                  fontFamily: "var(--font-body)",
                  fontSize: "0.85rem",
                  color: "var(--ink)",
                  background: "var(--surface)",
                  resize: "vertical",
                }}
              />
              <label style={{ display: "flex", gap: "6px", alignItems: "center", fontSize: "0.8rem", color: "var(--ink-soft)", margin: "8px 0" }}>
                <input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} />
                Show my comment publicly if it is published
              </label>
              {failed && (
                <p role="alert" style={{ margin: "0 0 8px", fontSize: "0.8rem", color: "var(--error, #b3261e)" }}>
                  Could not save your rating. Please try again.
                </p>
              )}
              <button
                type="button"
                className="rbg-generate"
                onClick={submit}
                disabled={busy}
                aria-busy={busy}
                style={{ minHeight: "40px", padding: "0 16px", fontSize: "0.85rem" }}
              >
                {busy ? "Sending…" : "Send rating"}
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={dismiss}
            style={{
              marginTop: "10px",
              background: "none",
              border: "none",
              color: "var(--ink-soft)",
              fontSize: "0.8rem",
              cursor: "pointer",
              padding: 0,
              textDecoration: "underline",
            }}
          >
            Not now
          </button>
        </>
      )}
    </section>
  );
}
