import type { Metadata } from "next";
import { Caprasimo, Schibsted_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const display = Caprasimo({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--font-caprasimo" });
const body = Schibsted_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-schibsted" });

export const metadata: Metadata = { title: "Homemade Pub Quiz", description: "Make a pub quiz for your own friends and run it from one screen." };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
