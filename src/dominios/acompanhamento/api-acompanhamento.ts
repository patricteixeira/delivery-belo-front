import { z } from "zod";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { obterOrigemApi } from "@/infraestrutura/ambiente/origem-api";

const dinheiro = z.string().regex(/^\d{1,6}\.\d{2}$/);
const esquemaPedido = z.object({
  numero: z.string().min(1).max(32),
  estado: z.enum(["criado", "confirmado", "em_preparo", "pronto", "saiu_para_entrega", "concluido", "cancelado"]),
  tipo_entrega: z.enum(["retirada", "entrega"]),
  subtotal: dinheiro,
  taxa_entrega: dinheiro,
  total: dinheiro,
  tempo_estimado_min: z.number().int().min(0).max(32767),
  pagamento: z.object({ estado: z.enum(["pendente", "aprovado", "expirado", "recusado", "estornado"]) }).nullable(),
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
  // A projeção descarta código público, Pix e qualquer campo pessoal adicional.
  return esquemaPedido.parse(await resposta.json());
}
