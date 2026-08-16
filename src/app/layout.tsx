import "@fontsource-variable/fraunces";
import "@fontsource-variable/public-sans";
import type { Metadata, Viewport } from "next";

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

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#eee7d8",
};

interface PropriedadesLayoutRaiz {
  children: React.ReactNode;
}

export default function LayoutRaiz({ children }: PropriedadesLayoutRaiz) {
  return (
    <html lang="pt-BR">
      <body>
        <a className="atalho-conteudo" href="#conteudo-principal">
          Pular para o conteúdo
        </a>
        <ProvedorConsultas>{children}</ProvedorConsultas>
      </body>
    </html>
  );
}
