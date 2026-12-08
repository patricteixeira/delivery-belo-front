import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { expect, test, type Page, type Route } from "@playwright/test";

import type { CardapioAdministrativo } from "@/dominios/cardapio/tipos";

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
  | "saiu_para_entrega"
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

      if (requisicao.method() === "GET" && caminho.endsWith("/configuracao-producao/")) {
        return route.fulfill({ status: 200, headers: cabecalhosCors,
          json: { aceite_automatico: false, impressao_automatica: false } });
      }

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
          pronto: "saiu_para_entrega",
          saiu_para_entrega: "concluido",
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

async function simularCardapioAdministrativo(page: Page) {
  let proximoId = 40;
  const cardapio: CardapioAdministrativo = {
    unidade: { id: 1, nome: "Belô Café BH", slug: "bh" },
    categorias: [
      {
        id: 1,
        nome: "Cafés",
        ordem: 1,
        ativo: true,
        produtos: [
          {
            id: 10,
            categoria_id: 1,
            nome: "Espresso",
            descricao: "Café curto.",
            preco: "8.50",
            chave_foto: "cafes/espresso.webp",
            ordem: 1,
            ativo: true,
            disponivel: true,
            grupos_adicionais: [],
          },
        ],
      },
    ],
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
        requisicao.method() !== "GET" &&
        requisicao.headers()["x-csrftoken"] !== "token-rotacionado"
      ) {
        await route.fulfill({ status: 403, headers: cabecalhosCors });
        return;
      }

      if (
        requisicao.method() === "GET" &&
        caminho === "/api/administracao/unidades/bh/cardapio/"
      ) {
        await route.fulfill({ status: 200, headers: cabecalhosCors, json: cardapio });
        return;
      }

      if (caminho === "/api/administracao/unidades/bh/produtos/10/foto/") {
        const produto = cardapio.categorias[0]!.produtos[0]!;
        if (requisicao.method() === "POST") {
          expect(requisicao.headers()["content-type"]).toContain("multipart/form-data; boundary=");
          const corpoFoto = requisicao.postDataBuffer()!;
          expect(corpoFoto.toString("latin1")).toContain('name="chave_foto_atual"');
          expect(corpoFoto.toString("latin1")).toContain(produto.chave_foto);
          // O protocolo do Chromium omite os bytes de arquivos no postData.
          // Conferimos o contrato multipart; os bytes são validados no backend.
          expect(corpoFoto.toString("latin1")).toContain('name="foto"; filename="coadinho_especial_belo.webp"');
          expect(corpoFoto.toString("latin1")).toContain("Content-Type: image/webp");
          produto.chave_foto = `envios/bh/${"c".repeat(32)}.webp`;
        } else if (requisicao.method() === "DELETE") {
          expect(requisicao.postDataJSON()).toEqual({ chave_foto_atual: produto.chave_foto });
          produto.chave_foto = "";
        }
        await route.fulfill({ status: 200, headers: cabecalhosCors, json: produto });
        return;
      }

      const corpo = requisicao.postDataJSON() as Record<string, unknown>;

      if (requisicao.method() === "POST" && caminho.endsWith("/categorias/")) {
        const categoria = {
          id: proximoId++,
          nome: String(corpo.nome),
          ordem: Number(corpo.ordem),
          ativo: Boolean(corpo.ativo),
          produtos: [],
        };
        cardapio.categorias.push(categoria);
        await route.fulfill({ status: 201, headers: cabecalhosCors, json: categoria });
        return;
      }

      if (requisicao.method() === "POST" && caminho.endsWith("/produtos/")) {
        const categoria = cardapio.categorias.find(
          (item) => item.id === Number(corpo.categoria_id),
        )!;
        const produto = {
          id: proximoId++,
          categoria_id: categoria.id,
          nome: String(corpo.nome),
          descricao: String(corpo.descricao),
          preco: String(corpo.preco),
          chave_foto: "",
          ordem: Number(corpo.ordem),
          ativo: Boolean(corpo.ativo),
          disponivel: Boolean(corpo.disponivel),
          grupos_adicionais: [],
        };
        categoria.produtos.push(produto);
        await route.fulfill({ status: 201, headers: cabecalhosCors, json: produto });
        return;
      }

      if (
        requisicao.method() === "POST" &&
        caminho.endsWith("/grupos-adicionais/")
      ) {
        const produto = cardapio.categorias
          .flatMap((categoria) => categoria.produtos)
          .find((item) => item.id === Number(corpo.produto_id))!;
        const grupo = {
          id: proximoId++,
          produto_id: produto.id,
          nome: String(corpo.nome),
          minimo_selecoes: Number(corpo.minimo_selecoes),
          maximo_selecoes: Number(corpo.maximo_selecoes),
          adicionais: [],
        };
        produto.grupos_adicionais.push(grupo);
        await route.fulfill({ status: 201, headers: cabecalhosCors, json: grupo });
        return;
      }

      if (requisicao.method() === "POST" && caminho.endsWith("/adicionais/")) {
        const grupo = cardapio.categorias
          .flatMap((categoria) => categoria.produtos)
          .flatMap((produto) => produto.grupos_adicionais)
          .find((item) => item.id === Number(corpo.grupo_id))!;
        const adicional = {
          id: proximoId++,
          grupo_id: grupo.id,
          nome: String(corpo.nome),
          acrescimo_preco: String(corpo.acrescimo_preco),
          disponivel: Boolean(corpo.disponivel),
        };
        grupo.adicionais.push(adicional);
        await route.fulfill({ status: 201, headers: cabecalhosCors, json: adicional });
        return;
      }

      const detalhe = caminho.match(
        /\/(categorias|produtos|grupos-adicionais|adicionais)\/(\d+)\/$/,
      );
      if (detalhe) {
        const colecao = detalhe[1];
        const id = Number(detalhe[2]);
        const produtos = cardapio.categorias.flatMap((categoria) => categoria.produtos);
        const grupos = produtos.flatMap((produto) => produto.grupos_adicionais);
        const adicionais = grupos.flatMap((grupo) => grupo.adicionais);

        if (requisicao.method() === "PATCH" && colecao === "produtos") {
          const produto = produtos.find((item) => item.id === id)!;
          Object.assign(produto, corpo);
          await route.fulfill({ status: 200, headers: cabecalhosCors, json: produto });
          return;
        }
        if (requisicao.method() === "PATCH" && colecao === "adicionais") {
          const adicional = adicionais.find((item) => item.id === id)!;
          Object.assign(adicional, corpo);
          await route.fulfill({ status: 200, headers: cabecalhosCors, json: adicional });
          return;
        }
        if (requisicao.method() === "DELETE") {
          if (colecao === "adicionais") {
            grupos.forEach((grupo) => {
              grupo.adicionais = grupo.adicionais.filter((item) => item.id !== id);
            });
          } else if (colecao === "grupos-adicionais") {
            produtos.forEach((produto) => {
              produto.grupos_adicionais = produto.grupos_adicionais.filter(
                (item) => item.id !== id,
              );
            });
          } else if (colecao === "produtos") {
            cardapio.categorias.forEach((categoria) => {
              categoria.produtos = categoria.produtos.filter((item) => item.id !== id);
            });
          } else {
            cardapio.categorias = cardapio.categorias.filter((item) => item.id !== id);
          }
          await route.fulfill({ status: 204, headers: cabecalhosCors });
          return;
        }
      }

      await route.abort("failed");
    },
  );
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

  // O menu completo da gestão, incluindo Histórico, deve caber na tela.
  const navegacaoGestao = page.getByRole("navigation", { name: "Navegação da unidade" });
  await expect(navegacaoGestao.getByRole("link", { name: "Histórico" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  for (const link of await navegacaoGestao.getByRole("link").all()) {
    const caixa = (await link.boundingBox())!;
    expect(caixa.x).toBeGreaterThanOrEqual(0);
    expect(caixa.x + caixa.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  }

  await page.getByRole("link", { name: "Trocar unidade" }).click();
  await page
    .getByRole("link", { name: "Belô Café Savassi. Atendimento" })
    .click();
  await expect(page).toHaveURL(/\/administracao\/savassi\/pedidos$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Belô Café Savassi" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Entrega" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Cardápio", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Cardápio disponível", exact: true }))
    .toHaveAttribute("href", "/administracao/savassi/disponibilidade-cardapio");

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

  const atalhoConteudo = page.getByRole("link", {
    name: "Pular para o conteúdo",
  });
  await page.keyboard.press("Tab");
  await expect(atalhoConteudo).toBeFocused();
  await expect(atalhoConteudo).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#conteudo-principal")).toBeFocused();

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

  await page
    .getByRole("button", { name: "Marcar saída para entrega do pedido BH-042" })
    .click();
  await expect(
    page
      .getByLabel("Pedidos que saíram para entrega")
      .getByText("BH-042", { exact: true }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Marcar como entregue o pedido BH-042" })
    .click();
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

test("administra o cardápio completo sem perder acessibilidade ou contexto", async ({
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
  await simularCardapioAdministrativo(page);

  await page.goto("/administracao/bh/cardapio");

  await expect(page.getByRole("heading", { level: 2, name: "Cardápio" })).toBeVisible();
  await expect(page.getByText("Espresso", { exact: true })).toBeVisible();

  const resultadoAcessibilidadeInicial = await new AxeBuilder({ page }).analyze();
  const possuiRolagemHorizontalInicial = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(resultadoAcessibilidadeInicial.violations).toEqual([]);
  expect(possuiRolagemHorizontalInicial).toBe(false);

  await page.getByRole("button", { name: "Pausar Espresso" }).click();
  await expect(page.getByRole("button", { name: "Disponibilizar Espresso" })).toBeVisible();

  await page.getByRole("button", { name: "Nova categoria" }).click();
  let editor = page.getByRole("dialog", { name: "Nova categoria" });
  await expect(editor).toHaveCSS("overscroll-behavior", "contain");
  await expect(editor.getByRole("button", { name: "Criar categoria" })).toHaveCSS(
    "touch-action",
    "manipulation",
  );
  await editor.getByLabel("Nome").fill("Brunch");
  await editor.getByLabel("Ordem").fill("2");
  await editor.getByRole("button", { name: "Criar categoria" }).click();
  await expect(page.getByText("Brunch", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Novo produto em Brunch" }).click();
  editor = page.getByRole("dialog", { name: "Novo produto" });
  await editor.getByLabel("Nome").fill("Tostada");
  await editor.getByLabel("Descrição").fill("Pão artesanal tostado.");
  await editor.getByLabel("Preço", { exact: true }).fill("22,5");
  await editor.getByLabel("Ordem").fill("1");
  await editor.getByRole("button", { name: "Criar produto" }).click();
  await expect(page.getByText("Tostada", { exact: true })).toBeVisible();

  await page
    .getByRole("button", { name: "Novo grupo de adicionais em Tostada" })
    .click();
  editor = page.getByRole("dialog", { name: "Novo grupo de adicionais" });
  await editor.getByLabel("Nome").fill("Escolhas");
  await editor.getByLabel("Mínimo de seleções").fill("0");
  await editor.getByLabel("Máximo de seleções").fill("2");
  await editor.getByRole("button", { name: "Criar grupo de adicionais" }).click();
  await expect(page.getByText("Escolhas", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Novo adicional em Escolhas" }).click();
  editor = page.getByRole("dialog", { name: "Novo adicional" });
  await editor.getByLabel("Nome").fill("Ovo");
  await editor.getByLabel("Acréscimo de preço").fill("6");
  await editor.getByRole("button", { name: "Criar adicional" }).click();
  await expect(page.getByText("Ovo", { exact: true })).toBeVisible();

  for (const [acao, titulo] of [
    ["Excluir adicional Ovo", "Excluir o adicional “Ovo”?"],
    ["Excluir grupo Escolhas", "Excluir o grupo de adicionais “Escolhas”?"],
    ["Excluir produto Tostada", "Excluir o produto “Tostada”?"],
    ["Excluir categoria Brunch", "Excluir a categoria “Brunch”?"],
  ] as const) {
    await page.getByRole("button", { name: acao }).click();
    await expect(page.getByRole("heading", { name: titulo })).toBeVisible();
    await page.getByRole("button", { name: "Confirmar exclusão" }).click();
  }

  await expect(page.getByText("Brunch", { exact: true })).toHaveCount(0);
  const resultadoAcessibilidadeFinal = await new AxeBuilder({ page }).analyze();
  const possuiRolagemHorizontalFinal = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(resultadoAcessibilidadeFinal.violations).toEqual([]);
  expect(possuiRolagemHorizontalFinal).toBe(false);
});

test("envia foto pelo painel, confere imagem após recarga e remove com confirmação", async ({ page, context }) => {
  await context.addCookies([{ name: "csrftoken", value: "token-rotacionado", domain: "127.0.0.1", path: "/", sameSite: "Lax" }]);
  await simularApiAutenticacao(page, { autenticadoInicialmente: true });
  await simularCardapioAdministrativo(page);
  await page.route(`${origemApi}/api/unidades/bh/fotos/**`, async (rota) => {
    await rota.fulfill({ status: 200, contentType: "image/webp", body: await readFile("public/cardapio/bh/coadinho_especial_belo.webp") });
  });
  await page.goto("/administracao/bh/cardapio");
  await page.getByRole("button", { name: "Foto de Espresso" }).click();
  await page.getByLabel("Escolher foto").setInputFiles("public/cardapio/bh/coadinho_especial_belo.webp");
  await expect(page.getByRole("img", { name: "Prévia da nova foto de Espresso" })).toBeVisible();
  await expect.poll(() => page.getByRole("img", { name: "Prévia da nova foto de Espresso" })
    .evaluate((imagem: HTMLImageElement) => imagem.naturalWidth)).toBeGreaterThan(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Salvar foto" }).click();
  await expect(page.getByText("Foto atualizada.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Foto de Espresso" }).click();
  const atual = page.getByRole("img", { name: "Foto atual de Espresso" });
  await expect(atual).toHaveAttribute("src", /\/api\/unidades\/bh\/fotos\//);
  await expect.poll(() => atual.evaluate((imagem: HTMLImageElement) => imagem.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Remover foto" }).click();
  await expect(atual).toBeVisible();
  await page.getByRole("button", { name: "Confirmar remoção" }).click();
  await expect(page.getByText("Foto removida.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Foto de Espresso" }).click();
  await expect(page.getByText("Produto sem foto.")).toBeVisible();
});
