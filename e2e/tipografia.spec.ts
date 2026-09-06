import { expect, test } from "@playwright/test";

const PESOS = [100, 300, 400, 500, 600, 700, 900];

test("usa Synapsis no site público e na entrada do painel sem transbordar", async ({ page }, informacoesTeste) => {
  for (const rota of ["/", "/bh", "/bh/produto/20", "/bh/carrinho", "/administracao/entrar"]) {
    await page.goto(rota);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    const tipografia = await page.evaluate(() => ({
      corpo: getComputedStyle(document.body).fontFamily,
      titulo: getComputedStyle(document.querySelector("h1")!).fontFamily,
      largura: document.documentElement.scrollWidth,
      janela: window.innerWidth,
    }));

    expect(tipografia.corpo, rota).toMatch(/synapsis/i);
    expect(tipografia.titulo, rota).toMatch(/synapsis/i);
    expect(tipografia.largura, rota).toBeLessThanOrEqual(tipografia.janela);

    if (rota === "/bh" || rota === "/administracao/entrar") {
      await page.screenshot({
        path: informacoesTeste.outputPath(rota === "/bh" ? "cardapio.png" : "entrada-painel.png"),
        fullPage: true,
      });
    }
  }
});

test("carrega os sete pesos reais para texto em português", async ({ page }) => {
  await page.goto("/");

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
  await page.goto("/");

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
