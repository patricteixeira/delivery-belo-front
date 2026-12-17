import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PapelUnidade } from "@/dominios/autenticacao/tipos";
import { PainelFinanceiro } from "@/dominios/financeiro/painel-financeiro";
import { ProvedorUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";
import { financeiroBh, financeiroComparativo } from "@/testes/financeiro";
import { servidor } from "@/testes/msw/servidor";

const navegar = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: navegar }) }));
const url =
  "http://127.0.0.1:8000/api/administracao/unidades/:unidade/relatorios/financeiro/";
const periodo = { inicio: "2026-09-01", fim: "2026-09-02" };

function renderizar(
  papel: PapelUnidade = "admin_geral",
  comparativo = false,
  atalho?: "mes",
) {
  const cliente = criarClienteConsultas();
  cliente.setDefaultOptions({ queries: { retry: false } });
  const painel = (slug = "bh") => (
    <QueryClientProvider client={cliente}>
      <ProvedorUnidadeAtual
        unidade={{ id: 1, nome: `Belô Café ${slug}`, slug, papel }}
      >
        <PainelFinanceiro
          periodo={periodo}
          comparativo={comparativo}
          hoje="2026-09-06"
          atalho={atalho}
        />
      </ProvedorUnidadeAtual>
    </QueryClientProvider>
  );
  return { ...render(painel()), cliente, painel };
}

