import { z } from "zod";
import type { InformacoesUnidade } from "@/dominios/cardapio-publico/tipos";
import { paraCentavos } from "@/dominios/dinheiro/dinheiro";
import { obterOrigemApi } from "@/infraestrutura/ambiente/origem-api";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { prepararCsrfCliente } from "@/dominios/clientes/api-cliente";

export interface EntradaCheckout {
  lembrar_cliente?: boolean;
  chave_checkout: string;
  total_conferido: string;
  tipo_entrega: "retirada" | "entrega";
  cliente_nome: string;
  cliente_telefone: string;
  cupom_codigo?: string;
  observacoes: string;
  endereco?: Record<string, string>;
  endereco_salvo_id?: string;
  dados_pagamento?: {
    metodo: "pix" | "cartao_credito";
    cpf: string;
    email: string;
    cartao_criptografado?: string;
  };
  itens: { produto_id: number; quantidade: number; adicionais_ids: number[]; observacao: string }[];
}

export type EntradaCotacao = Pick<EntradaCheckout, "tipo_entrega" | "cliente_telefone" | "endereco" | "itens" | "cupom_codigo">;

const moedaCotacao = z.string().regex(/^\d{1,6}\.\d{2}$/);
const esquemaCotacao = z.object({
  subtotal: moedaCotacao, desconto: moedaCotacao, taxa_entrega: moedaCotacao, total: moedaCotacao,
  tempo_estimado_min: z.number().int().positive(), cupom_codigo: z.string(),
  desconto_primeira_compra: z.boolean().optional(),
  cupom_frete_gratis: z.boolean().optional(),
});
export type CotacaoCheckout = z.infer<typeof esquemaCotacao>;

const esquemaCriacao = z.object({ codigo_publico: z.string().regex(/^[A-Za-z0-9_-]{24,64}$/) });
const esquemaErro = z.object({ erro: z.object({ codigo: z.string(), mensagem: z.string() }) });

export function calcularFrete(
  tipo: "retirada" | "entrega", subtotal: number, frete: InformacoesUnidade["frete"],
): number | null {
  if (tipo === "retirada" || frete.modo === "gratis") return 0;
  if (frete.modo === "fixo") return paraCentavos(frete.valor);
  if (frete.modo === "por_distancia") return null;
  const faixa = [...frete.faixas].sort((a, b) => paraCentavos(a.ate_subtotal) - paraCentavos(b.ate_subtotal))
    .find((item) => subtotal <= paraCentavos(item.ate_subtotal));
  return faixa ? paraCentavos(faixa.valor) : null;
}

async function enviar(caminho: string, corpo: unknown, buscar: typeof fetch, comCsrf = false, prazo = 15_000) {
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), prazo);
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
    if (comCsrf) headers["X-CSRFToken"] = await prepararCsrfCliente(buscar);
    const resposta = await buscar(new URL(caminho, obterOrigemApi()), {
      method: "POST", headers,
      body: JSON.stringify(corpo), credentials: "same-origin", cache: "no-store",
      referrerPolicy: "no-referrer", signal: controle.signal,
    });
    const dados: unknown = await resposta.json().catch(() => null);
    if (!resposta.ok) {
      const erro = esquemaErro.safeParse(dados);
      throw new ErroApi({
        status: resposta.status, codigo: erro.success ? erro.data.erro.codigo : "FALHA_INESPERADA",
        mensagem: erro.success ? erro.data.erro.mensagem : "Não foi possível concluir. Tente novamente.",
      });
    }
    return dados;
  } finally {
    clearTimeout(limite);
  }
}

export function criarPedidoBh(entrada: EntradaCheckout, buscar: typeof fetch = fetch) {
  return enviar("/api/pedidos/", { ...entrada, slug_unidade: "bh" }, buscar,
    entrada.lembrar_cliente !== undefined, entrada.dados_pagamento ? 25_000 : 15_000).then((dados) => esquemaCriacao.parse(dados));
}

export function cotarPedidoBh(entrada: EntradaCotacao, buscar: typeof fetch = fetch) {
  return enviar("/api/pedidos/cotar/", { ...entrada, slug_unidade: "bh" }, buscar)
    .then((dados) => esquemaCotacao.parse(dados));
}

export function simularPagamentoBh(codigo: string, buscar: typeof fetch = fetch) {
  if (!/^[A-Za-z0-9_-]{24,64}$/.test(codigo)) throw new Error("Código de pedido inválido.");
  return enviar(`/api/unidades/bh/pedidos/${codigo}/simular-pagamento/`, {}, buscar).then((dados) => esquemaCriacao.parse(dados));
}
