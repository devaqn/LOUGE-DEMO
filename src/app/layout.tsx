import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Playfair_Display } from "next/font/google";
import { Toaster } from "sonner";
import { CASA } from "@/lib/casa";
import "./globals.css";

const display = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700", "900"],
  variable: "--font-playfair",
  display: "swap",
});

const sans = Inter({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${CASA.nome} — Ingressos`,
    template: `%s · ${CASA.nome}`,
  },
  description: `${CASA.chamada}. Ingressos oficiais, entrega na hora por QR Code.`,
  metadataBase: new URL(CASA.url),
  openGraph: {
    type: "website",
    siteName: CASA.nome,
    title: `${CASA.nome} — Ingressos`,
    description: `${CASA.chamada}. Ingresso direto com a casa, sem taxa de plataforma.`,
    images: [{ url: "/logo-lounge.jpeg", width: 800, height: 800 }],
    locale: "pt_BR",
  },
};

export const viewport: Viewport = {
  themeColor: "#08080a",
  // A portaria e usada com o celular na mao, de noite: a barra do
  // navegador some e a tela fica inteira para o visor da camera.
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        {children}
        <Toaster
          position="top-center"
          theme="dark"
          toastOptions={{
            style: {
              background: "var(--color-noite-850)",
              border: "1px solid var(--color-noite-700)",
              color: "var(--color-noite-100)",
            },
          }}
        />
      </body>
    </html>
  );
}
