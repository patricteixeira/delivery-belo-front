import localFont from "next/font/local";

import "./globals.css";

// Nohemi em arquivo variável: um único binário cobre o eixo wght de 100 a 900, o que
// preserva os pesos fracionários do sistema sem arredondar para as instâncias estáticas.
const nohemi = localFont({
  src: "./fontes/Nohemi-VF.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--fonte-nohemi",
  fallback: ["Avenir Next", "Segoe UI", "sans-serif"],
});

// Família separada, com os dez algarismos e nada mais, porque o Nohemi desenha números
// proporcionais e não oferece `tnum`. Declarada antes do Nohemi na pilha de
// `font-family`, ela cobre os dígitos e deixa todo o resto para a face de texto — a
// substituição glifo a glifo só é garantida entre famílias distintas, não entre faces
// da mesma família. Ver `scripts/gerar-fonte-tabular.py`.
const nohemiTabular = localFont({
  src: "./fontes/Nohemi-Tabular.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--fonte-nohemi-tabular",
  // Sem isto o Next injeta uma face de sistema logo depois da tabular. Como ela tem o
  // alfabeto inteiro, capturaria todas as letras antes de a vez chegar ao Nohemi.
  adjustFontFallback: false,
});

// A raiz retém apenas o que é comum ao painel e ao site público: idioma, fontes,
// folha global e o atalho de teclado. Metadata, viewport e provedores pertencem
// a cada área, porque o painel é `noindex` e o site público precisa ser indexado.

interface PropriedadesLayoutRaiz {
  children: React.ReactNode;
}

export default function LayoutRaiz({ children }: PropriedadesLayoutRaiz) {
  return (
    <html
      className={`${nohemiTabular.variable} ${nohemi.variable}`}
      lang="pt-BR"
    >
      <body>
        <a className="atalho-conteudo" href="#conteudo-principal">
          Pular para o conteúdo
        </a>
        {children}
      </body>
    </html>
  );
}
