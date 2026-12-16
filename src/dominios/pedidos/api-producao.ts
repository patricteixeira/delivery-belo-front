import { clienteApi } from "@/infraestrutura/api/cliente-api";
import type { PedidoAdministrativo } from "./tipos";

export interface ConfiguracaoProducao {
  aceite_automatico: boolean;
  impressao_automatica: boolean;
}

export interface ReservaComanda {
  id: number;
  reserva: string;
  pedido: PedidoAdministrativo;
}

function caminho(slug: string) {
  return `/api/administracao/unidades/${encodeURIComponent(slug)}`;
}

export function consultarConfiguracaoProducao(slug: string) {
  return clienteApi.solicitar<ConfiguracaoProducao>(`${caminho(slug)}/configuracao-producao/`);
}

export function salvarConfiguracaoProducao(slug: string, configuracao: Partial<ConfiguracaoProducao>) {
  return clienteApi.solicitar<ConfiguracaoProducao>(`${caminho(slug)}/configuracao-producao/`, { metodo: "PATCH", corpo: configuracao });
}

export function reservarComanda(slug: string, estacao: string) {
  return clienteApi.solicitar<ReservaComanda | undefined>(`${caminho(slug)}/impressao/reservar/`, { metodo: "POST", corpo: { estacao } });
}

export function aceitarPedido(slug: string, pedidoId: number) {
  return clienteApi.solicitar<PedidoAdministrativo>(`${caminho(slug)}/pedidos/${pedidoId}/aceitar/`, { metodo: "POST", corpo: {} });
}

export function reenviarComanda(slug: string, pedidoId: number) {
  return clienteApi.solicitar<PedidoAdministrativo>(`${caminho(slug)}/pedidos/${pedidoId}/reenviar-comanda/`, { metodo: "POST", corpo: {} });
}

export async function autorizarEnvioComanda(slug: string, estacao: string, comanda: ReservaComanda) {
  await clienteApi.solicitar(`${caminho(slug)}/impressao/${comanda.id}/enviar/`, { metodo: "POST", corpo: { estacao, reserva: comanda.reserva } });
}

export async function registrarDisparoComanda(slug: string, estacao: string, comanda: Pick<ReservaComanda, "id" | "reserva">) {
  await clienteApi.solicitar(`${caminho(slug)}/impressao/${comanda.id}/registrar-disparo/`, { metodo: "POST", corpo: { estacao, reserva: comanda.reserva } });
}
