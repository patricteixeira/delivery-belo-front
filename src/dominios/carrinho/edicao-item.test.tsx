import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import usuario from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it } from "vitest";

import type { CardapioPublico, ProdutoDetalhePublico } from "@/dominios/cardapio-publico/tipos";
import { gravarCarrinhoArmazenado, lerCarrinhoArmazenado } from "@/dominios/carrinho/armazenamento-carrinho";
import { PainelCarrinho } from "@/dominios/carrinho/painel-carrinho";
import { ProvedorCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import type { LinhaCarrinho } from "@/dominios/carrinho/tipos";
import { servidor } from "@/testes/msw/servidor";

const CAMINHO = "http://127.0.0.1:8000/api/unidades/bh";
const PRODUTO: ProdutoDetalhePublico = {
  id: 10, nome: "Café", descricao: "", preco: "10.00", chave_foto: "",
  categoria: { id: 1, nome: "Cafés" },
  grupos_adicionais: [{ id: 1, nome: "Leite", minimo_selecoes: 1, maximo_selecoes: 1,
    adicionais: [{ id: 31, nome: "Integral", acrescimo_preco: "0.00" }, { id: 32, nome: "Vegetal", acrescimo_preco: "3.00" }] }],
};
const LINHA: LinhaCarrinho = {
  linha_id: "10|31|sem açúcar", produto_id: 10, quantidade: 2, adicionais_ids: [31], observacao: "sem açúcar",
  exibicao: { nome: "Café", preco: "10.00", adicionais: [PRODUTO.grupos_adicionais[0]!.adicionais[0]!] },
};
const CARDAPIO: CardapioPublico = {
  unidade: { nome: "BH", slug: "bh" },
  categorias: [{ id: 1, nome: "Cafés", ordem: 1, produtos: [{ ...PRODUTO, ordem: 1 }] }],
};

beforeEach(() => {
  localStorage.clear();
  servidor.use(
    http.get(`${CAMINHO}/produtos/10/`, () => HttpResponse.json(PRODUTO)),
    http.get(`${CAMINHO}/informacoes/`, () => HttpResponse.json({ slug: "bh", aberto_agora: true })),
  );
});

function abrir(slug = "bh", linhas = [LINHA]) {
  gravarCarrinhoArmazenado(slug, linhas);
  return render(<ProvedorCarrinho slugUnidade={slug}>
    <PainelCarrinho cardapio={{ ...CARDAPIO, unidade: { nome: slug, slug } }} abertoAgora />
  </ProvedorCarrinho>);
}

async function editar() {
  await usuario.click(screen.getByRole("button", { name: "Editar Café" }));
  await screen.findByRole("button", { name: /Salvar alterações/ });
}

it("substitui opções, quantidade e observação e persiste sem duplicar a linha", async () => {
  const caches: string[] = [];
  servidor.use(http.get(`${CAMINHO}/produtos/10/`, ({ request }) => {
    caches.push(request.cache);
    return HttpResponse.json(PRODUTO);
  }));
  abrir();
  await editar();
  expect(screen.getByRole("checkbox", { name: /Integral/ })).toBeChecked();
  await usuario.click(screen.getByRole("checkbox", { name: /Integral/ }));
  await usuario.click(screen.getByRole("checkbox", { name: /Vegetal/ }));
  fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "3" } });
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "bem quente" } });
  await usuario.click(screen.getByRole("button", { name: /Salvar alterações/ }));
  await waitFor(() => expect(screen.getByTestId("subtotal")).toHaveTextContent("39,00"));
  expect(lerCarrinhoArmazenado("bh")).toMatchObject([{ quantidade: 3, adicionais_ids: [32], observacao: "bem quente" }]);
  expect(lerCarrinhoArmazenado("bh")).toHaveLength(1);
  expect(caches).toEqual(["no-store", "no-store"]);
  expect(screen.getByText(/Item atualizado/)).toHaveFocus();
});

it("cancelar descarta a edição e devolve o foco ao botão", async () => {
  abrir();
  await editar();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "alterado" } });
  await usuario.click(screen.getByRole("button", { name: /Cancelar edição/ }));
  expect(lerCarrinhoArmazenado("bh")).toEqual([LINHA]);
  await waitFor(() => expect(screen.getByRole("button", { name: "Editar Café" })).toHaveFocus());
});

