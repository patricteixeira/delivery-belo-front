"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";

import {
  gravarCarrinhoArmazenado,
  lerCarrinhoArmazenado,
} from "@/dominios/carrinho/armazenamento-carrinho";
import {
  reducerCarrinho,
  subtotalDaLinhaEmCentavos,
} from "@/dominios/carrinho/reducer-carrinho";
import type { ItemParaAdicionar, LinhaCarrinho } from "@/dominios/carrinho/tipos";

interface ValorCarrinho {
  slugUnidade: string;
  linhas: LinhaCarrinho[];
  quantidadeTotal: number;
  subtotalEmCentavos: number;
  adicionar(item: ItemParaAdicionar): void;
  alterarQuantidade(linhaId: string, quantidade: number): void;
  remover(linhaId: string): void;
  limpar(): void;
}

const ContextoCarrinho = createContext<ValorCarrinho | undefined>(undefined);

interface PropriedadesProvedorCarrinho {
  slugUnidade: string;
  children: ReactNode;
}

/**
 * Um carrinho por unidade, nunca mesclados: como os cardápios são independentes,
 * um identificador de produto de BH não existe em SP.
 */
export function ProvedorCarrinho({
  slugUnidade,
  children,
}: PropriedadesProvedorCarrinho) {
  const [estado, despachar] = useReducer(reducerCarrinho, slugUnidade, (slug) => ({
    linhas: lerCarrinhoArmazenado(slug),
  }));
  const unidadeHidratada = useRef(slugUnidade);

  useEffect(() => {
    if (unidadeHidratada.current !== slugUnidade) {
      unidadeHidratada.current = slugUnidade;
      despachar({ tipo: "restaurar", linhas: lerCarrinhoArmazenado(slugUnidade) });
      return;
    }

    gravarCarrinhoArmazenado(slugUnidade, estado.linhas);
  }, [slugUnidade, estado.linhas]);

  const valor = useMemo<ValorCarrinho>(
    () => ({
      slugUnidade,
      linhas: estado.linhas,
      quantidadeTotal: estado.linhas.reduce((soma, linha) => soma + linha.quantidade, 0),
      subtotalEmCentavos: estado.linhas.reduce(
        (soma, linha) => soma + subtotalDaLinhaEmCentavos(linha),
        0,
      ),
      adicionar: (item) => despachar({ tipo: "adicionar", item }),
      alterarQuantidade: (linha_id, quantidade) =>
        despachar({ tipo: "alterar_quantidade", linha_id, quantidade }),
      remover: (linha_id) => despachar({ tipo: "remover", linha_id }),
      limpar: () => despachar({ tipo: "limpar" }),
    }),
    [slugUnidade, estado.linhas],
  );

  return <ContextoCarrinho.Provider value={valor}>{children}</ContextoCarrinho.Provider>;
}

export function useCarrinho(): ValorCarrinho {
  const valor = useContext(ContextoCarrinho);

  if (!valor) {
    throw new Error("useCarrinho precisa estar dentro de ProvedorCarrinho.");
  }

  return valor;
}
