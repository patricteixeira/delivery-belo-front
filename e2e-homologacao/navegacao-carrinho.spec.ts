import { expect, test } from "@playwright/test";

for (const largura of [390, 1440]) {
  test(`fecha o produto ao ver o pedido e voltar ao cardápio em ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 900 });
    await page.goto("/bh");
    const abrirProduto = page.getByRole("article", { name: "Mix Belô", exact: true }).getByRole("link");
    await abrirProduto.click();
    const dialogo = page.getByRole("dialog", { name: "Detalhe do produto" });
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole("button", { name: /Adicionar ao pedido/ }).click();
    await dialogo.getByRole("link", { name: /Ver o pedido/ }).click();
    await expect(page).toHaveURL(/\/bh\/carrinho$/);
    await expect(dialogo).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Mix Belô", exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Finalizar pedido", exact: true }).click();
    await expect(page).toHaveURL(/\/bh\/finalizar$/);
    const telefone = page.getByRole("textbox", { name: "Telefone", exact: true });
    await telefone.fill("31993086505");
    await telefone.press("Tab");
    await expect(telefone).toHaveValue("+55 31 993086505");
    await telefone.fill("+55 (31) 99308-6505");
    await telefone.press("Tab");
    await expect(telefone).toHaveValue("+55 31 993086505");

    // O histórico restaura o produto; o link de retorno também deve fechar a sobreposição.
    await page.goBack();
    await page.goBack();
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole("link", { name: "Voltar ao cardápio", exact: true }).click();
    await expect(page).toHaveURL(/\/bh$/);
    await expect(dialogo).toHaveCount(0);
    await abrirProduto.click();
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole("button", { name: "Fechar", exact: true }).click();
    await expect(page).toHaveURL(/\/bh$/);
    await expect(dialogo).toHaveCount(0);
  });
}
