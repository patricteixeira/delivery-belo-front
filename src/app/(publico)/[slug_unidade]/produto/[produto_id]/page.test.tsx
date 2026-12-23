import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import PaginaProduto from "@/app/(publico)/[slug_unidade]/produto/[produto_id]/page";
import { ProvedorCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { servidor } from "@/testes/msw/servidor";

const ORIGEM = "http://127.0.0.1:8000";

const BOWL = {
  id: 20,
  nome: "Bowl",
  descricao: "Bowl montado pelo cliente.",
  preco: "24.00",
  chave_foto: "",
  categoria: { id: 2, nome: "Brunch" },
  grupos_adicionais: [
    {
      id: 5,
      nome: "Escolha uma proteína",
      minimo_selecoes: 1,
      maximo_selecoes: 1,
      adicionais: [{ id: 31, nome: "Frango", acrescimo_preco: "8.00" }],
    },
  ],
};

const EXPEDIENTE_PUBLICO = Array.from({ length: 7 }, (_, dia_semana) => ({
  dia_semana,
  abre: "08:00",
  fecha: "22:00",
}));

const INFORMACOES = {
  nome: "Belô Café Savassi",
  slug: "bh",
  endereco: {},
  horarios_funcionamento: EXPEDIENTE_PUBLICO,
  aberto_agora: true,
  atendimento: {
    aceita_retirada: true,
    aceita_entrega: true,
    tempo_estimado_retirada_min: 15,
    tempo_estimado_entrega_min: 45,
  },
  frete: { modo: "gratis", valor: "0.00", faixas: [] },
};

function prepararProduto(abertoAgora = true) {
  servidor.use(
    http.get(`${ORIGEM}/api/unidades/bh/produtos/20/`, () => HttpResponse.json(BOWL)),
    http.get(`${ORIGEM}/api/unidades/bh/informacoes/`, () =>
      HttpResponse.json({ ...INFORMACOES, aberto_agora: abertoAgora }),
    ),
  );
}

async function renderizarProduto(produtoId = "20") {
  const elemento = await PaginaProduto({
    params: Promise.resolve({ slug_unidade: "bh", produto_id: produtoId }),
  });

  return render(<ProvedorCarrinho slugUnidade="bh">{elemento}</ProvedorCarrinho>);
}

describe("página de produto", () => {
  it("mostra os selos da equipe e os dois preços quando há promoção", async () => {
    prepararProduto();
    servidor.use(http.get(`${ORIGEM}/api/unidades/bh/produtos/20/`, () => HttpResponse.json({
      ...BOWL, selos: ["Recomendação"], preco: "19.00", preco_regular: "24.00",
    })));
    await renderizarProduto();
    expect(screen.getByText("Recomendação")).toBeInTheDocument();
    expect(screen.getByText("R$ 24,00", { selector: "del" })).toBeInTheDocument();
    expect(screen.getByText("R$ 19,00", { selector: "p" })).toBeInTheDocument();
  });

  it("oferece acesso ao pedido depois de adicionar pela página individual", async () => {
    prepararProduto();
    await renderizarProduto();
    const usuario = userEvent.setup();
    await usuario.click(screen.getByRole("checkbox", { name: /Frango/ }));
    await usuario.click(screen.getByRole("button", { name: /Adicionar ao pedido/ }));
    expect(screen.getByRole("link", { name: /Ver o pedido · 1 item/ })).toHaveAttribute("href", "/bh/carrinho");
  });

  it("apresenta nome, descrição, preço e grupos", async () => {
    prepararProduto();
    await renderizarProduto();

    expect(screen.getByRole("heading", { name: "Bowl", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Bowl montado pelo cliente.")).toBeInTheDocument();
    expect(screen.getByText("R$ 24,00", { selector: "p" })).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: /Escolha uma proteína/ }),
    ).toBeInTheDocument();
  });

  it("identifica a categoria do produto", async () => {
    prepararProduto();
    await renderizarProduto();

    expect(screen.getByText("Brunch")).toBeInTheDocument();
  });

  it("oferece retorno ao cardápio da unidade", async () => {
    prepararProduto();
    await renderizarProduto();

    expect(screen.getByRole("link", { name: /cardápio/i })).toHaveAttribute(
      "href",
      "/bh",
    );
  });

  it("reserva o espaço da foto", async () => {
    prepararProduto();
    await renderizarProduto();

    expect(screen.getByTestId("slot-foto")).toBeInTheDocument();
  });

  it("bloqueia adicionar quando a casa está fechada", async () => {
    prepararProduto(false);
    await renderizarProduto();

    expect(screen.getByRole("heading", { name: "Estamos fechados agora." })).toBeVisible();
    expect(screen.queryByRole("button", { name: /adicionar/i })).toBeNull();
  });

  it("com a casa aberta, o impedimento é a escolha pendente, não o horário", async () => {
    prepararProduto();
    await renderizarProduto();

    // O Bowl tem grupo obrigatório: continua bloqueado, mas por outra razão.
    expect(screen.queryByText(/fechada agora/i)).toBeNull();
    expect(screen.getByText(/selecione 1 opção/i)).toBeInTheDocument();
  });

  it("trata identificador não numérico como não encontrado", async () => {
    await expect(renderizarProduto("abc")).rejects.toThrow();
  });

  it("trata 404 do backend como não encontrado", async () => {
    servidor.use(
      http.get(`${ORIGEM}/api/unidades/bh/produtos/99/`, () =>
        HttpResponse.json(
          { erro: { codigo: "NAO_ENCONTRADO", mensagem: "Recurso não encontrado." } },
          { status: 404 },
        ),
      ),
      http.get(`${ORIGEM}/api/unidades/bh/informacoes/`, () =>
        HttpResponse.json(INFORMACOES),
      ),
    );

    await expect(renderizarProduto("99")).rejects.toThrow();
  });
});

it.each([true,false])("respeita a escolha de registrar visitas (%s) sem enviar dados pessoais", async (aceitar)=>{
  prepararProduto();
  const rota=ORIGEM+"/api/unidades/bh/marketing/visitas/";
  const enviados:unknown[]=[];
  document.cookie="csrftoken=teste";
  servidor.use(
    http.get(rota,()=>HttpResponse.json({escolha:null})),
    http.post(rota,async ({request})=>{
      enviados.push(await request.json());
      return HttpResponse.json({escolha:aceitar,detalhada:aceitar});
    }),
  );
  await renderizarProduto();
  const usuario=userEvent.setup();
  const botao=await screen.findByRole("button",{name:aceitar?"Permitir":"Recusar"});
  expect(enviados).toEqual([]);
  await usuario.click(botao);
  await screen.findByRole("button",{name:"Privacidade das visitas"});
  await waitFor(()=>expect(enviados).toEqual(aceitar?[{permitir:true,versao:"interacoes-v2"},{eventos:[expect.objectContaining({tipo:"visita",produto_id:20})]}]:[{permitir:false}]));
  if(aceitar){
    await usuario.click(screen.getByRole("button",{name:"Privacidade das visitas"}));
    await usuario.click(screen.getByRole("button",{name:"Apagar visitas e recusar"}));
    await waitFor(()=>expect(enviados.at(-1)).toEqual({permitir:false}));
  }
  document.cookie="csrftoken=;max-age=0";
});

it("registra a abertura real de produto quando já existe permissão", async ()=>{
  prepararProduto();
  const rota=ORIGEM+"/api/unidades/bh/marketing/visitas/";
  const enviados:unknown[]=[];
  document.cookie="csrftoken=teste";
  servidor.use(http.get(rota,()=>HttpResponse.json({escolha:true,detalhada:true})),http.post(rota,async ({request})=>{
    enviados.push(await request.json());return HttpResponse.json({ok:true});
  }));
  await renderizarProduto();
  await waitFor(()=>expect(enviados).toEqual([{eventos:[expect.objectContaining({tipo:"visita",produto_id:20})]}]));
  document.cookie="csrftoken=;max-age=0";
});

it("a permissão antiga exige nova escolha antes de medir a navegação",async()=>{
  prepararProduto();
  const rota=ORIGEM+"/api/unidades/bh/marketing/visitas/";
  const envios:unknown[]=[];
  servidor.use(http.get(rota,()=>HttpResponse.json({escolha:true,detalhada:false})),
    http.post(rota,async({request})=>{envios.push(await request.json());return HttpResponse.json({ok:true});}));
  await renderizarProduto();
  await screen.findByRole("button",{name:"Permitir"});
  expect(screen.getByText(/tempo.*cliques.*sacola/i)).toBeVisible();
  expect(envios).toHaveLength(0);
});

it("soma só o tempo visível e envia cliques e quantidades sem a observação",async()=>{
  prepararProduto();
  localStorage.clear();
  document.cookie="csrftoken=teste";
  const rota=ORIGEM+"/api/unidades/bh/marketing/visitas/";
  const eventos:{tipo:string;codigo:string;tempo_ms?:number}[]=[];
  servidor.use(http.get(rota,()=>HttpResponse.json({escolha:true,detalhada:true})),
    http.post(rota,async({request})=>{
      const dados=await request.json() as {eventos:typeof eventos};
      eventos.push(...(dados.eventos||[]));
      return HttpResponse.json({ok:true});
    }));
  let agora=100;
  const relogio=vi.spyOn(performance,"now").mockImplementation(()=>agora);
  const visibilidade=vi.spyOn(document,"visibilityState","get").mockReturnValue("visible");
  try{
    const tela=await renderizarProduto();
    await waitFor(()=>expect(eventos[0]?.tipo).toBe("visita"));
    const usuario=userEvent.setup();
    await usuario.type(screen.getByRole("textbox",{name:"Observação"}),"segredo");
    await usuario.click(screen.getByRole("checkbox",{name:/Frango/}));
    await usuario.click(screen.getByRole("button",{name:/Adicionar ao pedido/}));
    agora+=1200;
    visibilidade.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    await waitFor(()=>expect(eventos.some(e=>e.tempo_ms===1200)).toBe(true));
    agora+=16000;
    visibilidade.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    agora+=3000;
    tela.unmount();
    await waitFor(()=>expect(eventos.some(e=>e.tempo_ms===4200 && e.codigo===eventos[0]?.codigo)).toBe(true));
    expect(eventos).toContainEqual(expect.objectContaining({tipo:"adicional",produto_id:20}));
    expect(eventos).toContainEqual(expect.objectContaining({tipo:"incluir",produto_id:20}));
    expect(eventos.filter(e=>e.tipo==="adicionar")).toEqual([{tipo:"adicionar",produto_id:20,quantidade:1,codigo:expect.any(String)}]);
    expect(JSON.stringify(eventos)).not.toContain("segredo");
  }finally{relogio.mockRestore();visibilidade.mockRestore();document.cookie="csrftoken=;max-age=0";}
});