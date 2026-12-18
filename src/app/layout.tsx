import type { Metadata } from "next";
import "./styles.css";

export const metadata: Metadata = {
  title: "Terminal Zero",
  description: "A market terminal that answers with screens: stocks, crypto and prediction markets, paid per call through Monid.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
