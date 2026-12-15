import { QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PainelHistorico } from "@/dominios/pedidos/painel-historico";
import { ProvedorUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";
import { historicoBh, pedidoHistorico } from "@/testes/historico";
import { servidor } from "@/testes/msw/servidor";

const navegar = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: navegar }) }));
const url =
  "http://127.0.0.1:8000/api/administracao/unidades/:unidade/pedidos/historico/";
const filtros = {
  inicio: "2026-09-01",
  fim: "2026-09-06",
  estado: "" as const,
  numero: "",
  pagina: 1,
};
function renderizar(pedidoId?: number, pagina = 1, papel: "atendente" | "gerente_unidade" | "admin_geral" = "atendente") {
  const cliente = criarClienteConsultas();
  cliente.setDefaultOptions({ queries: { retry: false } });
  const painel = (slug = "bh") => (
    <QueryClientProvider client={cliente}>
      <ProvedorUnidadeAtual
        unidade={{
          id: 1,
          nome: `Belô Café ${slug.toUpperCase()}`,
          slug,
          papel,
        }}
      >
        <PainelHistorico filtros={{ ...filtros, pagina }} pedidoId={pedidoId} />
      </ProvedorUnidadeAtual>
    </QueryClientProvider>
  );
  return { ...render(painel()), cliente, painel };
}

