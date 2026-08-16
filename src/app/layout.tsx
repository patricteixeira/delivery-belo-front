import "@fontsource-variable/fraunces";
import "@fontsource-variable/public-sans";

import "./globals.css";

// A raiz retém apenas o que é comum ao painel e ao site público: idioma, fontes,
// folha global e o atalho de teclado. Metadata, viewport e provedores pertencem
// a cada área, porque o painel é `noindex` e o site público precisa ser indexado.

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
        {children}
      </body>
    </html>
  );
}
