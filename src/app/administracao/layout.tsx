import type { Metadata, Viewport } from "next";

import { ProvedorConsultas } from "@/provedores/provedor-consultas";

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

interface PropriedadesLayoutAdministracao {
  children: React.ReactNode;
}

export default function LayoutAdministracao({
  children,
}: PropriedadesLayoutAdministracao) {
  return <ProvedorConsultas>{children}</ProvedorConsultas>;
}
