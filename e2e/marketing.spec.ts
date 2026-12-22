import { expect, test } from "@playwright/test";

test("a gerência revisa aniversários e o cadastro público abre sem adesão automática", async ({
  page,
}) => {
  const origem = "http://127.0.0.1:" + (process.env.PORTA_E2E ?? "3100");
  const escritas: string[] = [];
  await page.route("http://127.0.0.1:8000/api/**", async (rota) => {
    const caminho = new URL(rota.request().url()).pathname;
    const headers = {
      "Access-Control-Allow-Origin": origem,
      "Access-Control-Allow-Credentials": "true",
      "Cache-Control": "no-store",
    };
    if (rota.request().method() === "POST") escritas.push(caminho);
    if (caminho === "/api/autenticacao/sessao/")
      return rota.fulfill({
        headers,
        json: {
          usuario: {
            id: 7,
            nome_usuario: "gestao",
            nome_completo: "Gestão",
            email: "teste@example.org",
          },
          unidades: [
            { id: 1, slug: "bh", nome: "Belô BH", papel: "gerente_unidade" },
          ],
        },
      });
    if (caminho === "/api/administracao/unidades/bh/marketing/")
      return rota.fulfill({
        headers,
        json: {
          email_pronto: true,
          publicos: { todos: 2, "30": 1, "60": 0, "90": 0, aniversario: 0 },
          campanhas: [],
          contatos: [],
        },
      });
    if (caminho === "/api/unidades/bh/marketing/")
      return rota.fulfill({
        headers,
        json: {
          nome: "Belô BH",
          email_pronto: true,
          whatsapp: "+5531999999999",
          aceite: "Quero receber ofertas da Belô pelo WhatsApp",
        },
      });
    return rota.fulfill({ headers, status: 404, json: {} });
  });
  const semRolagemLateral = async () =>
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
    ).toBeTruthy();
  await page.goto("/administracao/bh/marketing");
  await page.getByRole("button", { name: "Nova campanha" }).click();
  await page.getByLabel("Quem vai receber?").selectOption("aniversario");
  await page.getByLabel("Assunto do e-mail").fill("Parabéns!");
  await page
    .getByLabel("Mensagem", { exact: true })
    .fill("Hoje o café é especial.");
  await semRolagemLateral();
  await page.getByRole("button", { name: "Revisar campanha" }).click();
  await expect(
    page.getByRole("button", { name: "Ativar aniversários" }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Divulgar cadastro" }).click();
  await expect(
    page.getByRole("link", { name: "Baixar QR Code de BH" }),
  ).toHaveAttribute("href", "/marketing/novidades-bh.png");
  await semRolagemLateral();
  const manual = await page.request.get("/marketing/manual-belo.pdf");
  expect(manual.headers()["content-type"]).toContain("application/pdf");
  await page.goto("/bh/novidades");
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await expect(
    page.getByRole("button", { name: "Receber e-mail de confirmação" }),
  ).toBeDisabled();
  await semRolagemLateral();
  expect(escritas).toEqual([]);
});
