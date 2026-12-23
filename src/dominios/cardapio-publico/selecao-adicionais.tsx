"use client";

import { MiniaturaItemCardapio } from "@/dominios/cardapio-publico/miniatura-item-cardapio";
import { grupoAtingiuMaximo } from "@/dominios/cardapio-publico/regras-selecao";
import type { GrupoAdicionalPublico, GrupoComPrecoPendente } from "@/dominios/cardapio-publico/tipos";
import { formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";

interface PropriedadesSelecaoAdicionais {
  grupos: GrupoAdicionalPublico[];
  gruposComPrecoPendente?: GrupoComPrecoPendente[];
  selecionados: number[];
  aoAlternar(adicionalId: number): void;
  mostrarPrecosAvulsos?: boolean;
}

export function SelecaoAdicionais({
  grupos,
  gruposComPrecoPendente = [],
  selecionados,
  aoAlternar,
  mostrarPrecosAvulsos = false,
}: PropriedadesSelecaoAdicionais) {
  const selecionaveis = new Map(grupos.map((grupo) => [grupo.id, grupo]));
  const pendentes = new Map(gruposComPrecoPendente.map((grupo) => [grupo.id, grupo]));
  const gruposExibidos = [
    ...grupos,
    ...gruposComPrecoPendente.filter((grupo) => !selecionaveis.has(grupo.id)),
  ];

  return (
    <div className="publico-grupos">
      {gruposExibidos.map(({ id, nome }) => {
        const grupo = selecionaveis.get(id);
        const noLimite = grupo ? grupoAtingiuMaximo(grupo, selecionados) : false;

        return (
          <fieldset key={id} className="publico-grupo">
            <legend>
              {nome}
              {grupo ? (
                <span className="publico-grupo-regra">
                  {" "}{grupo.minimo_selecoes > 0 ? "obrigatório" : "opcional"} · limite de{" "}
                  {grupo.maximo_selecoes}
                </span>
              ) : null}
            </legend>

            {grupo && noLimite ? (
              <p className="publico-grupo-aviso" role="status">
                Limite de {grupo.maximo_selecoes} atingido neste grupo. Desmarque uma
                opção para trocar.
              </p>
            ) : null}

            <ul>
              {grupo?.adicionais.map((adicional) => {
                const marcado = selecionados.includes(adicional.id);

                return (
                  <li key={adicional.id}>
                    <label>
                      <input
                        checked={marcado}
                        disabled={noLimite && !marcado}
                        onChange={() => aoAlternar(adicional.id)}
                        data-acao-visita="adicional" type="checkbox"
                      />
                      <span className="nome-item-cardapio">
                        <MiniaturaItemCardapio chaveFoto={adicional.chave_foto} nome={adicional.nome} />
                        {adicional.nome}
                      </span>
                      <span className="publico-acrescimo">
                        {mostrarPrecosAvulsos && adicional.preco_avulso !== undefined
                          ? `${formatarReais(paraCentavos(adicional.preco_avulso))} avulso`
                          : `+ ${formatarReais(paraCentavos(adicional.acrescimo_preco))}`}
                      </span>
                    </label>
                  </li>
                );
              })}
              {pendentes.get(id)?.adicionais.map((adicional) => (
                <li key={adicional.id}>
                  <label className="publico-adicional-sem-preco">
                    <input type="checkbox" disabled />
                    <span>{adicional.nome}</span>
                    <span className="publico-acrescimo">Preço a definir</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        );
      })}
    </div>
  );
}
