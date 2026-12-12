import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "文語読み — Classical Japanese & KJV Gospel of John",
  description:
    "Read the Gospel of John (chapters 1–21) in the classical Japanese Bible alongside the King James Version, with furigana, verse-by-verse sync, and English glosses from JMdict.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