describe("financeiro administrativo", () => {
  it("apresenta a devolução parcial como desconto do faturamento confirmado", async () => {
    servidor.use(http.get(url, () => HttpResponse.json({
      ...financeiroBh,
      resumo: { ...financeiroBh.resumo, devolucoes_parciais: "8.50", faturamento_confirmado: "64.50" },
    })));
    renderizar();
    expect(await screen.findByText("Devoluções parciais (−)")).toBeInTheDocument();
    expect(screen.getByText("Devoluções parciais (−)").parentElement).toHaveTextContent("8,50");
  });
  it("permite à gerência de BH consultar o financeiro da unidade", async () => {
    const consultar = vi.fn(() => HttpResponse.json(financeiroBh));
    servidor.use(http.get(url, consultar));
    renderizar("gerente_unidade");
    expect(await screen.findByRole("region", { name: "Resumo financeiro" })).toBeInTheDocument();
    expect(consultar).toHaveBeenCalledOnce();
  });
  beforeEach(() => {
    navegar.mockReset();
    servidor.use(http.get(url, () => HttpResponse.json(financeiroBh)));
  });

  it.each([
    ["Dia", "dia", "2026-09-06"],
    ["Semana", "semana", "2026-08-31"],
    ["Mês", "mes", "2026-09-01"],
    ["Bimestre", "bimestre", "2026-09-01"],
    ["Trimestre", "trimestre", "2026-07-01"],
    ["Semestre", "semestre", "2026-07-01"],
    ["Ano", "ano", "2026-01-01"],
  ])(
    "aplica %s com um clique e registra a escolha na URL",
    async (rotulo, atalho, inicio) => {
      renderizar();
      await userEvent.click(screen.getByRole("button", { name: rotulo }));
      expect(navegar).toHaveBeenCalledWith(
        `/administracao/bh/financeiro?inicio=${inicio}&fim=2026-09-06&atalho=${atalho}`,
        { scroll: false },
      );
    },
  );

  it("preserva a visão comparativa ao aplicar um atalho", async () => {
    servidor.use(
      http.get(
        "http://127.0.0.1:8000/api/administracao/relatorios/financeiro/comparativo/",
        () => HttpResponse.json(financeiroComparativo),
      ),
    );
    renderizar("admin_geral", true);
    await userEvent.click(screen.getByRole("button", { name: "Ano" }));
    expect(navegar).toHaveBeenCalledWith(
      "/administracao/bh/financeiro?inicio=2026-01-01&fim=2026-09-06&atalho=ano&visao=comparativo",
      { scroll: false },
    );
  });

  it("restaura a seleção e mantém o atalho no link de comparação", async () => {
    renderizar("admin_geral", false, "mes");
    expect(screen.getByRole("button", { name: "Mês" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("link", { name: "Comparar unidades" }),
    ).toHaveAttribute(
      "href",
      "/administracao/bh/financeiro?inicio=2026-09-01&fim=2026-09-02&atalho=mes&visao=comparativo",
    );
  });

  it("personalizado foca a data e a edição manual retira o atalho ao aplicar", async () => {
    renderizar("admin_geral", false, "mes");
    await userEvent.click(
      screen.getByRole("button", { name: "Personalizado" }),
    );
    expect(screen.getByLabelText("De")).toHaveFocus();
    expect(navegar).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Personalizado" }),
    ).toHaveAttribute("aria-pressed", "true");
    fireEvent.change(screen.getByLabelText("De"), {
      target: { value: "2026-08-15" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Aplicar período" }),
    );
    expect(navegar).toHaveBeenCalledWith(
      "/administracao/bh/financeiro?inicio=2026-08-15&fim=2026-09-02",
      { scroll: false },
    );
  });

  it("reaplicar um atalho descarta datas manuais e limpa o erro mesmo sem remontar", async () => {
    renderizar("admin_geral", false, "mes");
    fireEvent.change(screen.getByLabelText("De"), {
      target: { value: "2026-09-30" },
    });
    expect(
      screen.getByRole("button", { name: "Personalizado" }),
    ).toHaveAttribute("aria-pressed", "true");
    fireEvent.submit(
      screen.getByRole("form", { name: "Período do relatório" }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("1 a 366 dias");
    await userEvent.click(screen.getByRole("button", { name: "Mês" }));
    expect(screen.getByLabelText("De")).toHaveValue("2026-09-01");
    expect(screen.getByLabelText("Até")).toHaveValue("2026-09-06");
    expect(screen.getByRole("button", { name: "Mês" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("consulta período e unidade e apresenta indicadores sem recalcular dinheiro", async () => {
    servidor.use(
      http.get(url, ({ request, params }) => {
        expect(params.unidade).toBe("bh");
        expect(new URL(request.url).searchParams.get("inicio")).toBe(
          periodo.inicio,
        );
        expect(new URL(request.url).searchParams.get("fim")).toBe(periodo.fim);
        expect(request.credentials).toBe("include");
        return HttpResponse.json(financeiroBh);
      }),
    );
    renderizar();
    const resumo = await screen.findByRole("region", {
      name: "Resumo financeiro",
    });
    expect(within(resumo).getByText(/73,00/)).toBeInTheDocument();
    expect(within(resumo).getByText(/36,50/)).toBeInTheDocument();
    expect(within(resumo).getByText(/30,00/)).toBeInTheDocument();
    expect(screen.getByText(/Ambiente de testes/)).toBeInTheDocument();
    expect(
      screen.getByRole("table", { name: /Produtos mais vendidos/ }),
    ).toHaveTextContent("Café da casa");
    expect(
      screen.getByRole("table", { name: /Vendas por categoria/ }),
    ).toHaveTextContent("Bebidas");
    expect(
      screen.queryByRole("link", { name: "Comparar unidades" }),
    ).toBeInTheDocument();
  });

  it("guarda o período aplicado na URL e rejeita intervalo invertido", async () => {
    renderizar();
    await screen.findByRole("region", { name: "Resumo financeiro" });
    fireEvent.change(screen.getByLabelText("De"), {
      target: { value: "2026-09-03" },
    });
    fireEvent.submit(
      screen.getByRole("form", { name: "Período do relatório" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("1 a 366 dias");
    expect(navegar).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Até"), {
      target: { value: "2026-09-05" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Aplicar período" }),
    );
    expect(navegar).toHaveBeenCalledWith(
      "/administracao/bh/financeiro?inicio=2026-09-03&fim=2026-09-05",
      { scroll: false },
    );
  });

  it("não consulta dados para atendente mesmo por acesso direto", () => {
    const consultar = vi.fn();
    servidor.use(http.get(url, consultar));
    renderizar("atendente");
    expect(
      screen.getByRole("heading", { name: "Financeiro reservado à gestão" }),
    ).toBeInTheDocument();
    expect(consultar).not.toHaveBeenCalled();
  });

  it.each(["admin_geral", "gerente_unidade"] as const)("mostra a %s o comparativo retornado pelo servidor", async (papel) => {
    servidor.use(
      http.get(
        "http://127.0.0.1:8000/api/administracao/relatorios/financeiro/comparativo/",
        () => HttpResponse.json(financeiroComparativo),
      ),
    );
    renderizar(papel, true);
    expect(
      await screen.findByRole("table", { name: "Comparativo entre unidades" }),
    ).toHaveTextContent("Belô Café BH");
    expect(
      screen.getByRole("link", { name: "Comparar unidades" }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("nega comparativo aberto diretamente pelo atendente", () => {
    renderizar("atendente", true);
    expect(screen.getByRole("alert")).toHaveTextContent("Financeiro reservado à gestão");
  });

  it("explica ausência de vendas confirmadas sem esconder os estornos", async () => {
    servidor.use(
      http.get(url, () =>
        HttpResponse.json({
          ...financeiroBh,
          resumo: {
            ...financeiroBh.resumo,
            pedidos_validos: 0,
            faturamento_confirmado: "0.00",
            ticket_medio: "0.00",
          },
          produtos: [],
          categorias: [],
        }),
      ),
    );
    renderizar();
    expect(
      await screen.findByText("Nenhuma venda confirmada neste período."),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole("region", { name: "Resumo financeiro" }),
      ).getByText(/30,00/),
    ).toBeInTheDocument();
  });

  it("retira números antigos ao perder permissão e permite tentar novamente", async () => {
    renderizar();
    await screen.findByRole("region", { name: "Resumo financeiro" });
    servidor.use(
      http.get(url, () =>
        HttpResponse.json(
          {
            erro: {
              codigo: "SEM_PERMISSAO",
              mensagem: "Permissão insuficiente.",
            },
          },
          { status: 403 },
        ),
      ),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Atualizar dados" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("acesso");
    expect(
      screen.queryByRole("region", { name: "Resumo financeiro" }),
    ).not.toBeInTheDocument();
    servidor.use(http.get(url, () => HttpResponse.json(financeiroBh)));
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar novamente" }),
    );
    expect(
      await screen.findByRole("region", { name: "Resumo financeiro" }),
    ).toBeInTheDocument();
  });

  it("limpa o cache financeiro ao expirar a sessão", async () => {
    servidor.use(
      http.get(url, () =>
        HttpResponse.json(
          {
            erro: {
              codigo: "NAO_AUTENTICADO",
              mensagem: "Autenticação necessária.",
            },
          },
          { status: 401 },
        ),
      ),
    );
    const { cliente } = renderizar();
    cliente.setQueryData(["dado-privado"], { valor: "73.00" });
    await waitFor(() =>
      expect(navegar).toHaveBeenCalledWith(
        expect.stringContaining("/administracao/entrar?retorno="),
      ),
    );
    expect(cliente.getQueryData(["dado-privado"])).toBeUndefined();
  });

  it("troca de unidade sem reaproveitar o faturamento da anterior", async () => {
    const { rerender, painel } = renderizar();
    await screen.findByRole("region", { name: "Resumo financeiro" });
    servidor.use(
      http.get(url, () =>
        HttpResponse.json({
          ...financeiroBh,
          unidade: { slug: "sp", nome: "Belô Café SP" },
          resumo: { ...financeiroBh.resumo, faturamento_confirmado: "950.00" },
        }),
      ),
    );
    rerender(painel("sp"));
    expect(
      screen.queryByRole("region", { name: "Resumo financeiro" }),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByRole("region", { name: "Resumo financeiro" }),
    ).toHaveTextContent("950,00");
  });
});
