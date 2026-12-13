"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { EstadoCardapio } from "@/dominios/cardapio-publico/tipos";
import { clienteApi } from "@/infraestrutura/api/cliente-api";

interface PausaCardapio {
  cardapio_pausado: boolean;
  estado_cardapio: EstadoCardapio;
}

export function ControlePausaCardapio({ slug, online }: { slug: string; online: boolean }) {
  const consultas = useQueryClient();
  const chave = ["pausa-cardapio", slug];
  const rota = `/api/administracao/unidades/${encodeURIComponent(slug)}/pausa-cardapio/`;
  const consulta = useQuery({
    queryKey: chave,
    queryFn: () => clienteApi.solicitar<PausaCardapio>(rota),
    refetchInterval: 30_000,
  });
  const mutacao = useMutation({
    mutationFn: (pausado: boolean) => clienteApi.solicitar<PausaCardapio>(rota, {
      metodo: "PATCH",
      corpo: { cardapio_pausado: pausado },
    }),
    onMutate: () => consultas.cancelQueries({ queryKey: chave }),
    onSuccess: (dados) => { consultas.setQueryData(chave, dados); },
  });
  const dados = consulta.data;
  const status = {
    aberto: "Ligado · dentro do expediente",
    fechado: "Ligado · fora do expediente",
    pausado: "Cardápio desligado",
  };

  return (
    <section className="controle-cardapio" aria-label="Disponibilidade do cardápio">
      <div>
        <h3>Cardápio online</h3>
        {dados ? (
          <p aria-live="polite">{status[dados.cardapio_pausado ? "pausado" : dados.estado_cardapio]}</p>
        ) : null}
        {consulta.isPending ? <p>Consultando disponibilidade…</p> : null}
        {consulta.isError ? <p role="alert">Não foi possível consultar a disponibilidade.</p> : null}
        {mutacao.isError ? <p role="alert">Não foi possível atualizar o cardápio. Tente novamente.</p> : null}
      </div>
      {dados ? (
        <button
          type="button"
          disabled={!online || consulta.isError || mutacao.isPending}
          onClick={() => mutacao.mutate(!dados.cardapio_pausado)}
        >
          {mutacao.isPending ? "Atualizando…" : dados.cardapio_pausado ? "Ligar cardápio" : "Desligar cardápio"}
        </button>
      ) : null}
    </section>
  );
}
