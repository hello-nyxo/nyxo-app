import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://nyxo.app"),
  title: {
    default: "Nyxo – Bedtime planner",
    template: "%s – Nyxo",
  },
  description:
    "Plan your evening with Nyxo. Explore sleep habits, the upcoming iPhone app and workshop follow-ups for coaches.",
  applicationName: "Nyxo",
  icons: {
    icon: "/images/icon.jpg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
