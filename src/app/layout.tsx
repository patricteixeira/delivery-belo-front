import "@fontsource-variable/fraunces";
import "@fontsource-variable/public-sans";
import type { Metadata } from "next";

import { ProvedorConsultas } from "@/provedores/provedor-consultas";

import "./globals.css";

export const metadata: Metadata = {
  title: "Painel administrativo | Belô Café",
  description: "Painel operacional das unidades do Belô Café.",
  robots: {
    index: false,
    follow: false,
  },
};

interface PropriedadesLayoutRaiz {
  children: React.ReactNode;
}

export default function LayoutRaiz({ children }: PropriedadesLayoutRaiz) {
  return (
    <html lang="pt-BR">
      <body>
        <ProvedorConsultas>{children}</ProvedorConsultas>
      </body>
    </html>
  );
}