describe("histórico administrativo", () => {
  it.each(["atendente", "gerente_unidade", "admin_geral"] as const)(
    "controla a emissão do link pessoal no histórico para %s", async (papel) => {
      servidor.use(http.get(`${url}:id/`, () => HttpResponse.json({
        ...pedidoHistorico, estado: "concluido",
      })));
      renderizar(42, 1, papel);
      await screen.findByRole("region", { name: "Detalhes do pedido BH-042" });
      const botao = screen.queryByRole("button", { name: /Gerar link pessoal/ });
      if (papel === "atendente") expect(botao).toBeNull();
      else expect(botao).toBeInTheDocument();
    },
  );
  it("preserva a troca original e distingue Pix pendente da confirmação", async () => {
    servidor.use(http.get(`${url}:id/`, () => HttpResponse.json({
      ...pedidoHistorico,
      itens: [{ ...pedidoHistorico.itens[0], nome: "Café substituto", ajuste: {
        tipo: "troca", nome_original: "Café original", motivo: "Acordo por telefone",
        devolucao_estado: null, valor_devolucao: "0.00", dados_simulados: true,
      } }],
      devolucoes: [{ id: 12, valor: "8.50", estado: "pendente", dados_simulados: true }],
      eventos: [{ ...pedidoHistorico.eventos[0], tipo: "item_trocado" }],
    })));
    renderizar(42);
    expect(await screen.findByText("Substitui Café original")).toBeInTheDocument();
    expect(screen.getByText(/Devolução.*aguardando o provedor/)).toHaveTextContent("8,50");
    expect(screen.getByText("Item trocado com autorização do cliente")).toBeInTheDocument();
  });
  beforeEach(() => {
    navegar.mockReset();
    vi.spyOn(window, "print")
      .mockImplementation(() => {})
      .mockClear();
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: true,
    });
    servidor.use(
      http.get(url, () => HttpResponse.json(historicoBh)),
      http.get(`${url}:id/`, () => HttpResponse.json(pedidoHistorico)),
    );
  });

  it("lista concluídos e cancelados sem carregar telefone, endereço ou detalhes", async () => {
    let detalhes = 0;
    servidor.use(
      http.get(`${url}:id/`, () => {
        detalhes++;
        return HttpResponse.json(pedidoHistorico);
      }),
    );
    renderizar();
    const lista = await screen.findByRole("list", {
      name: "Pedidos encontrados",
    });
    expect(lista).toHaveTextContent("BH-042");
    expect(lista).toHaveTextContent("Cancelado");
    expect(lista).toHaveTextContent("33,00");
    expect(
      screen.getByRole("link", { name: "Ver pedido BH-042" }),
    ).toHaveAttribute("href", expect.stringContaining("pedido=42"));
    expect(screen.queryByText("+5531999999999")).not.toBeInTheDocument();
    expect(detalhes).toBe(0);
  });

  it("aplica os filtros juntos, salva a URL e retorna à primeira página", async () => {
    renderizar(undefined, 2);
    fireEvent.change(screen.getByLabelText("De"), {
      target: { value: "2026-08-01" },
    });
    await userEvent.selectOptions(screen.getByLabelText("Estado"), "cancelado");
    await userEvent.type(screen.getByLabelText("Número do pedido"), "bh-042");
    await userEvent.click(
      screen.getByRole("button", { name: "Aplicar filtros" }),
    );
    expect(navegar).toHaveBeenCalledWith(
      "/administracao/bh/historico?inicio=2026-08-01&fim=2026-09-06&estado=cancelado&numero=bh-042&pagina=1",
      { scroll: false },
    );
  });

  it("preserva os filtros nos links de paginação", async () => {
    renderizar();
    await screen.findByRole("list", { name: "Pedidos encontrados" });
    expect(
      screen.getByRole("link", { name: "Próxima página" }),
    ).toHaveAttribute(
      "href",
      "/administracao/bh/historico?inicio=2026-09-01&fim=2026-09-06&pagina=2",
    );
    expect(
      screen.queryByRole("link", { name: "Página anterior" }),
    ).not.toBeInTheDocument();
  });

  it("rejeita intervalo invertido antes de navegar", async () => {
    renderizar();
    fireEvent.change(screen.getByLabelText("De"), {
      target: { value: "2026-10-01" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Aplicar filtros" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("1 a 366 dias");
    expect(navegar).not.toHaveBeenCalled();
  });

  it("apresenta vazio e permite recuperar uma consulta que falhou", async () => {
    servidor.use(http.get(url, () => new HttpResponse(null, { status: 500 })));
    renderizar();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível consultar o histórico",
    );
    servidor.use(
      http.get(url, () =>
        HttpResponse.json({
          ...historicoBh,
          pedidos: [],
          paginacao: { pagina: 1, por_pagina: 20, total: 0, paginas: 1 },
        }),
      ),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar novamente" }),
    );
    expect(
      await screen.findByText(
        "Nenhum pedido neste período com os filtros escolhidos.",
      ),
    ).toBeInTheDocument();
  });

  it("abre snapshots, motivo e cronologia com foco no título", async () => {
    renderizar(42);
    const titulo = await screen.findByRole("heading", {
      name: "Pedido BH-042",
    });
    await waitFor(() => expect(titulo).toHaveFocus());
    expect(screen.getByText("Café original")).toBeInTheDocument();
    expect(screen.getByText("Cliente desistiu")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Voltar à lista" }),
    ).toHaveAttribute(
      "href",
      "/administracao/bh/historico?inicio=2026-09-01&fim=2026-09-06&pagina=1",
    );
    expect(
      screen.queryByRole("button", { name: /Iniciar preparo|Cancelar pedido/ }),
    ).not.toBeInTheDocument();
  });

  it.each([
    ["aceite_automatico", "confirmado", "Pedido aceito automaticamente"],
    ["impressao_solicitada", "confirmado", "Impressão da comanda solicitada"],
    ["impressao_disparada", "confirmado", "Impressão da comanda disparada"],
    ["impressao_reagendada", "confirmado", "Reenvio da comanda autorizado pela gestão"],
    ["preparo_iniciado", "confirmado", "Preparo iniciado"],
    ["aceite_manual", "confirmado", "Pedido aceito pela equipe"],
  ])("identifica o registro %s sem confundir impressão com mudança de estado", async (tipo, deEstado, descricao) => {
    servidor.use(http.get(`${url}:id/`, () => HttpResponse.json({
      ...pedidoHistorico,
      eventos: [{ ...pedidoHistorico.eventos[0], tipo, de_estado: deEstado, para_estado: "em_preparo", motivo: "" }],
    })));
    renderizar(42);
    expect(await screen.findByText(descricao)).toBeInTheDocument();
    expect(screen.queryByText("Em preparo → Em preparo")).not.toBeInTheDocument();
    expect(screen.queryByText(/impresso com sucesso/i)).not.toBeInTheDocument();
  });

  it("revalida o detalhe antes de imprimir cópia identificada sem alterar o pedido", async () => {
    let leituras = 0;
    servidor.use(
      http.get(`${url}:id/`, () => {
        leituras++;
        return HttpResponse.json(pedidoHistorico);
      }),
    );
    renderizar(42);
    await screen.findByRole("heading", { name: "Pedido BH-042" });
    await userEvent.click(
      screen.getByRole("button", { name: "Reimprimir comanda" }),
    );
    await waitFor(() => expect(window.print).toHaveBeenCalledTimes(1));
    expect(leituras).toBe(2);
    const comanda = screen.getByRole("article", { name: "Comanda BH-042" });
    expect(within(comanda).getByText(/SEGUNDA VIA/)).toBeInTheDocument();
    expect(comanda).toHaveTextContent("Cancelado");
    expect(comanda).toHaveTextContent("NÃO INICIAR PREPARO");
    expect(
      screen.getByRole("button", { name: "Reimprimir comanda" }),
    ).toBeDisabled();
    act(() => window.dispatchEvent(new Event("afterprint")));
    expect(
      screen.queryByRole("article", { name: "Comanda BH-042" }),
    ).not.toBeInTheDocument();
  });

  it("não imprime quando a permissão foi revogada e apaga os detalhes", async () => {
    renderizar(42);
    await screen.findByText("Café original");
    servidor.use(
      http.get(`${url}:id/`, () =>
        HttpResponse.json(
          { erro: { codigo: "SEM_PERMISSAO", mensagem: "Sem permissão" } },
          { status: 403 },
        ),
      ),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Reimprimir comanda" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Acesso ao pedido indisponível",
    );
    expect(window.print).not.toHaveBeenCalled();
    expect(screen.queryByText("Café original")).not.toBeInTheDocument();
  });

  it("expiração limpa o cache e preserva filtros e pedido no retorno ao login", async () => {
    servidor.use(
      http.get(`${url}:id/`, () =>
        HttpResponse.json(
          { erro: { codigo: "NAO_AUTENTICADO", mensagem: "Sessão expirada" } },
          { status: 401 },
        ),
      ),
    );
    const { cliente } = renderizar(42);
    cliente.setQueryData(["dado-privado-anterior"], { telefone: "+5531999999999" });
    await waitFor(() =>
      expect(navegar).toHaveBeenCalledWith(
        expect.stringContaining("%26pedido%3D42"),
      ),
    );
    expect(cliente.getQueryData(["dado-privado-anterior"])).toBeUndefined();
    expect(screen.queryByText("Café original")).not.toBeInTheDocument();
  });

  it("trocar unidade desmonta os detalhes e não reutiliza a resposta anterior", async () => {
    servidor.use(
      http.get(`${url}:id/`, ({ params }) =>
        HttpResponse.json({
          ...pedidoHistorico,
          numero: params.unidade === "bh" ? "BH-042" : "SP-042",
          cliente: {
            ...pedidoHistorico.cliente,
            nome: params.unidade === "bh" ? "Cliente BH" : "Cliente SP",
          },
        }),
      ),
    );
    const resultado = renderizar(42);
    await screen.findByText("Cliente BH");
    resultado.rerender(resultado.painel("sp"));
    expect(screen.queryByText("Cliente BH")).not.toBeInTheDocument();
    expect(await screen.findByText("Cliente SP")).toBeInTheDocument();
  });
});
