"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { windDownCalendar } from "@/lib/wind-down";
import { clock, schedule, latestStart } from "@/lib/launch";

function point(minutes: number, radius: number) {
  const angle = (minutes * Math.PI) / 720;
  return [240 + Math.sin(angle) * radius, 240 - Math.cos(angle) * radius].map(
    (n) => Math.round(n * 100) / 100,
  );
}

function arc(start: number, length: number) {
  return `M${point(start, 178)} A178 178 0 ${length > 720 ? 1 : 0} 1 ${point(start + length, 178)}`;
}

function Dial({
  bed,
  rise,
  start,
  duration,
  buffer,
  label,
}: {
  bed: number;
  rise: number;
  start: number;
  duration: number;
  buffer: number;
  label: string;
}) {
  const [x, y] = point(rise, 178);
  const [mx, my] = point(bed, 178);
  return (
    <svg viewBox="0 0 480 480" aria-hidden="true" className="ny-dial">
      <defs>
        <linearGradient id="sleepArc" x1="0%" y1="0%" x2="95%" y2="100%">
          <stop stopColor="#9b8cff" />
          <stop offset="0.62" stopColor="#ddd2ff" />
          <stop offset="1" stopColor="#ffce96" />
        </linearGradient>
      </defs>
      <circle
        cx="240"
        cy="240"
        r="178"
        fill="none"
        stroke="#ffffff16"
        strokeWidth="32"
      />
      {Array.from({ length: 96 }, (_, i) => {
        const [x1, y1] = point(i * 15, i % 4 === 0 ? 138 : 146);
        const [x2, y2] = point(i * 15, 151);
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={i % 4 === 0 ? "#c9c4ed" : "#726c96"}
            strokeWidth={i % 4 === 0 ? 2 : 1}
          />
        );
      })}
      {[0, 3, 6, 9, 12, 15, 18, 21].map((hour) => {
        const [tx, ty] = point(hour * 60, 218);
        return (
          <text
            key={hour}
            x={tx}
            y={ty + 6}
            fontSize="16"
            fill="#c8c3e3"
            textAnchor="middle"
          >
            {String(hour).padStart(2, "0")}
          </text>
        );
      })}
      <path
        d={arc(start, buffer)}
        stroke="#a398ee"
        strokeWidth="30"
        fill="none"
        strokeDasharray="2 4"
      />
      <path
        d={arc(bed, duration)}
        stroke="url(#sleepArc)"
        strokeWidth="32"
        fill="none"
        strokeLinecap="round"
      />
      <circle
        cx={x}
        cy={y}
        r="12"
        fill="#ffce96"
        stroke="#382c56"
        strokeWidth="3"
      />
      <circle cx={mx} cy={my} r="12" fill="#312960" />
      <circle cx={mx + 4} cy={my - 4} r="9" fill="#baafff" />
      <text x="240" y="214" fontSize="19" fill="#ded8ff" textAnchor="middle">
        {label}
      </text>
      <text
        x="240"
        y="284"
        fill="white"
        textAnchor="middle"
        fontSize="66"
        letterSpacing="-3"
      >
        {clock(bed)}
      </text>
    </svg>
  );
}

export default function Planner() {
  const t = useTranslations("LAUNCH");
  const [length, setLength] = useState(45);
  const [wake, setWake] = useState("07:00");
  const [duration, setDuration] = useState(480);
  const [buffer, setBuffer] = useState(60);
  const result = schedule(wake, duration, buffer);
  const locale = useLocale();
  const [saved, setSaved] = useState("");
  const key = [wake, duration, buffer].join("-");
  function downloadPlan() {
    const data = windDownCalendar(wake,duration,buffer,locale);
    if (!data) return;
    const url = URL.createObjectURL(new Blob([data], {type:"text/calendar;charset=utf-8"}));
    const a = document.createElement("a");
    a.href=url;
    a.download="Nyxo-"+locale+".ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(()=>URL.revokeObjectURL(url),30_000);
    setSaved(key);
  }
  return (
    <section className="ny-sky">
      <div className="ny-width ny-grid">
        <div>
          <h1>{t("title")}</h1>
          <p className="ny-lead">{t("intro")}</p>
          <div className="ny-inputs">
            <label>
              {t("wake")}
              <input
                type="time"
                required
                value={wake}
                onChange={(e) => setWake(e.target.value)}
              />
            </label>
            <label>
              {t("duration")}
              <select
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              >
                {Array.from({ length: 33 }, (_, i) => 240 + i * 15).map((m) => (
                  <option key={m} value={m}>
                    {Math.floor(m / 60)} h {m % 60 ? (m % 60) + " min" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("buffer")}
              <select
                value={buffer}
                onChange={(e) => setBuffer(Number(e.target.value))}
              >
                {[15, 30, 45, 60, 90].map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="ny-result" role="status">
            {result
              ? t("result", {
                  start: clock(result.start),
                  bed: clock(result.bed),
                  rise: wake,
                })
              : t("invalid")}
          </p>
          {result && (
            <details className="ny-episode">
              <summary>{t("episode")}</summary>
              <div role="group" aria-label={t("length")}>
                {[20, 30, 45, 60, 90].map(minutes => (
                  <button
                    key={minutes}
                    type="button"
                    aria-pressed={minutes === length}
                    onClick={() => setLength(minutes)}
                  >
                    {minutes} min
                  </button>
                ))}
              </div>
              <p role="status">{t("lastStart", {
                when: latestStart(result.start, length),
                finish: clock(result.start),
              })}</p>
            </details>
          )}
          <div className="ny-planner-actions">
            <button type="button" className="ny-action" disabled={!result}
              onClick={downloadPlan} data-umami-event="calendar-download">{t("save")}</button>
            <a data-umami-event="iphone-details" href="#iphone">{t("ios")} ↓</a>
          </div>
          <p className="ny-calendar-note" role="status">{t(saved===key?"import":"calendar")}</p>
        </div>
        {result && (
          <Dial
            {...result}
            duration={duration}
            buffer={buffer}
            label={t("bed")}
          />
        )}
      </div>
    </section>
  );
}
