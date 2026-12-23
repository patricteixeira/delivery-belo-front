import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PapelUnidade } from "@/dominios/autenticacao/tipos";
import { FormularioPerfilPublico } from "@/dominios/perfil-publico/formulario-perfil-publico";
import type { PerfilPublico } from "@/dominios/perfil-publico/tipos";
import { ProvedorUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";

const substitutos = vi.hoisted(() => ({
  consultar: vi.fn(),
  alterar: vi.fn(),
}));

vi.mock("@/dominios/perfil-publico/api-perfil-publico", () => ({
  consultarPerfilPublico: substitutos.consultar,
  alterarPerfilPublico: substitutos.alterar,
}));

const ENDERECO = {
  cep: "30140-071",
  logradouro: "Rua Antônio de Albuquerque",
  numero: "123",
  bairro: "Savassi",
  cidade: "Belo Horizonte",
  complemento: "",
};

const PERFIL_COMPLETO: PerfilPublico = {
  endereco: ENDERECO,
  horarios_funcionamento: [
    { dia_semana: 0, abre: "08:00", fecha: "22:00" },
    { dia_semana: 1, abre: "08:00", fecha: "22:00" },
  ],
};

const PERFIL_VAZIO: PerfilPublico = { endereco: {}, horarios_funcionamento: [] };

function renderizarFormulario(papel: PapelUnidade = "gerente_unidade") {
  const clienteConsultas = criarClienteConsultas();

  return render(
    <QueryClientProvider client={clienteConsultas}>
      <ProvedorUnidadeAtual
        unidade={{ id: 1, nome: "Belô Café BH", slug: "bh", papel }}
      >
        <FormularioPerfilPublico />
      </ProvedorUnidadeAtual>
    </QueryClientProvider>,
  );
}

describe("formulário do perfil público", () => {
  beforeEach(() => {
    substitutos.consultar.mockReset();
    substitutos.alterar.mockReset();
    substitutos.consultar.mockResolvedValue(PERFIL_COMPLETO);
    substitutos.alterar.mockResolvedValue(PERFIL_COMPLETO);
  });

  it("apresenta os sete dias nomeados a partir de segunda", async () => {
    renderizarFormulario();

    expect(await screen.findByRole("group", { name: /Segunda/ })).toBeInTheDocument();

    for (const dia of ["Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"]) {
      expect(screen.getByRole("group", { name: new RegExp(dia) })).toBeInTheDocument();
    }
  });

  it("carrega o expediente e o endereço existentes", async () => {
    renderizarFormulario();

    await waitFor(() =>
      expect(screen.getByLabelText(/Aberta na segunda/i)).toBeChecked(),
    );
    expect(screen.getByLabelText(/Aberta no domingo/i)).not.toBeChecked();
    expect(screen.getByLabelText(/^Bairro/i)).toHaveValue("Savassi");
  });

  it("desabilita abertura e fechamento no dia marcado como fechado", async () => {
    renderizarFormulario();

    await waitFor(() =>
      expect(screen.getByLabelText(/Aberta na segunda/i)).toBeChecked(),
    );
    const grupoDomingo = screen.getByRole("group", { name: /Domingo/ });

    expect(within(grupoDomingo).getByLabelText(/Abre/i)).toBeDisabled();
    expect(
      within(screen.getByRole("group", { name: /Segunda/ })).getByLabelText(/Abre/i),
    ).toBeEnabled();
  });

  it("salva uma data fechada sem alterar a semana", async () => {
    substitutos.consultar.mockResolvedValue(PERFIL_COMPLETO);
    substitutos.alterar.mockResolvedValue(PERFIL_COMPLETO);
    renderizarFormulario();
    await waitFor(() => expect(screen.getByLabelText(/Aberta na segunda/i)).toBeChecked());
    fireEvent.click(screen.getByRole("button",{name:"Adicionar data"}));
    fireEvent.change(screen.getByLabelText("Data especial"),{target:{value:"2026-12-25"}});
    fireEvent.click(screen.getByRole("button",{name:/Salvar perfil público/i}));
    await waitFor(()=>expect(substitutos.alterar).toHaveBeenCalledWith("bh",{...PERFIL_COMPLETO,horarios_especiais:[{data:"2026-12-25"}]}));
  });

  it("avisa que a casa não aceita pedidos quando não há expediente", async () => {
    substitutos.consultar.mockResolvedValue(PERFIL_VAZIO);
    renderizarFormulario();

    expect(
      await screen.findByText(/não aceita pedidos enquanto nenhum dia estiver aberto/i),
    ).toBeInTheDocument();
  });

  it("bloqueia salvar e explica quando o fechamento não é posterior à abertura", async () => {
    renderizarFormulario();

    await waitFor(() =>
      expect(screen.getByLabelText(/Aberta na segunda/i)).toBeChecked(),
    );
    const grupoSegunda = screen.getByRole("group", { name: /Segunda/ });

    // `type="time"` não aceita clear()/type() do user-event; a mudança é disparada
    // diretamente, como o navegador faz ao escolher a hora.
    fireEvent.change(within(grupoSegunda).getByLabelText(/Fecha/i), {
      target: { value: "07:00" },
    });

    expect(
      await screen.findByText(/Segunda: o fechamento deve ser posterior à abertura\./),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /salvar/i })).toBeDisabled();
    expect(substitutos.alterar).not.toHaveBeenCalled();
  });

  it("salva o expediente ordenado e o endereço", async () => {
    const usuario = userEvent.setup();
    renderizarFormulario();

    await waitFor(() =>
      expect(screen.getByLabelText(/Aberta na segunda/i)).toBeChecked(),
    );
    await usuario.click(screen.getByRole("button", { name: /salvar/i }));

    await waitFor(() => expect(substitutos.alterar).toHaveBeenCalledTimes(1));
    expect(substitutos.alterar).toHaveBeenCalledWith("bh", {
      endereco: ENDERECO,
      horarios_funcionamento: PERFIL_COMPLETO.horarios_funcionamento,
    });
  });

  it("confirma o sucesso apenas depois da resposta do servidor", async () => {
    const usuario = userEvent.setup();
    let concluir: (perfil: PerfilPublico) => void = () => {};
    substitutos.alterar.mockReturnValue(
      new Promise<PerfilPublico>((resolver) => {
        concluir = resolver;
      }),
    );
    renderizarFormulario();

    await waitFor(() =>
      expect(screen.getByLabelText(/Aberta na segunda/i)).toBeChecked(),
    );
    await usuario.click(screen.getByRole("button", { name: /salvar/i }));

    expect(screen.queryByText(/perfil atualizado/i)).toBeNull();

    concluir(PERFIL_COMPLETO);

    expect(await screen.findByText(/perfil atualizado/i)).toBeInTheDocument();
  });

  it("preserva o formulário e mostra a mensagem quando o backend recusa", async () => {
    const usuario = userEvent.setup();
    substitutos.alterar.mockRejectedValue(
      new ErroApi({
        status: 400,
        codigo: "VALIDACAO",
        mensagem: "Expediente inválido.",
      }),
    );
    renderizarFormulario();

    await waitFor(() =>
      expect(screen.getByLabelText(/Aberta na segunda/i)).toBeChecked(),
    );
    await usuario.click(screen.getByRole("button", { name: /salvar/i }));

    expect(await screen.findByText("Expediente inválido.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Bairro/i)).toHaveValue("Savassi");
  });

  it("explica a restrição para quem não administra a unidade", async () => {
    renderizarFormulario("atendente");

    expect(await screen.findByText(/sem permissão/i)).toBeInTheDocument();
    expect(substitutos.consultar).not.toHaveBeenCalled();
  });
});
