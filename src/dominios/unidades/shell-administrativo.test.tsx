import { focusManager, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ContextoSessao } from "@/dominios/autenticacao/tipos";
import { ShellAdministrativo } from "@/dominios/unidades/shell-administrativo";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";

const substitutos = vi.hoisted(() => ({
  consultarSessao: vi.fn(),
  sair: vi.fn(),
  substituirRota: vi.fn(),
  caminhoAtual: "/administracao/bh/pedidos",
}));

vi.mock("@/dominios/autenticacao/api-autenticacao", () => ({
  consultarSessao: substitutos.consultarSessao,
  sair: substitutos.sair,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: substitutos.substituirRota }),
  usePathname: () => substitutos.caminhoAtual,
}));

const usuario = {
  id: 7,
  nome_usuario: "maria",
  nome_completo: "Maria Silva",
  email: "maria@exemplo.com.br",
};

const unidadeBh = {
  id: 1,
  nome: "Belô Café BH",
  slug: "bh",
  papel: "gerente_unidade" as const,
};

const unidadeSavassi = {
  id: 2,
  nome: "Belô Café Savassi",
  slug: "savassi",
  papel: "atendente" as const,
};

function renderizarShell(sessao: ContextoSessao, slugUnidade: string) {
  substitutos.consultarSessao.mockResolvedValue(sessao);
  const clienteConsultas = criarClienteConsultas();

  return render(
    <QueryClientProvider client={clienteConsultas}>
      <ShellAdministrativo slugUnidade={slugUnidade}>
        <p>Conteúdo isolado da unidade</p>
      </ShellAdministrativo>
    </QueryClientProvider>,
  );
}

