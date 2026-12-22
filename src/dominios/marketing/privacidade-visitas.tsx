"use client";

import { useEffect, useState } from "react";
import { prepararCsrfCliente } from "@/dominios/clientes/api-cliente";
import { clienteApi } from "@/infraestrutura/api/cliente-api";
import estilos from "./visitas.module.css";

const rota = "/api/unidades/bh/marketing/visitas/";

async function registrar(produto_id: number) {
  await prepararCsrfCliente();
  return clienteApi.solicitar(rota, { metodo: "POST", corpo: { produto_id } });
}

export function PrivacidadeVisitas({ produto }: { produto?: number }) {
  const [escolha, definir] = useState<boolean | null>();
  const [aberta, abrir] = useState(false);
  const [salvando, salvar] = useState(false);
  const [erro, avisar] = useState(false);

  useEffect(() => {
    const controle = new AbortController();
    clienteApi
      .solicitar<{ escolha: boolean | null }>(rota, { sinal: controle.signal })
      .then(({ escolha }) => {
        if (controle.signal.aborted) return;
        definir(escolha);
        abrir(escolha === null);
        if (escolha && produto) void registrar(produto).catch(() => {});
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
      await clienteApi.solicitar(rota, { metodo: "POST", corpo: { permitir } });
      definir(permitir);
      abrir(false);
      if (permitir && produto && !escolha)
        void registrar(produto).catch(() => {});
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
            : "Podemos lembrar os produtos que você abriu?"}
        </strong>
        <p>
          Com sua permissão, usamos um cookie por até 90 dias. O marketing da
          Belô vê os produtos abertos e os horários, mesmo sem compra. Se
          reconhecermos você ou se fizer um pedido, ligamos as visitas ao seu
          histórico para planejar campanhas.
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
          {escolha ? "Apagar visitas e recusar" : "Recusar"}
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
