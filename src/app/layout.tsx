import type { Metadata } from "next";
import { Handjet, Schibsted_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { LanguageProvider } from "@/components/admin/Language";
import { getStrings, uiLanguage } from "@/components/admin/language.server";
import "./globals.css";

const display = Handjet({ subsets: ["latin", "latin-ext"], variable: "--font-handjet" });
const body = Schibsted_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-schibsted" });

export async function generateMetadata(): Promise<Metadata> {
  return { title: "Homemade Pub Quiz", description: (await getStrings()).appDescription };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const language = await uiLanguage();
  return (
    <html lang={language} className={`${display.variable} ${body.variable}`}>
      <body>
        <LanguageProvider language={language}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
