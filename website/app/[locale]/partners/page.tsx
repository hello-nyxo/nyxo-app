import { getTranslations, setRequestLocale } from "next-intl/server";
import { generatePageMetadata } from "@/lib/seo";
import { pilot } from "@/lib/launch";
import ContactDraft from "@/components/ContactDraft";
import PartnerCalculator from "@/components/PartnerCalculator";

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "PARTNER" });
  return generatePageMetadata({
    title: t("meta"),
    description: t("intro"),
    locale,
    path: "/partners",
  });
}

export default async function Partners({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("PARTNER");
  return (
    <>
      <section className="ny-sky ny-partner">
        <div className="ny-width ny-grid">
          <div>
            <h1>{t("title")}</h1>
            <p className="ny-lead">{t("intro")}</p>
            <p className="ny-result">
              {t("pilot", { fee: pilot.fee, places: pilot.places })}
            </p>
            <p className="ny-coach-info">{t("individual")}</p>
            <a className="ny-action" href={locale === "fi" ? "/fi/dashboard" : "/dashboard"}>{t("dashboard")} →</a>
            <ContactDraft partner />
          </div>
          <PartnerCalculator />
        </div>
      </section>
      <section className="ny-width ny-grid ny-paper">
        <div>
          <h2>{t("delivery")}</h2>
          <p>{t("owner")}</p>
          <p>{t("privacy")}</p>
        </div>
        <dl className="ny-offer">
          <dt>{t("before")}</dt>
          <dd>{t("kit")}</dd>
          <dt>{t("during")}</dt>
          <dd>{t("send")}</dd>
          <dt>{t("after")}</dt>
          <dd>{t("report")}</dd>
        </dl>
      </section>
      <section className="ny-strip">
        <div className="ny-width">
          <h2>{t("repeat")}</h2>
          <p>{t("pack", { count: pilot.packSize, price: pilot.packFee })}</p>
        </div>
      </section>
    </>
  );
}
