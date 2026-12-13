"use client";

import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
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
  restaurado: boolean;
  linhas: LinhaCarrinho[];
  quantidadeTotal: number;
  subtotalEmCentavos: number;
  adicionar(item: ItemParaAdicionar): void;
  substituir(linhaId: string, item: ItemParaAdicionar): void;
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
  // O estado inicial é sempre vazio: ler `localStorage` na inicialização produziria
  // marcação diferente no servidor e no cliente, e a hidratação falharia. A
  // restauração acontece depois da montagem, já no navegador.
  const [estado, despachar] = useReducer(reducerCarrinho, {
    linhas: [],
    unidade_restaurada: null,
  });

  useEffect(() => {
    despachar({
      tipo: "restaurar",
      slug_unidade: slugUnidade,
      linhas: lerCarrinhoArmazenado(slugUnidade),
    });
  }, [slugUnidade]);

  useLayoutEffect(() => {
    // Só grava depois de ter restaurado esta unidade; caso contrário, o estado
    // vazio inicial apagaria o carrinho guardado, e uma troca de casa gravaria as
    // linhas da casa anterior sob a chave da nova. A gravação acompanha a
    // confirmação visual, antes que o cliente siga para outra página.
    if (estado.unidade_restaurada !== slugUnidade) {
      return;
    }

    gravarCarrinhoArmazenado(slugUnidade, estado.linhas);
  }, [slugUnidade, estado.unidade_restaurada, estado.linhas]);

  const valor = useMemo<ValorCarrinho>(
    () => ({
      slugUnidade,
      restaurado: estado.unidade_restaurada === slugUnidade,
      linhas: estado.linhas,
      quantidadeTotal: estado.linhas.reduce((soma, linha) => soma + linha.quantidade, 0),
      subtotalEmCentavos: estado.linhas.reduce(
        (soma, linha) => soma + subtotalDaLinhaEmCentavos(linha),
        0,
      ),
      adicionar: (item) => despachar({ tipo: "adicionar", item }),
      substituir: (linha_id, item) => despachar({ tipo: "substituir", linha_id, item }),
      alterarQuantidade: (linha_id, quantidade) =>
        despachar({ tipo: "alterar_quantidade", linha_id, quantidade }),
      remover: (linha_id) => despachar({ tipo: "remover", linha_id }),
      limpar: () => despachar({ tipo: "limpar" }),
    }),
    [slugUnidade, estado.linhas, estado.unidade_restaurada],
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