describe("shell administrativo por unidade", () => {
  beforeEach(() => {
    focusManager.setFocused(undefined);
    substitutos.consultarSessao.mockReset();
    substitutos.sair.mockReset();
    substitutos.substituirRota.mockReset();
    substitutos.caminhoAtual = "/administracao/bh/pedidos";
  });

  it("mostra somente Marketing na navegação do perfil exclusivo", async () => {
    substitutos.caminhoAtual = "/administracao/bh/marketing";
    renderizarShell({ usuario, unidades: [{ ...unidadeBh, papel: "marketing" }] }, "bh");
    const menu = await screen.findByRole("navigation", { name: "Navegação da unidade" });
    expect(menu.querySelectorAll("a")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Marketing" })).toHaveAttribute(
      "aria-current", "page",
    );
    expect(screen.getByText("Conteúdo isolado da unidade")).toBeInTheDocument();
  });

  it.each(["pedidos", "cozinha", "financeiro", "auditoria", "cardapio", "historico"])(
    "impede abrir %s pelo endereço direto com o perfil de marketing",
    async (pagina) => {
      substitutos.caminhoAtual = "/administracao/bh/" + pagina;
      renderizarShell({ usuario, unidades: [{ ...unidadeBh, papel: "marketing" }] }, "bh");
      await waitFor(() => expect(substitutos.substituirRota).toHaveBeenCalledWith(
        "/administracao/bh/marketing",
      ));
      expect(screen.queryByText("Conteúdo isolado da unidade")).not.toBeInTheDocument();
    },
  );

  it("mantém a unidade atual visível e oferece a navegação administrativa ao gerente", async () => {
    renderizarShell(
      { usuario, unidades: [unidadeBh, unidadeSavassi] },
      "bh",
    );

    expect(
      await screen.findByRole("heading", { level: 1, name: "Belô Café BH" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Belô Café" })).toHaveAttribute("src","/cardapio/identidade/logo-brown.png");
    expect(screen.getByRole("link", { name: "Pedidos" })).toHaveAttribute(
      "href",
      "/administracao/bh/pedidos",
    );
    expect(screen.getByRole("link", { name: "Entrega" })).toHaveAttribute(
      "href",
      "/administracao/bh/configuracao-entrega",
    );
    expect(screen.getByRole("link", { name: "Cardápio" })).toHaveAttribute(
      "href",
      "/administracao/bh/cardapio",
    );
    expect(screen.getByRole("link", { name: "Perfil público" })).toHaveAttribute(
      "href",
      "/administracao/bh/perfil-publico",
    );
    expect(screen.getByRole("link", { name: "Trocar unidade" })).toHaveAttribute(
      "href",
      "/administracao",
    );
    expect(screen.getByRole("link", { name: "Marketing" })).toHaveAttribute("href","/administracao/bh/marketing");
    expect(screen.getByRole("link", { name: "Financeiro" })).toHaveAttribute(
      "href",
      "/administracao/bh/financeiro",
    );
    expect(screen.queryByRole("link", { name: "Auditoria" })).not.toBeInTheDocument();
    expect(screen.getByText("Conteúdo isolado da unidade")).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("id", "conteudo-principal");
  });

  it("não oferece entrega nem cardápio ao atendente", async () => {
    renderizarShell({ usuario, unidades: [unidadeSavassi] }, "savassi");

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Belô Café Savassi",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pedidos" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Histórico" })).toHaveAttribute(
      "href", "/administracao/savassi/historico",
    );
    expect(screen.queryByRole("link", { name: "Marketing" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Entrega" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Cardápio" })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Perfil público" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Trocar unidade" })).not.toBeInTheDocument();
  });

  it("oferece auditoria à administração geral de BH", async () => {
    renderizarShell({usuario, unidades: [{...unidadeBh, papel: "admin_geral"}]}, "bh");
    expect(await screen.findByRole("link", {name:"Auditoria"})).toHaveAttribute("href", "/administracao/bh/auditoria");
    expect(screen.getByRole("link", {name:"Financeiro"})).toBeInTheDocument();
  });

  it("mostra o simulador do WhatsApp só para a gestão de BH em homologação", async () => {
    vi.stubEnv("NEXT_PUBLIC_AMBIENTE", "homologacao");
    try {
      renderizarShell({ usuario, unidades: [unidadeBh] }, "bh");
      expect(
        await screen.findByRole("link", { name: "Simulador do WhatsApp" }),
      ).toHaveAttribute("href", "/administracao/bh/simulador-whatsapp");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("não mostra o simulador fora da homologação nem ao atendente", async () => {
    renderizarShell({ usuario, unidades: [unidadeBh] }, "bh");
    expect(await screen.findByRole("link", { name: "Pedidos" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Simulador do WhatsApp" })).not.toBeInTheDocument();
  });

  it("marca somente o módulo correspondente à rota atual", async () => {
    substitutos.caminhoAtual = "/administracao/bh/configuracao-entrega";
    renderizarShell({ usuario, unidades: [unidadeBh] }, "bh");

    expect(await screen.findByRole("link", { name: "Entrega" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Pedidos" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("não monta o conteúdo quando o slug não pertence à sessão", async () => {
    renderizarShell({ usuario, unidades: [unidadeBh] }, "outra");

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Você não tem acesso a esta unidade",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Conteúdo isolado da unidade")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Ir para Belô Café BH" }),
    ).toHaveAttribute("href", "/administracao/bh/pedidos");
  });

  it("troca todo o contexto visual quando o slug muda", async () => {
    const resultado = renderizarShell(
      { usuario, unidades: [unidadeBh, unidadeSavassi] },
      "bh",
    );

    expect(
      await screen.findByRole("heading", { level: 1, name: "Belô Café BH" }),
    ).toBeInTheDocument();

    resultado.rerender(
      <QueryClientProvider client={criarClienteConsultas()}>
        <ShellAdministrativo slugUnidade="savassi">
          <p>Conteúdo isolado da unidade</p>
        </ShellAdministrativo>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Belô Café Savassi",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { level: 1, name: "Belô Café BH" }),
    ).not.toBeInTheDocument();
  });

  it("remove módulos administrativos quando o papel muda ao retomar o foco", async () => {
    renderizarShell({ usuario, unidades: [unidadeBh] }, "bh");

    expect(await screen.findByRole("link", { name: "Cardápio" })).toBeInTheDocument();

    substitutos.consultarSessao.mockResolvedValue({
      usuario,
      unidades: [{ ...unidadeBh, papel: "atendente" }],
    });

    act(() => focusManager.setFocused(false));
    act(() => focusManager.setFocused(true));

    await waitFor(() => {
      expect(screen.queryByRole("link", { name: "Cardápio" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Marketing" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Entrega" })).not.toBeInTheDocument();
    });
    expect(screen.getByText("Conteúdo isolado da unidade")).toBeInTheDocument();
  });

  it("desmonta o contexto da unidade quando o vínculo é revogado ao retomar o foco", async () => {
    renderizarShell({ usuario, unidades: [unidadeBh] }, "bh");

    expect(await screen.findByText("Conteúdo isolado da unidade")).toBeInTheDocument();

    substitutos.consultarSessao.mockResolvedValue({ usuario, unidades: [] });

    act(() => focusManager.setFocused(false));
    act(() => focusManager.setFocused(true));

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Você não tem acesso a esta unidade",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Conteúdo isolado da unidade")).not.toBeInTheDocument();
  });
});
