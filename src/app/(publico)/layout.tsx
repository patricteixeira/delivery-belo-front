import type { Metadata, Viewport } from "next";

import "./publico.css";

export const metadata: Metadata = {
  title: "Belô Café",
  description:
    "Cardápio e pedidos das casas do Belô Café em Belo Horizonte e São Paulo.",
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#eee7d8",
};

interface PropriedadesLayoutPublico {
  children: React.ReactNode;
}

export default function LayoutPublico({ children }: PropriedadesLayoutPublico) {
  return <div className="publico">{children}</div>;
}
