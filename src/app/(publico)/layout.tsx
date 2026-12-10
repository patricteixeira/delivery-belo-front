import type { Metadata, Viewport } from "next";

import "./publico.css";

export const metadata: Metadata = {
  title: "Belô Café",
  description:
    "Cardápio e pedidos das casas do Belô Café em Belo Horizonte e São Paulo.",
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#fdf7ec",
};

interface PropriedadesLayoutPublico {
  children: React.ReactNode;
}

export default function LayoutPublico({ children }: PropriedadesLayoutPublico) {
  return (
    <div className="publico">
      <header className="publico-cabecalho">
        <div className="publico-cabecalho-interno">
          <a className="publico-marca" href="https://belocafeteria.com.br/" aria-label="Belô Café — início">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/cardapio/identidade/belo.webp" width="47" height="34" alt="Belô Café" />
          </a>
          <nav aria-label="Site da Belô">
            <a href="https://belocafeteria.com.br/">Início</a>
            <a href="https://belocafeteria.com.br/bh/">BH</a>
            <a href="https://belocafeteria.com.br/sp/">SP</a>
          </nav>
        </div>
      </header>
      {children}
    </div>
  );
}
