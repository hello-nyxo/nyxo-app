import Library from "@/components/Library";
import FeaturePreview from "@/components/FeaturePreview";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/lib/i18n/navigation";
import { generatePageMetadata, generateWebSiteJsonLd } from "@/lib/seo";
import ContactDraft from "@/components/ContactDraft";
import Planner from "@/components/Planner";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "LAUNCH" });
  return generatePageMetadata({
    title: t("meta"),
    description: t("intro"),
    path: "/",
    locale,
  });
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("LAUNCH");
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(generateWebSiteJsonLd(t("intro"))),
        }}
      />
      <Planner />
      <Library locale={locale} />
      <section className="ny-width ny-grid ny-paper ny-app" id="iphone">
        <div>
          <h2>{t("appTitle")}</h2>
          <p>{t("app")}</p>
          <dl className="ny-offer">
          <dt>{t("free")}</dt>
          <dd>{t("included")}</dd>
          <dt>Nyxo Pro</dt>
          <dd>{t("pro")}</dd>
          <dd className="ny-footnote">{t("pricing")}</dd>
          </dl>
          <ContactDraft />
        </div>
        <FeaturePreview />
      </section>
      <section className="ny-strip">
        <div className="ny-width">
          <h2>{t("partner")}</h2>
          <Link className="ny-action" href="/partners">
            {t("link")}
          </Link>
        </div>
      </section>
    </>
  );
}
