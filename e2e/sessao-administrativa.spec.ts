import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Route } from "@playwright/test";

const origemApi = "http://127.0.0.1:8000";
const cabecalhosCors = {
  "Access-Control-Allow-Credentials": "true",
  "Access-Control-Allow-Origin": "http://127.0.0.1:3100",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
};
const contextoSessao = {
  usuario: {
    id: 7,
    nome_usuario: "maria",
    nome_completo: "Maria Silva",
    email: "maria@exemplo.com.br",
  },
  unidades: [
    {
      id: 1,
      nome: "Belô Café BH",
      slug: "bh",
      papel: "gerente_unidade",
    },
  ],
};

function responderPreflight(route: Route) {
  return route.fulfill({
    status: 204,
    headers: {
      ...cabecalhosCors,
      "Access-Control-Allow-Headers": "Content-Type, X-CSRFToken",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
    },
  });
}

async function simularApiAutenticacao(page: Page) {
  let autenticado = false;

  await page.route(`${origemApi}/api/autenticacao/**`, async (route) => {
    const requisicao = route.request();
    const caminho = new URL(requisicao.url()).pathname;

    if (requisicao.method() === "OPTIONS") {
      await responderPreflight(route);
      return;
    }

    if (caminho === "/api/autenticacao/csrf/") {
      await route.fulfill({
        status: 200,
        headers: {
          ...cabecalhosCors,
          "Set-Cookie": "csrftoken=token-inicial; Path=/; SameSite=Lax",
        },
        json: { estado: "csrf_configurado" },
      });
      return;
    }

    if (caminho === "/api/autenticacao/entrar/") {
      expect(requisicao.headers()["x-csrftoken"]).toBe("token-inicial");
      expect(requisicao.postDataJSON()).toEqual({
        identificador: "maria",
        senha: "segredo",
      });
      autenticado = true;
      await route.fulfill({
        status: 200,
        headers: {
          ...cabecalhosCors,
          "Set-Cookie": "csrftoken=token-rotacionado; Path=/; SameSite=Lax",
        },
        json: contextoSessao,
      });
      return;
    }

    if (caminho === "/api/autenticacao/sessao/") {
      await route.fulfill(
        autenticado
          ? {
              status: 200,
              headers: cabecalhosCors,
              json: contextoSessao,
            }
          : {
              status: 401,
              headers: cabecalhosCors,
              json: {
                erro: {
                  codigo: "NAO_AUTENTICADO",
                  mensagem: "Autenticação necessária.",
                },
              },
            },
      );
      return;
    }

    if (caminho === "/api/autenticacao/sair/") {
      expect(requisicao.headers()["x-csrftoken"]).toBe("token-rotacionado");
      autenticado = false;
      await route.fulfill({
        status: 204,
        headers: cabecalhosCors,
      });
      return;
    }

    await route.abort("failed");
  });
}

test("entra, retoma a sessão após recarga e confirma a saída", async ({
  page,
}) => {
  await simularApiAutenticacao(page);

  await page.goto("/administracao");

  await expect(page).toHaveURL(
    /\/administracao\/entrar\?retorno=%2Fadministracao$/,
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "Entrar no painel" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar" })).toBeEnabled();

  await page.getByRole("textbox", { name: "Identificador" }).fill("maria");
  await page.getByLabel("Senha").fill("segredo");
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page).toHaveURL(/\/administracao$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Olá, Maria Silva" }),
  ).toBeVisible();
  await expect(page.getByText("Belô Café BH")).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: "Olá, Maria Silva" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Sair" }).click();

  await expect(page).toHaveURL(
    /\/administracao\/entrar\?saida=confirmada$/,
  );
  await expect(page.getByText("Saída confirmada. Até o próximo turno.")).toBeVisible();
});

test("mantém a entrada acessível e sem rolagem horizontal", async ({ page }) => {
  await simularApiAutenticacao(page);
  await page.goto("/administracao/entrar");
  await expect(page.getByRole("button", { name: "Entrar" })).toBeEnabled();

  const resultadoAcessibilidade = await new AxeBuilder({ page }).analyze();
  const possuiRolagemHorizontal = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );

  expect(resultadoAcessibilidade.violations).toEqual([]);
  expect(possuiRolagemHorizontal).toBe(false);
});
