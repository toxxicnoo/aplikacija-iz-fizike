import { PT_Sans, Source_Code_Pro, Titillium_Web } from "next/font/google"
import type { Metadata, Viewport } from "next"
import "./globals.css"

// Fontovi iz dizajn sistema; PT Sans i Source Code Pro imaju i ćirilicu (zaglavlje PDF-a).
const titillium = Titillium_Web({ subsets: ["latin", "latin-ext"], weight: ["600", "700"], variable: "--font-titillium" })
const ptSans = PT_Sans({ subsets: ["latin", "latin-ext", "cyrillic"], weight: ["400", "700"], style: ["normal", "italic"], variable: "--font-ptsans" })
const sourceCode = Source_Code_Pro({ subsets: ["latin", "latin-ext", "cyrillic", "greek"], weight: ["500", "700"], variable: "--font-sourcecode" })

export const metadata: Metadata = {
  title: "FizikaLab — Obrada laboratorijskih merenja",
  description: "Obrada laboratorijskih merenja iz fizike: tabela sa formulama, račun greške, milimetarski grafik i A4 izveštaj za štampu.",
  icons: { icon: "/icon.svg", apple: "/apple-icon.png" },
}

export const viewport: Viewport = { colorScheme: "light", themeColor: "#f4f6f8" }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="sr">
      <body className={`${titillium.variable} ${ptSans.variable} ${sourceCode.variable}`}>{children}</body>
    </html>
  )
}
