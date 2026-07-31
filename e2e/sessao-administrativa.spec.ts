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

type EstadoOperacionalE2e =
  | "confirmado"
  | "em_preparo"
  | "pronto"
  | "concluido";

interface CenarioAutenticacao {
  contexto?: typeof contextoMultiplasUnidades;
  autenticadoInicialmente?: boolean;
  filaVazia?: boolean;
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
    filaVazia = true,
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

  if (filaVazia) {
    await page.route(
      `${origemApi}/api/administracao/unidades/**`,
      async (route) => {
        if (route.request().method() === "OPTIONS") {
          await responderPreflight(route);
          return;
        }

        const caminho = new URL(route.request().url()).pathname;
        if (
          route.request().method() === "GET" &&
          caminho.endsWith("/pedidos/")
        ) {
          const slug = caminho.split("/")[4] ?? "bh";
          await route.fulfill({
            status: 200,
            headers: cabecalhosCors,
            json: {
              unidade: {
                id: slug === "savassi" ? 2 : 1,
                nome:
                  slug === "savassi" ? "Belô Café Savassi" : "Belô Café BH",
                slug,
              },
              pedidos: [],
            },
          });
          return;
        }

        await route.abort("failed");
      },
    );
  }
}

async function simularFilaOperacional(page: Page) {
  let estado: EstadoOperacionalE2e = "confirmado";
  const pedidoBase = {
    id: 42,
    numero: "BH-042",
    tipo_entrega: "entrega",
    cliente: { nome: "Maria Silva", telefone: "+5531999999999" },
    endereco: {
      cep: "30110-000",
      logradouro: "Rua da Bahia",
      numero: "100",
      complemento: "Sala 2",
      bairro: "Centro",
      cidade: "Belo Horizonte",
    },
    observacoes: "Entregar na recepção",
    valores: {
      subtotal: "30.00",
      desconto: "0.00",
      taxa_entrega: "0.00",
      total: "30.00",
    },
    tempo_estimado_min: 20,
    itens: [
      {
        id: 81,
        nome: "Pão de queijo recheado",
        preco_unitario: "12.00",
        quantidade: 2,
        observacao: "Sem cebola",
        adicionais: [
          { id: 95, nome: "Queijo extra", acrescimo_preco: "3.00" },
        ],
      },
    ],
    criado_em: "2026-07-14T12:30:00-03:00",
    atualizado_em: "2026-07-14T12:31:00-03:00",
  };

  await page.route(
    `${origemApi}/api/administracao/unidades/**`,
    async (route) => {
      const requisicao = route.request();
      const caminho = new URL(requisicao.url()).pathname;

      if (requisicao.method() === "OPTIONS") {
        await responderPreflight(route);
        return;
      }

      if (
        requisicao.method() === "GET" &&
        caminho === "/api/administracao/unidades/bh/pedidos/"
      ) {
        await route.fulfill({
          status: 200,
          headers: cabecalhosCors,
          json: {
            unidade: { id: 1, nome: "Belô Café BH", slug: "bh" },
            pedidos:
              estado === "concluido" ? [] : [{ ...pedidoBase, estado }],
          },
        });
        return;
      }

      if (
        requisicao.method() === "PATCH" &&
        caminho ===
          "/api/administracao/unidades/bh/pedidos/42/estado/"
      ) {
        expect(requisicao.headers()["x-csrftoken"]).toBe("token-rotacionado");
        const corpo = requisicao.postDataJSON() as {
          estado: EstadoOperacionalE2e;
        };
        const transicoes: Record<EstadoOperacionalE2e, EstadoOperacionalE2e> = {
          confirmado: "em_preparo",
          em_preparo: "pronto",
          pronto: "concluido",
          concluido: "concluido",
        };
        const proximoEstado = transicoes[estado];
        expect(corpo).toEqual({ estado: proximoEstado });
        estado = proximoEstado;
        await route.fulfill({
          status: 200,
          headers: cabecalhosCors,
          json: { ...pedidoBase, estado },
        });
        return;
      }

      await route.abort("failed");
    },
  );
}

