"use client";
import Script from "next/script";
import { usePathname } from "@/lib/i18n/navigation";
export default function Analytics() {
  const path = usePathname();
  return path === "/dashboard" ? null : (
    <Script
      src="https://stats.perttu.dev/p.js"
      data-website-id="8f0ebc97-8d98-4cba-8244-c0d2d34cd5e6"
      data-domains="nyxo.app,www.nyxo.app"
      strategy="afterInteractive"
    />
  );
}
