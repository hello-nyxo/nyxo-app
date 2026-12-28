import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";

export default function Footer() {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <footer className="ny-footer">
      <div className="ny-width">
        <span>© {new Date().getFullYear()} Fenrir Digital Oy</span>
        <Link href="/about">{t("NAVIGATION.ABOUT")}</Link>
        <Link href="/partners">{t("NAVIGATION.PARTNERS")}</Link>
        <a href={locale === "fi" ? "/fi/dashboard" : "/dashboard"}>{t("PARTNER.dashboard")}</a>
        <Link href="/sleep">{t("NAVIGATION.SLEEP_GUIDES")}</Link>
        <Link href="/coaching">{t("NAVIGATION.COACHING")}</Link>
        <Link href="/blog">{t("NAVIGATION.BLOG")}</Link>
        <Link href="/privacy">{t("FOOTER.PRIVACY")}</Link>
        <Link href="/terms">{t("FOOTER.TERMS")}</Link>
        <a href="https://github.com/hello-nyxo/nyxo-app">GitHub</a>
      </div>
    </footer>
  );
}
