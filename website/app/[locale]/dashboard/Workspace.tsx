"use client";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  duration,
  example,
  parseReport,
  shift,
  summary,
  type Report,
} from "@/lib/reports";

type Client = { alias: string; report: Report };
const demo: Client[] = [
  { alias: "Aino", report: example(0) },
  { alias: "Robin", report: example(1) },
];

export default function Workspace() {
  const t = useTranslations("REPORT");
  const locale = useLocale();
  const [clients, setClients] = useState<Client[]>([]);
  const [alias, setAlias] = useState("");
  const [selected, select] = useState(0);
  const [range, setRange] = useState(7);
  const [editing, edit] = useState(false);
  const [problem, setProblem] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const generation = useRef(0);
  const sample = !clients.length;
  const list = sample ? demo : clients;
  const { alias: name, report } = list[selected] ?? list[0];
  const { rows, count, mean } = summary(report, range);
  const scale = Math.max(
    10,
    Math.ceil(Math.max(...rows.map((r) => r.night?.minutes ?? 0)) / 120) * 2,
  );
  const prev = summary(report, 7, 7);
  const latest = summary(report, 7);
  const delta =
    latest.mean === null || prev.mean === null ? null : latest.mean - prev.mean;
  const date = (day: string) =>
    new Intl.DateTimeFormat(locale === "fi" ? "fi-FI" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(day));
  const fmt = (day: string) =>
    new Intl.DateTimeFormat(locale === "fi" ? "fi-FI" : "en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date(day));
  function close() {
    generation.current++;
    edit(false);
    setAlias("");
    setProblem("");
  }
  function clear() {
    close();
    setClients([]);
    select(0);
    setRange(7);
  }
  useEffect(() => {
    function reset() {
      generation.current++;
      setClients([]);
      select(0);
      setRange(7);
      edit(false);
      setAlias("");
      setProblem("");
    }
    window.addEventListener("pagehide", reset);
    return () => window.removeEventListener("pagehide", reset);
  }, []);
  function choose(i: number) {
    select(i);
    setRange(7);
    close();
  }
  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const label = alias.trim();
    if (
      !label ||
      clients.some((c) => c.alias.toLowerCase() === label.toLowerCase())
    )
      return setProblem(t("duplicate"));
    const ticket = ++generation.current;
    const pasted = text.current?.value.trim();
    const upload = file.current?.files?.[0];
    if (Boolean(upload) === Boolean(pasted)) return setProblem(t("one"));
    try {
      if (upload && upload.size > 2000000) throw Error();
      const data = pasted || (await upload!.text());
      if (ticket !== generation.current) return;
      const item = parseReport(data);
      setClients([...clients, { alias: label, report: item }]);
      choose(clients.length);
    } catch {
      if (ticket === generation.current) setProblem(t("invalid"));
    }
  }
  return (
    <div className="cr">
      <div className="ny-width">
        <div className="cr-top">
          <div>
            <h1>{t("title")}</h1>
            <p>{t("intro")}</p>
          </div>
          <div className="cr-actions">
            {!sample && <button onClick={clear}>{t("clear")}</button>}
            <button
              className="cr-primary"
              aria-expanded={editing}
              onClick={() => (editing ? close() : edit(true))}
            >
              {editing ? t("cancel") : t("add")}
            </button>
          </div>
        </div>
        {editing && (
          <form autoComplete="off" className="cr-form" onSubmit={add}>
            <h2>{t("add")}</h2>
            <p>{t("steps")}</p>
            <div className="cr-fields">
              <div>
                <label>
                  {t("label")}
                  <input
                    maxLength={32}
                    required
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                  />
                </label>
                <label>
                  {t("file")}
                  <input type="file" accept=".json,.txt,.csv" ref={file} />
                </label>
              </div>
              <label>
                {t("paste")}
                <textarea
                  ref={text}
                  spellCheck={false}
                  autoCorrect="off"
                  rows={5}
                  maxLength={2000000}
                  placeholder="Nyxo/1,YYYY-MM-DD,7"
                />
              </label>
            </div>
            <p>{t("legacy")}</p>
            <label className="cr-consent">
              <input type="checkbox" required />
              {t("consent")}
            </label>
            {problem && <p role="alert">{problem}</p>}
            <button className="cr-primary" type="submit">
              {t("open")}
            </button>
          </form>
        )}
        <div className="cr-grid">
          <aside>
            <h2>{sample ? t("sample") : t("clients")}</h2>
            {list.map((client, i) => (
              <button
                key={client.alias}
                aria-pressed={i === selected}
                onClick={() => choose(i)}
              >
                <b>{client.alias}</b>
                <small>{date(client.report.through)}</small>
              </button>
            ))}
            {!sample && <p>{t("session")}</p>}
          </aside>
          <section>
            <div className="cr-row">
              <div>
                <h2>{name}</h2>
                <p>
                  {date(shift(report.through, 1 - range))} –{" "}
                  {date(report.through)}
                </p>
              </div>
              <div className="cr-actions">
                {[7, 28]
                  .filter((n) => n <= report.days)
                  .map((n) => (
                    <button
                      key={n}
                      aria-pressed={range === n}
                      onClick={() => setRange(n)}
                    >
                      {t("days", { n })}
                    </button>
                  ))}
              </div>
            </div>
            <p>
              {sample
                ? t("fiction")
                : report.source === "nyxo"
                  ? t("snapshot")
                  : t("cloud")}
            </p>
            <div className="cr-metrics">
              <div>
                {t("average")}
                <strong>{mean === null ? "—" : duration(mean)}</strong>
              </div>
              <div>
                {t("coverage")}
                <strong>
                  {count} / {range}
                </strong>
              </div>
              {report.days === 28 && (
                <div>
                  {t("compare")}
                  <strong>
                    {delta === null
                      ? "—"
                      : (delta > 0 ? "+" : "") + delta + " min"}
                  </strong>
                  <small>
                    {t("basis", { n: latest.count, m: prev.count })}
                  </small>
                </div>
              )}
            </div>
            <div className="cr-trend" aria-hidden="true">
              <div className="cr-scale">
                <span>{scale} h</span>
                <span>{scale / 2} h</span>
                <span>0 h</span>
              </div>
              <div className="cr-chart">
                {rows
                  .slice()
                  .reverse()
                  .map(({ day, night }) => (
                    <div
                      key={day}
                      title={
                        fmt(day) +
                        " · " +
                        (night ? duration(night.minutes) : t("none"))
                      }
                    >
                      {night ? (
                        <span
                          style={{
                            height: (night.minutes / (scale * 60)) * 100 + "%",
                          }}
                        />
                      ) : (
                        <i />
                      )}
                    </div>
                  ))}
              </div>
              <div className="cr-axis">
                <span>{fmt(rows[range - 1].day)}</span>
                <b>{t("asleep")}</b>
                <span>{fmt(rows[0].day)}</span>
              </div>
            </div>
            <h3>{t("nights")}</h3>
            <p>{t("missing")}</p>
            <table>
              <thead>
                <tr>
                  <th>{t("date")}</th>
                  <th>{t("window")}</th>
                  <th>{t("asleep")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ day, night }) => (
                  <tr key={day}>
                    <th scope="row">
                      <time dateTime={day}>{fmt(day)}</time>
                    </th>
                    {night ? (
                      <>
                        <td>
                          {night.start} – {night.end}
                        </td>
                        <td>
                          <div className="cr-bar">
                            <span style={{ width: night.minutes / 9 + "%" }} />
                          </div>
                          {duration(night.minutes)}
                        </td>
                      </>
                    ) : (
                      <td colSpan={2}>{t("none")}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {!sample && (
              <button
                onClick={() => {
                  setClients(clients.filter((_, i) => i !== selected));
                  choose(0);
                }}
              >
                {t("remove")}
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
