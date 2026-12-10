import localFont from "next/font/local";

import { AvisoHomologacao } from "@/infraestrutura/ambiente/aviso-homologacao";

import "./globals.css";

// Cada documento HTML usa o nonce da requisição em vez de HTML pré-renderizado.
export const dynamic = "force-dynamic";

// Entrega Synapsis de 06/09/2026: cada peso usa sua própria face estática.
const synapsis = localFont({
  src: [
    { path: "./fontes/Synapsis-Thin.woff2", weight: "100", style: "normal" },
    { path: "./fontes/Synapsis-Light.woff2", weight: "300", style: "normal" },
    { path: "./fontes/Synapsis-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fontes/Synapsis-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fontes/Synapsis-Semibold.woff2", weight: "600", style: "normal" },
    { path: "./fontes/Synapsis-Bold.woff2", weight: "700", style: "normal" },
    { path: "./fontes/Synapsis-Black.woff2", weight: "900", style: "normal" },
  ],
  display: "swap",
  variable: "--fonte-synapsis",
  // Carrega apenas os pesos usados na página, sem antecipar os sete arquivos.
  preload: false,
  fallback: ["Avenir Next", "Segoe UI", "sans-serif"],
});

// A raiz retém apenas o que é comum ao painel e ao site público: idioma, fontes,
// folha global e o atalho de teclado. Metadata, viewport e provedores pertencem
// a cada área, porque o painel é `noindex` e o site público precisa ser indexado.

interface PropriedadesLayoutRaiz {
  children: React.ReactNode;
}

export default function LayoutRaiz({ children }: PropriedadesLayoutRaiz) {
  return (
    <html className={synapsis.variable} lang="pt-BR">
      <body>
        <a className="atalho-conteudo" href="#conteudo-principal">
          Pular para o conteúdo
        </a>
        <AvisoHomologacao ambiente={process.env.NEXT_PUBLIC_AMBIENTE} />
        {children}
      </body>
    </html>
  );
}
