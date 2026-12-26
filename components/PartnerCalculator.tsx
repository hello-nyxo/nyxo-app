"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { pilot, remaining } from "@/lib/launch";

export default function PartnerCalculator() {
  const [price, setPrice] = useState(String(pilot.suggested));
  const [time, setTime] = useState("2");
  const [rate, setRate] = useState("75");
  const t = useTranslations("PARTNER");
  const currency = new Intl.NumberFormat(
    useLocale() === "fi" ? "fi-FI" : "en-IE",
    {
      style: "currency",
      currency: "EUR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    },
  );
  const result = remaining(price, time, rate);
  return (
    <div className="ny-calc">
      <h2>{t("math")}</h2>
      <label>
        {t("price")}
        <input
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </label>
      <label>
        {t("hours")}
        <input
          inputMode="decimal"
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
      </label>
      <label>
        {t("rate")}
        <input
          inputMode="decimal"
          value={rate}
          onChange={(e) => setRate(e.target.value)}
        />
      </label>
      <p>
        {t("fee")}
        <span>−{currency.format(pilot.fee)}</span>
      </p>
      <div role="status">
        {result !== null ? (
          <>
            <span>{t("left")}</span>
            <strong>{currency.format(result)}</strong>
          </>
        ) : (
          t("error")
        )}
      </div>
      <small>{t("estimate")}</small>
    </div>
  );
}
