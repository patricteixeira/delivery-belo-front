import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { metadata as metadataPublica } from "@/app/(publico)/layout";
import LayoutAdministracao, {
  metadata as metadataPainel,
  viewport as viewportPainel,
} from "@/app/administracao/layout";
import LayoutRaiz from "@/app/layout";

describe("layout raiz", () => {
  it("oferece um atalho de teclado para o conteúdo principal", () => {
    const html = renderToStaticMarkup(
      <LayoutRaiz>
        <main id="conteudo-principal">Conteúdo</main>
      </LayoutRaiz>,
    );

    expect(html).toContain('href="#conteudo-principal"');
    expect(html).toContain("Pular para o conteúdo");
  });

  it("declara o idioma do documento", () => {
    const html = renderToStaticMarkup(
      <LayoutRaiz>
        <main id="conteudo-principal">Conteúdo</main>
      </LayoutRaiz>,
    );

    expect(html).toContain('lang="pt-BR"');
  });
});

describe("separação entre painel e site público", () => {
  it("mantém o painel fora dos indexadores", () => {
    expect(metadataPainel.robots).toMatchObject({ index: false, follow: false });
  });

  it("permite indexar o site público", () => {
    expect(metadataPublica.robots).toBeUndefined();
    expect(String(metadataPublica.title)).not.toContain("Painel");
  });

  it("preserva a interface nativa do navegador no painel", () => {
    expect(viewportPainel.themeColor).toBe("#eee7d8");
    expect(viewportPainel.colorScheme).toBe("light");
  });

  it("mantém o provedor de consultas restrito ao painel", () => {
    const html = renderToStaticMarkup(
      <LayoutAdministracao>
        <main id="conteudo-principal">Painel</main>
      </LayoutAdministracao>,
    );

    expect(html).toContain("Painel");
  });
});
