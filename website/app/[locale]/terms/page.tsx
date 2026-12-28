import { getTranslations, setRequestLocale } from "next-intl/server";
import { generatePageMetadata } from "@/lib/seo";
import { inbox } from "@/lib/launch";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "PREVIEW" });
  return generatePageMetadata({
    title: t("terms_TITLE"),
    description: t("notice"),
    locale,
    path: "/terms",
  });
}

export default async function Preview({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("PREVIEW");
  return (
    <section className="ny-width ny-paper">
      <h1>{t("terms_TITLE")}</h1>
      <p>{t("notice")}</p>
      <p>{t("terms1")}</p>
      <p>{t("terms2")}</p>
      <p>{t("terms3")}</p>
      <a href={"mailto:" + inbox}>{inbox}</a>
    </section>
  );
}
