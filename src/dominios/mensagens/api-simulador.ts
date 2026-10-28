import { clienteApi } from "@/infraestrutura/api/cliente-api";

export interface MensagemSimulada {
  direcao: "cliente" | "bot";
  texto: string;
  momento: string;
  estado: "enviada" | "fora_da_janela" | null;
}

export interface ConversaSimulada {
  mensagens: MensagemSimulada[];
}

function rota(slugUnidade: string) {
  return `/api/administracao/unidades/${encodeURIComponent(slugUnidade)}/whatsapp-simulado/mensagens/`;
}

export function consultarConversaSimulada(
  slugUnidade: string,
  numero: string,
  sinal?: AbortSignal,
): Promise<ConversaSimulada> {
  return clienteApi.solicitar<ConversaSimulada>(
    `${rota(slugUnidade)}?numero=${encodeURIComponent(numero)}`,
    { sinal },
  );
}

export function enviarMensagemSimulada(
  slugUnidade: string,
  numero: string,
  texto: string,
): Promise<ConversaSimulada> {
  return clienteApi.solicitar<ConversaSimulada>(rota(slugUnidade), {
    metodo: "POST",
    corpo: { numero, texto },
  });
}
