import type { PapelUnidade } from "@/dominios/autenticacao/tipos";
import type {
  EstadoPedido,
  PedidoAdministrativo,
} from "@/dominios/pedidos/tipos";

export interface AcaoPedido {
  rotulo: string;
  destino: EstadoPedido;
  exigeConfirmacao: boolean;
}

export function agruparFilaOperacional(pedidos: PedidoAdministrativo[]) {
  return {
    confirmado: pedidos.filter((pedido) => pedido.estado === "confirmado"),
    em_preparo: pedidos.filter((pedido) => pedido.estado === "em_preparo"),
    pronto: pedidos.filter((pedido) => pedido.estado === "pronto"),
    saiu_para_entrega: pedidos.filter(
      (pedido) => pedido.estado === "saiu_para_entrega",
    ),
  };
}

export function obterProximaAcao(
  estado: EstadoPedido,
  tipoEntrega: PedidoAdministrativo["tipo_entrega"],
): AcaoPedido | null {
  if (estado === "confirmado") {
    return {
      rotulo: "Iniciar preparo",
      destino: "em_preparo",
      exigeConfirmacao: false,
    };
  }

  if (estado === "em_preparo") {
    return {
      rotulo: "Marcar como pronto",
      destino: "pronto",
      exigeConfirmacao: false,
    };
  }

  if (estado === "pronto" && tipoEntrega === "entrega") {
    // A saída avisa o cliente de entrega pelo WhatsApp; ela não é pulada.
    return {
      rotulo: "Saiu para entrega",
      destino: "saiu_para_entrega",
      exigeConfirmacao: false,
    };
  }

  if (estado === "pronto") {
    return {
      rotulo: "Concluir pedido",
      destino: "concluido",
      exigeConfirmacao: true,
    };
  }

  if (estado === "saiu_para_entrega") {
    return {
      rotulo: "Entregue",
      destino: "concluido",
      exigeConfirmacao: true,
    };
  }

  return null;
}

export function podeCancelarPedidoCriado(papel: PapelUnidade): boolean {
  return papel === "admin_geral" || papel === "gerente_unidade";
}

export function substituirPedidoPreservandoFila(
  pedidos: PedidoAdministrativo[],
  pedidoAtualizado: PedidoAdministrativo,
): PedidoAdministrativo[] {
  const pedidosAtualizados = pedidos
    .filter((pedido) => pedido.id !== pedidoAtualizado.id)
    .concat(pedidoAtualizado);

  return pedidosAtualizados.sort((pedidoA, pedidoB) => {
    const diferencaCriacao =
      new Date(pedidoA.criado_em).getTime() -
      new Date(pedidoB.criado_em).getTime();
    return diferencaCriacao || pedidoA.id - pedidoB.id;
  });
}
