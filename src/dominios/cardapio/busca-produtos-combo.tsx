import { useId, useMemo, useRef, useState } from "react";

import { MiniaturaItemCardapio } from "@/dominios/cardapio-publico/miniatura-item-cardapio";
import { formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";
import type { CategoriaCardapio, ProdutoCardapio } from "./tipos";

function normalizar(texto: string) {
  return texto.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function nomeSugerido(itens: ProdutoCardapio[]) {
  return itens.map((item) => item.nome).join(" + ").slice(0, 140);
}

interface Propriedades {
  categorias: CategoriaCardapio[];
  selecionados: ProdutoCardapio[];
  unico?: boolean;
  aoAlterar: (itens: ProdutoCardapio[]) => void;
}

export function BuscaProdutosCombo({ categorias, selecionados, unico, aoAlterar }: Propriedades) {
  const id = useId();
  const campo = useRef<HTMLInputElement>(null);
  const [texto, definirTexto] = useState("");
  const [aberta, definirAberta] = useState(false);
  const [indice, definirIndice] = useState(0);
  const produtos = useMemo(() => categorias.flatMap((categoria) =>
    categoria.produtos.filter((item) => !item.eh_combo).map((item) => ({
      item, categoria: categoria.nome, nome: normalizar(item.nome),
      pausado: !categoria.ativo || !item.ativo || !item.disponivel,
    }))), [categorias]);

  const termo = texto.trim().toLowerCase().normalize("NFC");
  const comAcento = termo !== normalizar(termo);
  const resultados = produtos.filter(({ item, nome }) =>
    (comAcento ? item.nome.toLowerCase().normalize("NFC") : nome).includes(termo)
    && !selecionados.some((atual) => atual.id === item.id));
  const mostrar = aberta && termo.length > 0;
  const ativo = resultados[indice];
  const total = selecionados.reduce((valor, item) => valor + paraCentavos(item.preco), 0);

  function adicionar(item: ProdutoCardapio) {
    aoAlterar([...selecionados, item]);
    definirTexto("");
    definirIndice(0);
    campo.current?.focus();
  }

  return (
    <div className="campo-editor-cardapio campo-editor-cardapio--largo busca-combo">
      {(!unico || !selecionados.length) && <>
        <label htmlFor={id}>Nome do produto</label>
        <input id={id} ref={campo} autoFocus role="combobox" autoComplete="off"
          aria-autocomplete="list" aria-expanded={mostrar && !!resultados.length}
          aria-controls={mostrar && resultados.length ? id + "-lista" : undefined}
          aria-activedescendant={mostrar && ativo ? id + "-" + ativo.item.id : undefined}
          placeholder={selecionados.length ? "Adicionar outro produto…" : "Digite para buscar no cardápio…"}
          value={texto} onFocus={() => definirAberta(true)} onBlur={() => definirAberta(false)}
          onChange={(evento) => {
            definirTexto(evento.target.value);
            definirAberta(true);
            definirIndice(0);
          }}
          onKeyDown={(evento) => {
            if (evento.nativeEvent.isComposing) return;
            if (evento.key === "Enter") {
              evento.preventDefault();
              if (mostrar && ativo) adicionar(ativo.item);
            } else if (mostrar && evento.key === "Escape") {
              evento.stopPropagation();
              definirTexto("");
            } else if (mostrar && resultados.length && ["ArrowDown", "ArrowUp"].includes(evento.key)) {
              evento.preventDefault();
              const passo = evento.key === "ArrowDown" ? 1 : -1;
              const proximo = (indice + passo + resultados.length) % resultados.length;
              definirIndice(proximo);
              document.getElementById(id + "-" + resultados[proximo]!.item.id)?.scrollIntoView?.({ block: "nearest" });
            }
          }}
        />
        {mostrar && (resultados.length ? (
          <ul role="listbox" aria-label="Produtos encontrados" id={id + "-lista"}>
            {resultados.map(({ item, categoria, pausado }, posicao) => (
              <li role="option" id={id + "-" + item.id} key={item.id} aria-selected={indice === posicao}
                onMouseDown={(evento) => evento.preventDefault()} onClick={() => adicionar(item)}>
                <MiniaturaItemCardapio chaveFoto={item.chave_foto} nome={item.nome} />
                <span>{item.nome}<small>{categoria}{pausado && " · Indisponível"}</small></span>
                <strong>{formatarReais(paraCentavos(item.preco))}</strong>
                <b aria-hidden="true">+</b>
              </li>
            ))}
          </ul>
        ) : <small role="status">Nenhum produto encontrado. Tente outra parte do nome.</small>)}
      </>}
      {selecionados.length > 0 && (
        <div aria-label="Itens do combo" role="group">
          {selecionados.map((item) => (
            <div className="item-escolhido-combo" key={item.id}>
              <MiniaturaItemCardapio chaveFoto={item.chave_foto} nome={item.nome} />
              <span>{item.nome}</span>
              <strong>{formatarReais(paraCentavos(item.preco))}</strong>
              <button type="button" aria-label={"Remover " + item.nome}
                onClick={() => {
                  aoAlterar(selecionados.filter((atual) => atual.id !== item.id));
                  campo.current?.focus();
                }}>×</button>
            </div>
          ))}
          {!unico && <small>Incluídos no combo · Total sem descontos de {formatarReais(total)}</small>}
        </div>
      )}
    </div>
  );
}
