import type { Metadata } from "next";
import { JetBrains_Mono, Outfit } from "next/font/google";
import "./styles.css";

// The same pairing Monid uses: JetBrains Mono for the interface, Outfit for the headline.
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-mono", display: "swap" });
const display = Outfit({ subsets: ["latin"], weight: ["600"], variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  title: "Terminal Zero",
  description: "A research terminal that answers with screens: stocks, crypto, prediction markets and SEO, paid per call through Monid.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={mono.variable + " " + display.variable}>
      <body>{children}</body>
    </html>
  );
}
