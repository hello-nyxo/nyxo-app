"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

const films = ["evening", "review"] as const;
type Film = (typeof films)[number];

export default function FeaturePreview() {
  const locale = useLocale();
  const t = useTranslations("LAUNCH");
  const [film, setFilm] = useState<Film | null>(null);
  const source = `/nyxo/${film}-${locale}`;

  return (
    <figure className="ny-preview">
      <div className="ny-stage">
        {film ? (
          <video
            key={source}
            src={`${source}.mp4`}
            poster={`${source}.jpg`}
            autoPlay
            playsInline
            muted
            controls
            aria-label={t(film)}
            aria-describedby="ny-demo-description"
          />
        ) : (
          <Image
            src={`/nyxo/hand-${locale}.webp`}
            alt={t("screen")}
            width={960}
            height={1200}
            unoptimized
          />
        )}
      </div>
      <figcaption>
        <div className="ny-film-buttons">
          {films.map((id) => (
            <button type="button" key={id} aria-pressed={film === id}
              onClick={() => setFilm(film === id ? null : id)}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                {film === id ? <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2"/> :
                  <path d="M3 1.6v12.8L14 8z" fill="currentColor"/>}
              </svg>
              {film === id ? t("closeFilm") : t(id)}
            </button>
          ))}
        </div>
        <div id="ny-demo-description" aria-live="polite">
          {t(film === "review" ? "reviewExample" : film === "evening" ? "eveningExample" : "watch")}
        </div>
      </figcaption>
    </figure>
  );
}
