import { getTranslations, setRequestLocale } from "next-intl/server";
import { generatePageMetadata } from "@/lib/seo";
import Workspace from "./Workspace";
import "./workspace.css";

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "REPORT" });
  return generatePageMetadata({
    title: t("title"),
    description: t("intro"),
    path: "/dashboard",
    locale,
    noIndex: true,
  });
}
export default async function Dashboard({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <Workspace />;
}
