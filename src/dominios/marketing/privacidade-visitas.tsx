"use client";

import { useEffect, useState, useRef } from "react";
import { prepararCsrfCliente } from "@/dominios/clientes/api-cliente";
import { clienteApi } from "@/infraestrutura/api/cliente-api";
import estilos from "./visitas.module.css";

import { acompanharVisita, rota } from "./acompanhar-visita";
import { useCarrinho } from "@/dominios/carrinho/provedor-carrinho";

type Preferencia = { escolha: boolean | null; detalhada?: boolean };

export function PrivacidadeVisitas({ produto }: { produto?: number }) {
  const [escolha, definir] = useState<boolean | null>();
  const [antiga, indicarAntiga] = useState(false);
  const { linhas, restaurado, slugUnidade } = useCarrinho();
  const registro = useRef<ReturnType<typeof acompanharVisita>>(undefined);

  useEffect(() => {
    if (!escolha || !restaurado || slugUnidade !== "bh") return;
    const atual = acompanharVisita(produto);
    registro.current = atual;
    return () => {
      atual?.encerrar();
      registro.current = undefined;
    };
  }, [escolha, produto, restaurado, slugUnidade]);

  useEffect(() => {
    registro.current?.atualizarSacola(linhas);
  }, [escolha, linhas, produto, restaurado, slugUnidade]);
  const [aberta, abrir] = useState(false);
  const [salvando, salvar] = useState(false);
  const [erro, avisar] = useState(false);

  useEffect(() => {
    const controle = new AbortController();
    clienteApi
      .solicitar<Preferencia>(rota, { sinal: controle.signal })
      .then(({ escolha, detalhada }) => {
        if (controle.signal.aborted) return;
        const renovar = escolha === true && !detalhada;
        indicarAntiga(renovar);
        definir(renovar ? null : escolha);
        abrir(renovar || escolha === null);
      })
      .catch(() => {
        if (!controle.signal.aborted) avisar(true);
      });
    return () => controle.abort();
  }, [produto]);

  async function escolher(permitir: boolean) {
    salvar(true);
    avisar(false);
    try {
      await prepararCsrfCliente();
      const resposta = await clienteApi.solicitar<Preferencia>(rota, {
        metodo: "POST",
        corpo: permitir ? { permitir, versao: "interacoes-v2" } : { permitir },
      });
      if (permitir && !resposta.detalhada)
        throw new Error("Permissão pendente");
      if (!permitir) registro.current?.encerrar(true);
      definir(permitir);
      indicarAntiga(false);
      abrir(false);
    } catch {
      avisar(true);
    } finally {
      salvar(false);
    }
  }
  if (escolha === undefined && !erro) return null;
  if (!aberta)
    return (
      <button
        type="button"
        className={estilos.ajuste}
        onClick={() => abrir(true)}
      >
        Privacidade das visitas
      </button>
    );
  return (
    <aside className={estilos.visitas} aria-label="Privacidade das visitas">
      <div>
        <strong>
          {escolha
            ? "Registro de visitas permitido"
            : "Podemos registrar sua visita ao cardápio?"}
        </strong>
        <p>
          O marketing da Belô pode ver os produtos abertos, os horários, o tempo
          com a página visível, os cliques em botões e as mudanças na sacola.
          Usamos um cookie por até 90 dias para planejar campanhas. Se
          reconhecermos você ou se fizer um pedido, associamos esses dados ao
          seu histórico.
        </p>
        <p>
          Você pode recusar, mudar de ideia ou apagar as visitas deste
          navegador. Isso não afeta seu pedido nem autoriza ofertas.
        </p>
      </div>
      <div className={estilos.escolhas}>
        <button
          type="button"
          disabled={salvando}
          onClick={() => escolher(false)}
        >
          {escolha || antiga ? "Apagar visitas e recusar" : "Recusar"}
        </button>
        <button
          type="button"
          disabled={salvando}
          onClick={() => (escolha ? abrir(false) : escolher(true))}
        >
          {escolha ? "Manter permissão" : "Permitir"}
        </button>
      </div>
      {erro && (
        <p role="alert">
          Não foi possível confirmar a preferência. Tente novamente.
        </p>
      )}
    </aside>
  );
}
