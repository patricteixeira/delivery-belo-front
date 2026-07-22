import type {
  AlteracaoEstadoPedido,
  EstadoFila,
  PedidoAdministrativo,
  RespostaFilaPedidos,
} from "@/dominios/pedidos/tipos";
import { clienteApi, type ClienteApi } from "@/infraestrutura/api/cliente-api";

export interface ApiPedidos {
  consultarFila(
    slugUnidade: string,
    estado?: EstadoFila,
  ): Promise<RespostaFilaPedidos>;
  alterarEstado(
    slugUnidade: string,
    pedidoId: number,
    alteracao: AlteracaoEstadoPedido,
  ): Promise<PedidoAdministrativo>;
}

export function criarApiPedidos(cliente: ClienteApi): ApiPedidos {
  return {
    consultarFila(slugUnidade, estado) {
      const filtro = estado ? `?estado=${encodeURIComponent(estado)}` : "";
      return cliente.solicitar<RespostaFilaPedidos>(
        `/api/administracao/unidades/${encodeURIComponent(slugUnidade)}/pedidos/${filtro}`,
      );
    },
    alterarEstado(slugUnidade, pedidoId, alteracao) {
      return cliente.solicitar<PedidoAdministrativo>(
        `/api/administracao/unidades/${encodeURIComponent(slugUnidade)}/pedidos/${pedidoId}/estado/`,
        {
          metodo: "PATCH",
          corpo: alteracao,
        },
      );
    },
  };
}

const apiPedidos = criarApiPedidos(clienteApi);

export const consultarFilaPedidos = apiPedidos.consultarFila;
export const alterarEstadoPedido = apiPedidos.alterarEstado;
