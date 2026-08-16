import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import LayoutRaiz, { viewport } from "@/app/layout";

describe("acessibilidade do layout raiz", () => {
  it("oferece um atalho de teclado para o conteúdo principal", () => {
    const html = renderToStaticMarkup(
      <LayoutRaiz>
        <main id="conteudo-principal">Conteúdo</main>
      </LayoutRaiz>,
    );

    expect(html).toContain('href="#conteudo-principal"');
    expect(html).toContain("Pular para o conteúdo");
  });

  it("alinha a interface nativa do navegador ao papel do painel", () => {
    expect(viewport.themeColor).toBe("#eee7d8");
    expect(viewport.colorScheme).toBe("light");
  });
});
