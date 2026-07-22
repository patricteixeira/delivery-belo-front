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

const contextoMultiplasUnidades = {
  ...contextoSessao,
  unidades: [
    contextoSessao.unidades[0],
    {
      id: 2,
      nome: "Belô Café Savassi",
      slug: "savassi",
      papel: "atendente",
    },
  ],
};

interface CenarioAutenticacao {
  contexto?: typeof contextoMultiplasUnidades;
  autenticadoInicialmente?: boolean;
}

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

async function simularApiAutenticacao(
  page: Page,
  {
    contexto = contextoSessao,
    autenticadoInicialmente = false,
  }: CenarioAutenticacao = {},
) {
  let autenticado = autenticadoInicialmente;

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
        json: contexto,
      });
      return;
    }

    if (caminho === "/api/autenticacao/sessao/") {
      await route.fulfill(
        autenticado
          ? {
              status: 200,
              headers: cabecalhosCors,
              json: contexto,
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

  await expect(page).toHaveURL(/\/administracao\/bh\/pedidos$/, {
    timeout: 20_000,
  });
  await expect(
    page.getByRole("heading", { level: 1, name: "Belô Café BH" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "Pedidos" }),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: "Belô Café BH" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Sair" }).click();

  await expect(page).toHaveURL(
    /\/administracao\/entrar\?saida=confirmada$/,
  );
  await expect(page.getByText("Saída confirmada. Até o próximo turno.")).toBeVisible();
});

test("exige escolha entre unidades e adapta a navegação ao papel", async ({
  page,
}) => {
  await simularApiAutenticacao(page, {
    contexto: contextoMultiplasUnidades,
    autenticadoInicialmente: true,
  });

  await page.goto("/administracao");

  await expect(
    page.getByRole("heading", { level: 1, name: "Escolha a unidade" }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Belô Café BH. Gerente de unidade" })
    .click();
  await expect(page).toHaveURL(/\/administracao\/bh\/pedidos$/);
  await expect(page.getByRole("link", { name: "Entrega" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Cardápio" })).toBeVisible();

  await page.getByRole("link", { name: "Trocar unidade" }).click();
  await page
    .getByRole("link", { name: "Belô Café Savassi. Atendimento" })
    .click();
  await expect(page).toHaveURL(/\/administracao\/savassi\/pedidos$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Belô Café Savassi" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Entrega" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Cardápio" })).toHaveCount(0);

  const resultadoAcessibilidade = await new AxeBuilder({ page }).analyze();
  const possuiRolagemHorizontal = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );

  expect(resultadoAcessibilidade.violations).toEqual([]);
  expect(possuiRolagemHorizontal).toBe(false);
});

test("bloqueia slug não vinculado antes de montar o módulo", async ({ page }) => {
  await simularApiAutenticacao(page, { autenticadoInicialmente: true });

  await page.goto("/administracao/outra/pedidos");

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Você não tem acesso a esta unidade",
    }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Pedidos" })).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Ir para Belô Café BH" }),
  ).toBeVisible();
});

test("explica quando a sessão não possui unidade ativa", async ({ page }) => {
  await simularApiAutenticacao(page, {
    contexto: { ...contextoSessao, unidades: [] },
    autenticadoInicialmente: true,
  });

  await page.goto("/administracao");

  await expect(
    page.getByRole("heading", { level: 1, name: "Nenhuma unidade disponível" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Sair" })).toBeEnabled();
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