it("preserva a montagem em falha de consulta e permite tentar novamente", async () => {
  servidor.use(http.get(`${CAMINHO}/produtos/10/`, () => HttpResponse.error()));
  abrir();
  await usuario.click(screen.getByRole("button", { name: "Editar Café" }));
  expect(await screen.findByText(/Não foi possível conferir/)).toBeVisible();
  expect(lerCarrinhoArmazenado("bh")).toEqual([LINHA]);
  servidor.use(http.get(`${CAMINHO}/produtos/10/`, () => HttpResponse.json(PRODUTO)));
  await usuario.click(screen.getByRole("button", { name: /Tentar novamente/ }));
  expect(await screen.findByRole("button", { name: /Salvar alterações/ })).toBeEnabled();
});

it("reconfere fechamento antes de salvar e preserva o item", async () => {
  abrir();
  await editar();
  servidor.use(http.get(`${CAMINHO}/informacoes/`, () => HttpResponse.json({ slug: "bh", aberto_agora: false })));
  await usuario.click(screen.getByRole("button", { name: /Salvar alterações/ }));
  expect(await screen.findByText(/Esta casa fechou/)).toBeVisible();
  expect(lerCarrinhoArmazenado("bh")).toEqual([LINHA]);
});

it("apresenta novo preço antes de exigir outra confirmação", async () => {
  abrir();
  await editar();
  servidor.use(http.get(`${CAMINHO}/produtos/10/`, () => HttpResponse.json({ ...PRODUTO, preco: "11.00" })));
  await usuario.click(screen.getByRole("button", { name: /Salvar alterações/ }));
  expect(await screen.findByText(/O cardápio mudou/)).toBeVisible();
  expect(lerCarrinhoArmazenado("bh")).toEqual([LINHA]);
  expect(screen.getByRole("button", { name: /Salvar alterações/ })).toHaveTextContent("22,00");
  await usuario.click(screen.getByRole("button", { name: /Salvar alterações/ }));
  await waitFor(() => expect(screen.getByTestId("subtotal")).toHaveTextContent("22,00"));
});

it("avisa sobre adicional removido e exige nova escolha obrigatória", async () => {
  servidor.use(http.get(`${CAMINHO}/produtos/10/`, () => HttpResponse.json({ ...PRODUTO,
    grupos_adicionais: [{ ...PRODUTO.grupos_adicionais[0], adicionais: [PRODUTO.grupos_adicionais[0]!.adicionais[1]] }],
  })));
  abrir();
  await editar();
  expect(screen.getByText(/Uma opção anterior não está mais disponível/)).toBeVisible();
  expect(screen.getByRole("button", { name: /Salvar alterações/ })).toBeDisabled();
  expect(lerCarrinhoArmazenado("bh")).toEqual([LINHA]);
});

it("não oferece edição em SP", () => {
  abrir("sp");
  expect(screen.queryByRole("button", { name: /Editar/ })).not.toBeInTheDocument();
});

it("reúne montagens iguais sem perder a soma das quantidades", async () => {
  const outra = { ...LINHA, linha_id: "10|31|", observacao: "", quantidade: 3 };
  abrir("bh", [LINHA, outra]);
  await usuario.click(screen.getAllByRole("button", { name: "Editar Café" })[0]!);
  await screen.findByRole("textbox");
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "" } });
  await usuario.click(screen.getByRole("button", { name: /Salvar alterações/ }));
  await waitFor(() => expect(lerCarrinhoArmazenado("bh")).toEqual([{ ...outra, quantidade: 5 }]));
  expect(screen.getByTestId("subtotal")).toHaveTextContent("50,00");
});

it("explica quando reunir montagens ultrapassaria a quantidade permitida", async () => {
  const outra = { ...LINHA, linha_id: "10|31|", observacao: "", quantidade: 32767 };
  abrir("bh", [LINHA, outra]);
  await usuario.click(screen.getAllByRole("button", { name: "Editar Café" })[0]!);
  await screen.findByRole("textbox");
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "" } });
  await usuario.click(screen.getByRole("button", { name: /Salvar alterações/ }));
  expect(await screen.findByText(/ultrapassa o limite/)).toBeVisible();
  expect(lerCarrinhoArmazenado("bh")).toEqual([LINHA, outra]);
});

it("404 ao salvar preserva tanto o carrinho quanto o rascunho", async () => {
  abrir();
  await editar();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "rascunho" } });
  servidor.use(http.get(`${CAMINHO}/produtos/10/`, () => new HttpResponse(null, { status: 404 })));
  await usuario.click(screen.getByRole("button", { name: /Salvar alterações/ }));
  expect(await screen.findByText(/não está mais disponível nesta casa/)).toBeVisible();
  expect(screen.getByRole("textbox")).toHaveValue("rascunho");
  expect(lerCarrinhoArmazenado("bh")).toEqual([LINHA]);
});
