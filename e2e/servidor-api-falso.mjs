// As rotas públicas são renderizadas no servidor do Next, então o `page.route` do
// Playwright não alcança suas requisições — elas não saem do navegador. Este
// servidor determinístico ocupa o lugar do Django nos testes de fluxo público.

import { createServer } from "node:http";

const porta = Number(process.env.PORTA_API_FALSA ?? "8100");

const CARDAPIO = {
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
          descricao: "Café espresso curto, torra própria.",
          preco: "8.50",
          chave_foto: "",
          ordem: 1,
        },
      ],
    },
    {
      id: 2,
      nome: "Brunch",
      ordem: 2,
      produtos: [
        {
          id: 20,
          nome: "Bowl",
          descricao: "Bowl montado pelo cliente.",
          preco: "24.00",
          chave_foto: "",
          ordem: 1,
        },
      ],
    },
  ],
};

const PRODUTOS = {
  10: {
    id: 10,
    nome: "Espresso",
    descricao: "Café espresso curto, torra própria.",
    preco: "8.50",
    chave_foto: "",
    categoria: { id: 1, nome: "Cafés" },
    grupos_adicionais: [],
  },
  20: {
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
        adicionais: [
          { id: 31, nome: "Frango", acrescimo_preco: "8.00" },
          { id: 32, nome: "Tofu", acrescimo_preco: "7.00" },
        ],
      },
    ],
  },
};

const INFORMACOES = {
  nome: "Belô Café Savassi",
  slug: "bh",
  atendimento: {
    aceita_retirada: true,
    aceita_entrega: true,
    tempo_estimado_retirada_min: 15,
    tempo_estimado_entrega_min: 45,
  },
  frete: { modo: "gratis", valor: "0.00", faixas: [] },
};

const NAO_ENCONTRADO = {
  erro: { codigo: "NAO_ENCONTRADO", mensagem: "Recurso não encontrado." },
};

function responder(resposta, corpo, status = 200) {
  const conteudo = JSON.stringify(corpo);

  resposta.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(conteudo),
  });
  resposta.end(conteudo);
}

createServer((requisicao, resposta) => {
  const url = new URL(requisicao.url ?? "/", `http://127.0.0.1:${porta}`);
  const partes = url.pathname.split("/").filter(Boolean);

  if (partes[0] !== "api" || partes[1] !== "unidades" || partes[2] !== "bh") {
    return responder(resposta, NAO_ENCONTRADO, 404);
  }

  if (partes[3] === "cardapio") {
    return responder(resposta, CARDAPIO);
  }

  if (partes[3] === "informacoes") {
    return responder(resposta, INFORMACOES);
  }

  if (partes[3] === "produtos") {
    const produto = PRODUTOS[Number(partes[4])];

    return produto
      ? responder(resposta, produto)
      : responder(resposta, NAO_ENCONTRADO, 404);
  }

  return responder(resposta, NAO_ENCONTRADO, 404);
}).listen(porta, "127.0.0.1", () => {
  process.stdout.write(`API falsa em http://127.0.0.1:${porta}\n`);
});
