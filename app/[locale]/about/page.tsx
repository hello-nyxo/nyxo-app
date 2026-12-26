import { getTranslations, setRequestLocale } from "next-intl/server";
import { generatePageMetadata } from "@/lib/seo";
import { Link } from "@/lib/i18n/navigation";

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "LAUNCH" });
  return generatePageMetadata({
    title: t("about"),
    description: t("history"),
    locale,
    path: "/about",
  });
}

export default async function About({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("LAUNCH");
  return (
    <section className="ny-width ny-paper">
      <h1>{t("about")}</h1>
      <p>{t("history")}</p>
      <p>{t("today")}</p>
      <Link href="/#iphone" className="ny-action">
        {t("ios")}
      </Link>
    </section>
  );
}