async function simularConfiguracaoEntrega(page: Page) {
  const alteracoesRecebidas: unknown[] = [];
  let configuracao = {
    aceita_retirada: true,
    aceita_entrega: true,
    modo_frete: "fixo",
    valor_frete: "9.50",
    faixas_frete: [] as { ate_subtotal: string; valor: string }[],
    tempo_estimado_retirada_min: 20,
    tempo_estimado_entrega_min: 50,
  };

  await page.route(
    `${origemApi}/api/administracao/unidades/**`,
    async (route) => {
      const requisicao = route.request();
      const caminho = new URL(requisicao.url()).pathname;

      if (requisicao.method() === "OPTIONS") {
        await responderPreflight(route);
        return;
      }

      if (
        caminho ===
        "/api/administracao/unidades/bh/configuracao-entrega/"
      ) {
        if (requisicao.method() === "GET") {
          await route.fulfill({
            status: 200,
            headers: cabecalhosCors,
            json: configuracao,
          });
          return;
        }

        if (requisicao.method() === "PATCH") {
          expect(requisicao.headers()["x-csrftoken"]).toBe("token-rotacionado");
          alteracoesRecebidas.push(requisicao.postDataJSON());
          configuracao = {
            ...configuracao,
            ...requisicao.postDataJSON(),
          };
          await route.fulfill({
            status: 200,
            headers: cabecalhosCors,
            json: configuracao,
          });
          return;
        }
      }

      await route.abort("failed");
    },
  );

  return alteracoesRecebidas;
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
    page.getByRole("heading", { level: 2, name: "Fila de pedidos" }),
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
  await expect(
    page.getByRole("heading", { level: 2, name: "Fila de pedidos" }),
  ).toHaveCount(0);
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

test("leva um pedido por todo o fluxo humano e mantém o quadro acessível", async ({
  page,
}) => {
  await simularApiAutenticacao(page, { filaVazia: false });
  await simularFilaOperacional(page);

  await page.goto("/administracao");
  await page.getByRole("textbox", { name: "Identificador" }).fill("maria");
  await page.getByLabel("Senha").fill("segredo");
  await page.getByRole("button", { name: "Entrar" }).click();

  await expect(page).toHaveURL(/\/administracao\/bh\/pedidos$/);
  await expect(
    page.getByLabel("Pedidos confirmados").getByText("BH-042", { exact: true }),
  ).toBeVisible();
  await page.getByText("Ver detalhes do pedido BH-042").click();
  await expect(page.getByText("Maria Silva")).toBeVisible();
  await expect(page.getByText("Queijo extra (+ R$ 3,00)")).toBeVisible();

  const resultadoAcessibilidade = await new AxeBuilder({ page }).analyze();
  const possuiRolagemHorizontal = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(resultadoAcessibilidade.violations).toEqual([]);
  expect(possuiRolagemHorizontal).toBe(false);

  await page
    .getByRole("button", { name: "Iniciar preparo do pedido BH-042" })
    .click();
  await expect(
    page.getByLabel("Pedidos em preparo").getByText("BH-042", { exact: true }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Marcar como pronto o pedido BH-042" })
    .click();
  await expect(
    page.getByLabel("Pedidos prontos").getByText("BH-042", { exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Concluir pedido BH-042" }).click();
  await expect(page.getByText("Retirar BH-042 da fila operacional?")).toBeVisible();
  await page.getByRole("button", { name: "Confirmar conclusão" }).click();

  await expect(page.getByText("Nenhum pedido aguardando ação")).toBeVisible();
  await expect(page.getByText("BH-042", { exact: true })).toHaveCount(0);
});

test("configura o frete por faixa e confirma a persistência acessível", async ({
  page,
  context,
}) => {
  await context.addCookies([
    {
      name: "csrftoken",
      value: "token-rotacionado",
      domain: "127.0.0.1",
      path: "/",
      sameSite: "Lax",
    },
  ]);
  await simularApiAutenticacao(page, {
    autenticadoInicialmente: true,
    filaVazia: false,
  });
  const alteracoesRecebidas = await simularConfiguracaoEntrega(page);

  await page.goto("/administracao/bh/configuracao-entrega");

  await expect(
    page.getByRole("heading", { level: 2, name: "Configuração de entrega" }),
  ).toBeVisible();
  await page.getByRole("radio", { name: "Frete grátis" }).click();
  await page.getByRole("button", { name: "Salvar configuração" }).click();
  await expect(page.getByRole("status")).toHaveText("Configuração salva");

  await page.getByRole("radio", { name: "Frete fixo" }).click();
  await page.getByRole("textbox", { name: "Valor do frete fixo" }).fill("12");
  await page.getByRole("button", { name: "Salvar configuração" }).click();
  await expect(page.getByRole("status")).toHaveText("Configuração salva");

  await page.getByRole("radio", { name: "Frete por faixa" }).click();
  await page.getByRole("button", { name: "Adicionar faixa" }).click();
  await page.getByRole("button", { name: "Adicionar faixa" }).click();
  await page.getByRole("textbox", { name: "Subtotal até — faixa 1" }).fill("100");
  await page.getByRole("textbox", { name: "Valor do frete — faixa 1" }).fill("4");
  await page.getByRole("textbox", { name: "Subtotal até — faixa 2" }).fill("50");
  await page.getByRole("textbox", { name: "Valor do frete — faixa 2" }).fill("8");
  await page.getByRole("button", { name: "Salvar configuração" }).click();

  await expect(page.getByRole("status")).toHaveText("Configuração salva");
  await expect(
    page.getByRole("button", { name: "Salvar configuração" }),
  ).toBeDisabled();
  expect(alteracoesRecebidas).toEqual([
    { modo_frete: "gratis", valor_frete: "0.00" },
    { modo_frete: "fixo", valor_frete: "12.00" },
    {
      modo_frete: "por_faixa",
      valor_frete: "0.00",
      faixas_frete: [
        { ate_subtotal: "50.00", valor: "8.00" },
        { ate_subtotal: "100.00", valor: "4.00" },
      ],
    },
  ]);

  await page.reload();
  await expect(page.getByRole("radio", { name: "Frete por faixa" })).toBeChecked();
  await expect(
    page.getByRole("textbox", { name: "Subtotal até — faixa 1" }),
  ).toHaveValue("50.00");
  await expect(
    page.getByRole("textbox", { name: "Subtotal até — faixa 2" }),
  ).toHaveValue("100.00");
  const resultadoAcessibilidade = await new AxeBuilder({ page }).analyze();
  const possuiRolagemHorizontal = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(resultadoAcessibilidade.violations).toEqual([]);
  expect(possuiRolagemHorizontal).toBe(false);
});
