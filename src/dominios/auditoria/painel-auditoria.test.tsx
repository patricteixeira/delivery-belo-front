import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { expect, it, vi } from "vitest";
import { ProvedorUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import type { PapelUnidade } from "@/dominios/autenticacao/tipos";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";
import { servidor } from "@/testes/msw/servidor";
import { PainelAuditoria } from "./painel-auditoria";

const url = "http://127.0.0.1:8000/api/administracao/unidades/bh/auditoria/";
function montar(papel: PapelUnidade = "admin_geral") {
  process.env.NEXT_PUBLIC_ORIGEM_API = "http://127.0.0.1:8000";
  return render(<QueryClientProvider client={criarClienteConsultas()}><ProvedorUnidadeAtual unidade={{ id: 1, slug: "bh", nome: "BH", papel }}><PainelAuditoria /></ProvedorUnidadeAtual></QueryClientProvider>);
}

it.each(["gerente_unidade", "atendente"] as const)("não consulta auditoria como %s", (papel) => {
  const consultar = vi.fn(); servidor.use(http.get(url, consultar));
  montar(papel);
  expect(screen.getByRole("alert")).toHaveTextContent("administração geral");
  expect(consultar).not.toHaveBeenCalled();
});

it("mostra autoria e conteúdo excluído com filtro e paginação", async () => {
  const parametros: string[] = [];
  servidor.use(http.get(url, ({request}) => {
    parametros.push(new URL(request.url).search);
    return HttpResponse.json({ eventos: [{ id: 1, criado_em: "2026-09-25T12:00:00Z", ator: "gerencia", acao: "exclusao", recurso: "produtos", recurso_id: 10, antes: { nome: "Café removido", preco: "10.00" }, depois: null }], paginacao: { pagina: Number(new URL(request.url).searchParams.get("pagina") ?? 1), paginas: 2, total: 26 } });
  }));
  montar();
  await userEvent.click(await screen.findByText("Ver conteúdo registrado"));
  expect(screen.getByText("Café removido")).toBeInTheDocument();
  expect(screen.getByText("gerencia")).toBeInTheDocument();
  expect(screen.getByText("Registro removido")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", {name:"Próxima página"}));
  await screen.findByText("Página 2 de 2 · 26 registros");
  await userEvent.type(screen.getByLabelText("Usuário"), "gerencia");
  await userEvent.selectOptions(screen.getByRole("combobox", {name:"Ação", exact:true}), "exclusao");
  await userEvent.click(screen.getByRole("button", {name:"Filtrar"}));
  await screen.findByText("Página 1 de 2 · 26 registros");
  expect(parametros.at(-1)).toContain("ator=gerencia");
  expect(parametros.at(-1)).toContain("acao=exclusao");
});
