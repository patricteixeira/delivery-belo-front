import { http, HttpResponse } from "msw";
import {servidor} from "@/testes/msw/servidor";
import { PrivacidadeVisitas } from "@/dominios/marketing/privacidade-visitas";
import { render, screen, waitFor } from "@testing-library/react";
import usuario from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CardapioPublico } from "@/dominios/cardapio-publico/tipos";
import { gravarCarrinhoArmazenado } from "@/dominios/carrinho/armazenamento-carrinho";
import { PainelCarrinho } from "@/dominios/carrinho/painel-carrinho";
import { ProvedorCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import type { LinhaCarrinho } from "@/dominios/carrinho/tipos";

const CARDAPIO: CardapioPublico = {
  unidade: { nome: "Belô Café Savassi", slug: "bh" },
  categorias: [
    {
      id: 1,
      nome: "Cafés",
      ordem: 1,
      produtos: [
        {
          id: 10,
          nome: "Espresso",
          descricao: "Café espresso.",
          preco: "8.50",
          chave_foto: "",
          ordem: 1,
        },
      ],
    },
  ],
};

const ESPRESSO: LinhaCarrinho = {
  linha_id: "10||",
  produto_id: 10,
  quantidade: 2,
  adicionais_ids: [],
  observacao: "",
  exibicao: { nome: "Espresso", preco: "8.50", adicionais: [] },
};

function renderizar(linhas: LinhaCarrinho[], pagbankReal = false) {
  gravarCarrinhoArmazenado("bh", linhas);

  return render(
    <ProvedorCarrinho slugUnidade="bh">
      <PainelCarrinho cardapio={CARDAPIO} abertoAgora pagbankReal={pagbankReal} />
    </ProvedorCarrinho>,
  );
}

describe("painel do carrinho", () => {
  it("exibe a finalização em produção quando a unidade aceita PagBank real", () => {
    vi.stubEnv("NEXT_PUBLIC_AMBIENTE", "producao");
    try {
      renderizar([ESPRESSO], true);
      expect(screen.getByRole("link", { name: "Finalizar pedido" })).toHaveAttribute("href", "/bh/finalizar");
    } finally { vi.unstubAllEnvs(); }
  });
  it("abre a finalização de BH na homologação somente com carrinho conferido", () => {
    vi.stubEnv("NEXT_PUBLIC_AMBIENTE", "homologacao");
    try {
      renderizar([ESPRESSO]);
      expect(screen.getByRole("link", { name: "Finalizar pedido" })).toHaveAttribute("href", "/bh/finalizar");
    } finally { vi.unstubAllEnvs(); }
  });
  beforeEach(() => {
    localStorage.clear();
  });

  it("mostra vazio legítimo com caminho de volta", () => {
    renderizar([]);

    expect(screen.getByText(/carrinho está vazio/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /cardápio/i })).toHaveAttribute(
      "href",
      "/bh",
    );
  });

  it("lista as linhas com subtotal", () => {
    renderizar([ESPRESSO]);

    expect(screen.getByRole("heading", { name: "Espresso" })).toBeInTheDocument();
    expect(screen.getByTestId("subtotal").textContent).toContain("17,00");
  });

  it("aumenta a quantidade", async () => {
    renderizar([ESPRESSO]);

    await usuario.click(screen.getByRole("button", { name: /aumentar/i }));

    expect(screen.getByTestId("subtotal").textContent).toContain("25,50");
  });

  it("diminui a quantidade", async () => {
    renderizar([ESPRESSO]);

    await usuario.click(screen.getByRole("button", { name: /diminuir/i }));

    expect(screen.getByTestId("subtotal").textContent).toContain("8,50");
  });

  it("remove a linha", async () => {
    renderizar([ESPRESSO]);

    await usuario.click(screen.getByRole("button", { name: /remover/i }));

    expect(screen.getByText(/carrinho está vazio/i)).toBeInTheDocument();
  });

  it("sinaliza produto indisponível e não o soma ao subtotal", () => {
    renderizar([{ ...ESPRESSO, produto_id: 99, linha_id: "99||" }]);

    expect(screen.getByText(/não está mais disponível/i)).toBeInTheDocument();
    expect(screen.getByTestId("subtotal").textContent).toContain("0,00");
  });

  it("sinaliza preço alterado mostrando o valor atual", () => {
    renderizar([
      { ...ESPRESSO, exibicao: { nome: "Espresso", preco: "7.00", adicionais: [] } },
    ]);

    expect(screen.getByText(/preço mudou/i)).toBeInTheDocument();
    expect(screen.getByText(/8,50/)).toBeInTheDocument();
  });

  it("mostra os adicionais e a observação da linha", () => {
    renderizar([
      {
        ...ESPRESSO,
        linha_id: "10|31|sem açúcar",
        adicionais_ids: [31],
        observacao: "sem açúcar",
        exibicao: {
          nome: "Espresso",
          preco: "8.50",
          adicionais: [{ id: 31, nome: "Dose extra", acrescimo_preco: "4.00" }],
        },
      },
    ]);

    expect(screen.getByText(/Dose extra/)).toBeInTheDocument();
    expect(screen.getByText(/sem açúcar/)).toBeInTheDocument();
  });

  it("não apresenta nenhum caminho de finalização", () => {
    renderizar([ESPRESSO]);

    expect(screen.queryByRole("button", { name: /finalizar/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /checkout|pagamento/i })).toBeNull();
  });
});

it("separa cliques de movimentos e ignora a restauração da sacola", async()=>{
  localStorage.clear();
  gravarCarrinhoArmazenado("bh",[ESPRESSO]);
  document.cookie="csrftoken=teste";
  const rota="http://127.0.0.1:8000/api/unidades/bh/marketing/visitas/";
  const eventos:{tipo:string;quantidade?:number;produto_id:number}[]=[];
  servidor.use(http.get(rota,()=>HttpResponse.json({escolha:true,detalhada:true})),
    http.post(rota,async({request})=>{
      const dados=await request.json() as {eventos:typeof eventos};
      eventos.push(...dados.eventos);
      return HttpResponse.json({ok:true});
    }));
  const tela=render(<ProvedorCarrinho slugUnidade="bh">
    <PrivacidadeVisitas/><PainelCarrinho cardapio={CARDAPIO} abertoAgora/>
  </ProvedorCarrinho>);
  const pessoa=usuario.setup();
  await screen.findByRole("button",{name:"Privacidade das visitas"});
  await pessoa.click(screen.getByRole("button",{name:/Aumentar quantidade/}));
  await pessoa.click(screen.getByRole("button",{name:/Diminuir quantidade/}));
  await pessoa.click(screen.getByRole("button",{name:/Remover Espresso/}));
  tela.unmount();
  await waitFor(()=>expect(eventos.map(e=>e.tipo)).toEqual(["aumentar","adicionar","diminuir","retirar","remover","retirar"]));
  expect(eventos.every(e=>e.produto_id===10)).toBe(true);
  expect(eventos.filter(e=>e.quantidade).map(e=>e.quantidade)).toEqual([1,1,2]);
  document.cookie="csrftoken=;max-age=0";
});