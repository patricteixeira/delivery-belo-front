"use client";

import { MiniaturaItemCardapio } from "@/dominios/cardapio-publico/miniatura-item-cardapio";
import { grupoAtingiuMaximo } from "@/dominios/cardapio-publico/regras-selecao";
import type { GrupoAdicionalPublico } from "@/dominios/cardapio-publico/tipos";
import { formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";

interface PropriedadesSelecaoAdicionais {
  grupos: GrupoAdicionalPublico[];
  selecionados: number[];
  aoAlternar(adicionalId: number): void;
  mostrarPrecosAvulsos?: boolean;
}

export function SelecaoAdicionais({
  grupos,
  selecionados,
  aoAlternar,
  mostrarPrecosAvulsos = false,
}: PropriedadesSelecaoAdicionais) {
  return (
    <div className="publico-grupos">
      {grupos.map((grupo) => {
        const noLimite = grupoAtingiuMaximo(grupo, selecionados);
        const obrigatorio = grupo.minimo_selecoes > 0;

        return (
          <fieldset key={grupo.id} className="publico-grupo">
            <legend>
              {grupo.nome}{" "}
              <span className="publico-grupo-regra">
                {obrigatorio ? "obrigatório" : "opcional"} · limite de{" "}
                {grupo.maximo_selecoes}
              </span>
            </legend>

            {noLimite ? (
              <p className="publico-grupo-aviso" role="status">
                Limite de {grupo.maximo_selecoes} atingido neste grupo. Desmarque uma
                opção para trocar.
              </p>
            ) : null}

            <ul>
              {grupo.adicionais.map((adicional) => {
                const marcado = selecionados.includes(adicional.id);

                return (
                  <li key={adicional.id}>
                    <label>
                      <input
                        checked={marcado}
                        disabled={noLimite && !marcado}
                        onChange={() => aoAlternar(adicional.id)}
                        type="checkbox"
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
            </ul>
          </fieldset>
        );
      })}
    </div>
  );
}
