// As rotas públicas são renderizadas no servidor do Next, então o `page.route` do
// Playwright não alcança suas requisições — elas não saem do navegador. Este
// servidor determinístico ocupa o lugar do Django nos testes de fluxo público.

import { createServer } from "node:http";

const porta = Number(process.env.PORTA_API_FALSA ?? "8100");
// O mesmo servidor atende os dois cenários; o horário real não é simulado aqui porque
// a regra de expediente é do backend e já tem teste próprio lá.
const casaAberta = process.env.CASA_ABERTA !== "0";

const EXPEDIENTE = Array.from({ length: 7 }, (_, dia_semana) => ({
  dia_semana,
  abre: "08:00",
  fecha: "22:00",
}));

const ENDERECO_SAVASSI = {
  cep: "30140-071",
  logradouro: "Rua Antônio de Albuquerque",
  numero: "123",
  bairro: "Savassi",
  cidade: "Belo Horizonte",
  complemento: "",
};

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

// Complementos exercitam sugestões sobre o mesmo contrato público do Django.
for (const [id, nome, itens] of [
  [3, "Softs", [[30, "Coca Cola", "9.00"], [31, "Água sem gás", "8.00"]]],
  [4, "Sucos", [[40, "Suco de laranja", "16.00"]]],
  [5, "Sobremesas", [[50, "Brigadeiros da Casa", "10.00"], [51, "Bolo da Ju", "31.00"]]],
]) {
  const produtos = itens.map(([produtoId, nomeProduto, preco]) => ({
    id: produtoId, nome: nomeProduto, descricao: nomeProduto, preco,
    chave_foto: "", ordem: produtoId,
  }));
  CARDAPIO.categorias.push({ id, nome, ordem: id, produtos });
  for (const produto of produtos) {
    PRODUTOS[produto.id] = { ...produto, categoria: { id, nome }, grupos_adicionais: [] };
  }
}

const UNIDADES = {
  unidades: [
    {
      nome: "Belô Café Jardins",
      slug: "sp",
      endereco: {},
      horarios_funcionamento: EXPEDIENTE,
      aberto_agora: casaAberta,
    },
    {
      nome: "Belô Café Savassi",
      slug: "bh",
      endereco: ENDERECO_SAVASSI,
      horarios_funcionamento: EXPEDIENTE,
      aberto_agora: casaAberta,
    },
  ],
};

const INFORMACOES = {
  nome: "Belô Café Savassi",
  slug: "bh",
  endereco: ENDERECO_SAVASSI,
  horarios_funcionamento: EXPEDIENTE,
  aberto_agora: casaAberta,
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

  if (partes[0] !== "api" || partes[1] !== "unidades") {
    return responder(resposta, NAO_ENCONTRADO, 404);
  }

  if (partes.length === 2) {
    return responder(resposta, UNIDADES);
  }

  if (partes[2] !== "bh") {
    return responder(resposta, NAO_ENCONTRADO, 404);
  }

  if (partes[3] === "cardapio") {
    if (url.searchParams.get("incluir_opcoes") === "1") {
      return responder(resposta, { ...CARDAPIO, categorias: CARDAPIO.categorias.map((categoria) => ({
        ...categoria, produtos: categoria.produtos.map((produto) => ({
          ...produto, grupos_adicionais: PRODUTOS[produto.id]?.grupos_adicionais ?? [],
        })),
      })) });
    }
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
