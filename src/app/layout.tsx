import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ContribSignal — find the issue, check the signal",
  description:
    "Find open source issues and inspect pull requests, claim comments, and contribution rules before you start.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
