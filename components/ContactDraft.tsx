"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { draft, inbox } from "@/lib/launch";

export default function ContactDraft({
  partner = false,
}: {
  partner?: boolean;
}) {
  const t = useTranslations(partner ? "PARTNER" : "LAUNCH");
  const c = useTranslations("LAUNCH");
  const [status, setStatus] = useState("");
  const body = t("body");
  const subject = t("subject");
  async function copy() {
    try {
      await navigator.clipboard.writeText(
        [inbox, subject, "", body].join("\n"),
      );
      setStatus(c("copied"));
    } catch {
      setStatus(c("manual"));
    }
  }
  return (
    <div className="ny-contact">
      <a
        className="ny-action"
        data-umami-event={partner ? "partner-draft-open" : "iphone-draft-open"}
        href={draft(subject, body)}
      >
        {t("email")}
      </a>
      <p>{c("instructions")}</p>
      <details>
        <summary>{c("fallback")}</summary>
        <p>
          {inbox}
          <br />
          {subject}
        </p>
        <p style={{ whiteSpace: "pre-line" }}>{body}</p>
        <button type="button" onClick={copy}>
          {c("copy")}
        </button>
        <div role="status">{status}</div>
      </details>
    </div>
  );
}
