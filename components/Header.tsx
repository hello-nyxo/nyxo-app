"use client";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/lib/i18n/navigation";

export default function Header() {
  const t = useTranslations("NAVIGATION");
  const locale = useLocale();
  const path = usePathname();
  const other = locale === "fi" ? "en" : "fi";
  return (
    <header className="ny-nav">
      <nav className="ny-width" aria-label={t("PRIMARY")}>
        <Link href="/" className="ny-logo">
          Nyxo
        </Link>
        <Link href="/#iphone">{t("APP")}</Link>
        <Link
          href="/partners"
          aria-current={path === "/partners" ? "page" : undefined}
        >
          {t("PARTNERS")}
        </Link>
        <Link href="/coaching" aria-current={path === "/coaching" ? "page" : undefined}>
          {t("COACHING")}
        </Link>
        <Link className="ny-wide" href="/sleep">
          {t("SLEEP_GUIDES")}
        </Link>
        <Link className="ny-wide" href="/blog">
          {t("BLOG")}
        </Link>
        <Link
          href={path.startsWith("/blog/") ? "/blog" : path}
          locale={other}
          lang={other}
          aria-label={t("LANGUAGE_NAMES." + other)}
        >
          {other.toUpperCase()}
        </Link>
      </nav>
    </header>
  );
}
