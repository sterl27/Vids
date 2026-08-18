import type { Metadata } from "next";
import { Bebas_Neue, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const bebas = Bebas_Neue({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-bebas",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
});

const grotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-grotesk",
});

export const metadata: Metadata = {
  title: "Alic3X Tutor",
  description:
    "Music production tutor on the Hermes stack — routed models, Pinecone recall, live Ableton bridge.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // The font variables must sit on <html>, not <body>: the Tailwind @theme
    // tokens that reference them (--font-display etc.) are declared on :root,
    // and a :root custom property whose var() is only defined on a descendant
    // is invalid at computed-value time — every element then inherits an empty
    // value and silently falls back to the default sans stack.
    <html
      lang="en"
      className={`${bebas.variable} ${jetbrains.variable} ${grotesk.variable}`}
    >
      <body className="console-grain min-h-screen">{children}</body>
    </html>
  );
}
