import { z } from "zod";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { obterOrigemApi } from "@/infraestrutura/ambiente/origem-api";
import { prepararCsrfCliente } from "@/dominios/clientes/api-cliente";

const dinheiro = z.string().regex(/^\d{1,6}\.\d{2}$/);
const esquemaPedido = z.object({
  numero: z.string().min(1).max(32),
  estado: z.enum(["criado", "confirmado", "em_preparo", "pronto", "saiu_para_entrega", "concluido", "cancelado"]),
  tipo_entrega: z.enum(["retirada", "entrega"]),
  subtotal: dinheiro,
  desconto: dinheiro.optional(),
  desconto_primeira_compra: z.boolean().optional(),
  cupom_codigo: z.string().max(40).optional(),
  taxa_entrega: dinheiro,
  total: dinheiro,
  tempo_estimado_min: z.number().int().min(0).max(32767),
  pagamento: z.object({
    estado: z.enum(["pendente", "aprovado", "expirado", "recusado", "estornado"]),
    metodo: z.enum(["pix", "cartao_credito"]).optional(),
    simulado: z.boolean().optional(),
    pix: z.string().max(4096).optional(),
    expira_em: z.iso.datetime({ offset: true }).optional(),
  }).transform((pagamento) => {
    if (!pagamento.pix) delete pagamento.expira_em;
    return pagamento;
  }).nullable(),
  whatsapp_vinculado: z.boolean().default(false),
  link_rastreio_ifood: z.string()
    .regex(/^https:\/\/meupedido\.ifood\.com\.br\/[A-Za-z0-9][^\s]*$/)
    .max(500)
    .optional(),
});

export type PedidoAcompanhado = z.infer<typeof esquemaPedido>;

export function codigoDePedidoValido(codigo: string): boolean {
  return /^[A-Za-z0-9_-]{24,64}$/.test(codigo);
}

export async function consultarPedidoBh(
  codigo: string, sinal: AbortSignal, buscar: typeof fetch = fetch,
): Promise<PedidoAcompanhado> {
  if (!codigoDePedidoValido(codigo)) {
    throw new ErroApi({ status: 404, codigo: "NAO_ENCONTRADO", mensagem: "Pedido não encontrado." });
  }
  const resposta = await buscar(new URL(`/api/unidades/bh/pedidos/${encodeURIComponent(codigo)}/`, obterOrigemApi()), {
    method: "GET", headers: { Accept: "application/json" },
    credentials: process.env.NEXT_PUBLIC_AMBIENTE === "homologacao" ? "same-origin" : "omit",
    cache: "no-store", referrerPolicy: "no-referrer", signal: sinal,
  });
  if (!resposta.ok) {
    throw new ErroApi({ status: resposta.status, codigo: "CONSULTA_INDISPONIVEL", mensagem: "Não foi possível consultar o pedido." });
  }
  // A projeção descarta o código público, o Pix legado e campos pessoais adicionais.
  return esquemaPedido.parse(await resposta.json());
}

// Só dois destinos são aceitos: a conversa com o número da casa ou, na homologação,
// o simulador. Qualquer outra URL vinda da API é recusada antes de navegar.
const destinoVinculo = z.string().regex(
  /^(https:\/\/wa\.me\/\d{10,15}\?text=[^\s]+|\/administracao\/bh\/simulador-whatsapp#codigo=[A-Z0-9]{8}&pedido=[A-Z]{2}-\d{3,})$/,
);
const esquemaVinculo = z.object({ url: destinoVinculo });
const esquemaErro = z.object({ erro: z.object({ codigo: z.string(), mensagem: z.string() }) });

export async function solicitarVinculoWhatsapp(
  codigo: string, buscar: typeof fetch = fetch,
): Promise<{ url: string }> {
  if (!codigoDePedidoValido(codigo)) {
    throw new ErroApi({ status: 404, codigo: "NAO_ENCONTRADO", mensagem: "Pedido não encontrado." });
  }
  const resposta = await buscar(new URL(`/api/unidades/bh/pedidos/${encodeURIComponent(codigo)}/whatsapp/`, obterOrigemApi()), {
    method: "POST",
    headers: { Accept: "application/json", "X-CSRFToken": await prepararCsrfCliente(buscar) },
    credentials: "same-origin", cache: "no-store", referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(10_000),
  });
  const dados: unknown = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const erro = esquemaErro.safeParse(dados);
    throw new ErroApi({
      status: resposta.status,
      codigo: erro.success ? erro.data.erro.codigo : "FALHA_INESPERADA",
      mensagem: erro.success ? erro.data.erro.mensagem : "Não foi possível abrir o WhatsApp agora. Tente novamente.",
    });
  }
  return esquemaVinculo.parse(dados);
}
