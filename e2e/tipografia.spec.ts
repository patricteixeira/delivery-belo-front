import { expect, test } from "@playwright/test";

const PESOS = [100, 300, 400, 500, 600, 700, 900];

test("estende a identidade da Belô da entrada ao carrinho sem transbordar", async ({ page }, informacoesTeste) => {
  for (const rota of ["/", "/bh", "/bh/produto/20", "/bh/carrinho"]) {
    await page.goto(rota);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const navegacao = page.getByRole("navigation", { name: "Site da Belô" });
    await expect(navegacao.getByRole("link", { name: "Início" })).toHaveAttribute("href", "https://belocafeteria.com.br/");

    const tipografia = await page.evaluate(async () => {
      const fontes = await Promise.all([
        document.fonts.load('400 16px "DM Sans"', "Belô Café"),
        document.fonts.load('400 16px "JetBrains Mono"', "Belô Café"),
      ]);
      return {
        corpo: getComputedStyle(document.querySelector("main")!).fontFamily,
        titulo: getComputedStyle(document.querySelector("h1")!).fontFamily,
        fontesCarregadas: fontes.map((familia) => familia.some((fonte) => fonte.status === "loaded")),
        largura: document.documentElement.scrollWidth,
        janela: window.innerWidth,
      };
    });

    expect(tipografia.corpo, rota).toMatch(/^"DM Sans"/);
    expect(tipografia.titulo, rota).toMatch(/^Georgia/);
    expect(tipografia.fontesCarregadas, rota).toEqual([true, true]);
    expect(tipografia.largura, rota).toBeLessThanOrEqual(tipografia.janela);

    if (rota === "/bh") {
      const titulo = page.getByRole("heading", { name: "Cardápio.", level: 1 });
      await expect(titulo).toHaveCSS("font-style", "italic");
      expect(await titulo.evaluate((elemento) => {
        const texto = document.createRange();
        texto.selectNodeContents(elemento);
        return texto.getClientRects().length;
      })).toBe(1);
      const foto = page.getByRole("img", { name: "Xícara de café e bolinho servidos no Belô." });
      await expect(foto).toBeVisible();
      await expect.poll(() => foto.evaluate((imagem: HTMLImageElement) => imagem.naturalWidth)).toBeGreaterThan(0);
      await expect(page.getByRole("link", { name: "Montar Espresso" })).toHaveCSS("border-top-left-radius", "32px");
      await page.screenshot({
        path: informacoesTeste.outputPath("cardapio.png"),
      });
    }
  }
});

test("carrega os sete pesos reais para texto em português", async ({ page }) => {
  await page.goto("/administracao/entrar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-family", /synapsis/i);

  const faces = await page.evaluate(async (pesos) => {
    const familia = getComputedStyle(document.body).fontFamily.split(",")[0];
    return Promise.all(pesos.map(async (peso) => {
      const fontes = await document.fonts.load(`${peso} 32px ${familia}`, "Belô Café — Pão, açúcar e café");
      return fontes.map((fonte) => ({
        familia: fonte.family,
        peso: fonte.weight,
        estado: fonte.status,
      }));
    }));
  }, PESOS);

  for (const [indice, fontes] of faces.entries()) {
    expect(fontes).toHaveLength(1);
    expect(fontes[0]?.familia).toMatch(/synapsis/i);
    expect(fontes[0]?.peso).toBe(String(PESOS[indice]));
    expect(fontes[0]?.estado).toBe("loaded");
  }
});

test("mantém relógios e valores alinhados com algarismos tabulares nativos", async ({ page }) => {
  await page.goto("/administracao/entrar");

  const medidas = await page.evaluate(async (pesos) => {
    const relogio = document.createElement("time");
    relogio.style.cssText = "position:fixed;visibility:hidden;font-size:32px;width:max-content;letter-spacing:0";
    document.body.append(relogio);
    const resultados = [];

    for (const peso of pesos) {
      relogio.style.fontWeight = String(peso);
      const estilo = getComputedStyle(relogio);
      await document.fonts.load(`${peso} 32px ${estilo.fontFamily.split(",")[0]}`);
      const larguras = ["1111", "4444", "8888", "0123", "4567", "8901"].map((numero) => {
        relogio.textContent = numero;
        return relogio.getBoundingClientRect().width;
      });
      resultados.push({ familia: estilo.fontFamily, diferenca: Math.max(...larguras) - Math.min(...larguras) });
    }

    relogio.remove();
    return resultados;
  }, PESOS);

  for (const medida of medidas) {
    expect(medida.familia).toMatch(/synapsis/i);
    expect(medida.diferenca).toBeLessThan(0.1);
  }
});
