import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "文語読み — Classical Japanese & KJV or BSB Bible",
  description:
    "Read Genesis, Exodus, Leviticus and the complete New Testament in the classical Japanese Bible alongside the King James Version or Berean Standard Bible verse by verse.",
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
