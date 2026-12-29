"use client";

// Contact form: posts to the site's own Worker, which stores the message in
// its D1 table and reports back into the status line.
import { useState, type FormEvent } from "react";
import type { UiStrings } from "@/lib/ui-strings";

export default function ContactForm({ strings }: { strings: UiStrings }) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus(strings.contactSending);
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      const out = (await res.json().catch(() => ({}))) as { stored?: boolean };
      if (res.ok && out.stored) {
        setStatus(strings.contactStored);
        form.reset();
      } else {
        setStatus(strings.contactFailed);
      }
    } catch {
      setStatus(strings.contactFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="rbg-contact-form" onSubmit={onSubmit} data-shipsite-contact>
      <div className="rbg-field">
        <label htmlFor="contact-email">{strings.contactEmailLabel}</label>
        <input
          id="contact-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
        />
      </div>
      <div className="rbg-field">
        <label htmlFor="contact-message">{strings.contactMessageLabel}</label>
        <textarea id="contact-message" name="message" required rows={6} />
      </div>
      <div className="rbg-tool-actions">
        <button type="submit" className="rbg-generate" disabled={busy} aria-busy={busy}>
          {strings.contactSubmit}
        </button>
      </div>
      <p className="rbg-field-hint" data-shipsite-status role="status" aria-live="polite">
        {status ?? ""}
      </p>
    </form>
  );
}
