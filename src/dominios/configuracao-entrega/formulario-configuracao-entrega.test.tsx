import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FormularioConfiguracaoEntrega } from "@/dominios/configuracao-entrega/formulario-configuracao-entrega";
import type { ConfiguracaoEntrega } from "@/dominios/configuracao-entrega/tipos";
import type { PapelUnidade } from "@/dominios/autenticacao/tipos";
import { ProvedorUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";

const substitutos = vi.hoisted(() => ({
  consultar: vi.fn(),
  alterar: vi.fn(),
  substituirRota: vi.fn(),
}));

vi.mock("@/dominios/configuracao-entrega/api-configuracao-entrega", () => ({
  consultarConfiguracaoEntrega: substitutos.consultar,
  alterarConfiguracaoEntrega: substitutos.alterar,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: substitutos.substituirRota }),
}));

const configuracaoFixa: ConfiguracaoEntrega = {
  aceita_retirada: true,
  aceita_entrega: true,
  modo_frete: "fixo",
  valor_frete: "9.50",
  faixas_frete: [],
  tempo_estimado_retirada_min: 20,
  tempo_estimado_entrega_min: 50,
};

function renderizarFormulario(papel: PapelUnidade = "gerente_unidade") {
  const clienteConsultas = criarClienteConsultas();
  return render(
    <QueryClientProvider client={clienteConsultas}>
      <ProvedorUnidadeAtual
        unidade={{ id: 1, nome: "Belô Café BH", slug: "bh", papel }}
      >
        <FormularioConfiguracaoEntrega />
      </ProvedorUnidadeAtual>
    </QueryClientProvider>,
  );
}

describe("configuração administrativa de entrega", () => {
  beforeEach(() => {
    substitutos.consultar.mockReset();
    substitutos.alterar.mockReset();
    substitutos.substituirRota.mockReset();
    substitutos.consultar.mockResolvedValue(configuracaoFixa);
    substitutos.alterar.mockResolvedValue(configuracaoFixa);
  });

  it("bloqueia acesso direto do atendente sem consultar a configuração", () => {
    renderizarFormulario("atendente");

    expect(
      screen.getByRole("heading", { name: "Configuração reservada à gestão" }),
    ).toBeInTheDocument();
    expect(substitutos.consultar).not.toHaveBeenCalled();
  });

  it("carrega o estado completo e explica o efeito somente em pedidos novos", async () => {
    renderizarFormulario();

    expect(
      await screen.findByRole("heading", { name: "Configuração de entrega" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Aceita retirada" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Aceita entrega" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Frete fixo" })).toBeChecked();
    expect(screen.getByRole("textbox", { name: "Valor do frete fixo" })).toHaveValue(
      "9.50",
    );
    expect(screen.getByRole("spinbutton", { name: "Estimativa para retirada" })).toHaveValue(
      20,
    );
    expect(
      screen.getByText(/mudanças valem somente para novos pedidos/i),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar configuração" })).toBeDisabled();
  });

  it("edita e ordena faixas, mas impede envio com limites repetidos", async () => {
    const usuario = userEvent.setup();
    renderizarFormulario();
    await screen.findByRole("heading", { name: "Configuração de entrega" });

    await usuario.click(screen.getByRole("radio", { name: "Frete por faixa" }));
    expect(screen.queryByRole("textbox", { name: "Valor do frete fixo" })).not.toBeInTheDocument();
    expect(screen.getByText("Informe ao menos uma faixa de frete.")).toBeInTheDocument();

    await usuario.click(screen.getByRole("button", { name: "Adicionar faixa" }));
    await usuario.click(screen.getByRole("button", { name: "Adicionar faixa" }));
    await usuario.type(screen.getByRole("textbox", { name: "Subtotal até — faixa 1" }), "50");
    await usuario.type(screen.getByRole("textbox", { name: "Valor do frete — faixa 1" }), "8");
    await usuario.type(screen.getByRole("textbox", { name: "Subtotal até — faixa 2" }), "50,00");
    await usuario.type(screen.getByRole("textbox", { name: "Valor do frete — faixa 2" }), "4");

    expect(screen.getByText("Cada limite de subtotal deve ser único.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar configuração" })).toBeDisabled();
    expect(substitutos.alterar).not.toHaveBeenCalled();

    await usuario.clear(screen.getByRole("textbox", { name: "Subtotal até — faixa 2" }));
    await usuario.type(screen.getByRole("textbox", { name: "Subtotal até — faixa 2" }), "100");
    expect(screen.getByRole("button", { name: "Salvar configuração" })).toBeEnabled();
  });

  it("aguarda a API, envia apenas o valor alterado e atualiza o estado-base no sucesso", async () => {
    const usuario = userEvent.setup();
    substitutos.alterar.mockResolvedValue({
      ...configuracaoFixa,
      valor_frete: "10.75",
    });
    renderizarFormulario();
    const campoValor = await screen.findByRole("textbox", {
      name: "Valor do frete fixo",
    });

    await usuario.clear(campoValor);
    await usuario.type(campoValor, "10,75");
    await usuario.click(screen.getByRole("button", { name: "Salvar configuração" }));

    expect(substitutos.alterar).toHaveBeenCalledWith("bh", {
      valor_frete: "10.75",
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Configuração salva");
    expect(screen.getByRole("button", { name: "Salvar configuração" })).toBeDisabled();
  });

  it("preserva o rascunho e aproxima a validação devolvida pelo backend do campo", async () => {
    const usuario = userEvent.setup();
    substitutos.alterar.mockRejectedValue(
      new ErroApi({
        status: 400,
        codigo: "VALIDACAO",
        mensagem: "Dados inválidos.",
        campos: { valor_frete: ["O valor informado não é permitido."] },
      }),
    );
    renderizarFormulario();
    const campoValor = await screen.findByRole("textbox", {
      name: "Valor do frete fixo",
    });

    await usuario.clear(campoValor);
    await usuario.type(campoValor, "10");
    await usuario.click(screen.getByRole("button", { name: "Salvar configuração" }));

    expect(await screen.findByText("O valor informado não é permitido.")).toBeInTheDocument();
    expect(campoValor).toHaveValue("10");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "A configuração não foi salva",
    );
  });

  it("protege a saída enquanto há alterações não salvas", async () => {
    const usuario = userEvent.setup();
    const confirmar = vi.spyOn(window, "confirm").mockReturnValue(false);
    renderizarFormulario();
    const campoValor = await screen.findByRole("textbox", {
      name: "Valor do frete fixo",
    });
    await usuario.clear(campoValor);
    await usuario.type(campoValor, "12");

    const eventoSaida = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(eventoSaida);
    expect(eventoSaida.defaultPrevented).toBe(true);

    const link = document.createElement("a");
    link.href = "/administracao/bh/pedidos";
    document.body.append(link);
    const eventoClique = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(eventoClique);

    expect(confirmar).toHaveBeenCalledWith(
      "Descartar as alterações não salvas desta configuração?",
    );
    expect(eventoClique.defaultPrevented).toBe(true);
    link.remove();
    confirmar.mockRestore();
  });

  it("retoma a entrada quando a sessão expira durante a leitura", async () => {
    substitutos.consultar.mockRejectedValue(
      new ErroApi({
        status: 401,
        codigo: "NAO_AUTENTICADO",
        mensagem: "Autenticação necessária.",
      }),
    );
    renderizarFormulario();

    await waitFor(() =>
      expect(substitutos.substituirRota).toHaveBeenCalledWith(
        "/administracao/entrar?retorno=%2Fadministracao%2Fbh%2Fconfiguracao-entrega",
      ),
    );
  });
});
