import { useEffect, useState } from "react";
import { paraCentavos } from "@/dominios/dinheiro/dinheiro";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { cotarPedidoBh, type CotacaoCheckout, type EntradaCotacao } from "./checkout";

type Registro =
  | { chave: string; dados: CotacaoCheckout }
  | { chave: string; erro: string };

export function useCotacaoCheckout(entrada: EntradaCotacao, subtotal: number, automatica: boolean) {
  const [codigo, setCodigo] = useState("");
  const [cupomAplicado, setCupomAplicado] = useState("");
  const [solicitacao, definirSolicitacao] = useState({ assinatura: "", revisao: 0 });
  const [registro, definirRegistro] = useState<Registro>();

  function assinar(cupom: string) {
    return JSON.stringify({ ...entrada, ...(cupom ? { cupom_codigo: cupom } : {}) });
  }

  const assinatura = assinar(cupomAplicado);
  const manual = solicitacao.assinatura === assinatura;
  const chave = JSON.stringify([assinatura, subtotal, solicitacao.revisao]);
  const consultar = automatica || manual;
  const atual = registro?.chave === chave ? registro : undefined;

  useEffect(() => {
    if (!consultar) return;
    let cancelada = false;
    const temporizador = setTimeout(() => {
      void cotarPedidoBh(JSON.parse(assinatura) as EntradaCotacao).then((dados) => {
        if (cancelada) return;
        if (paraCentavos(dados.subtotal) !== subtotal) {
          definirRegistro({ chave, erro: "O cardápio mudou. Confira os preços no carrinho." });
          return;
        }
        definirRegistro({ chave, dados });
      }).catch((falha: unknown) => {
        if (!cancelada) definirRegistro({
          chave,
          erro: falha instanceof ErroApi ? falha.message : "Não foi possível calcular o pedido agora. Tente novamente.",
        });
      });
    }, manual ? 0 : 250);
    return () => {
      cancelada = true;
      clearTimeout(temporizador);
    };
  }, [assinatura, chave, consultar, manual, subtotal]);

  function cotar(novoCodigo = cupomAplicado) {
    const normalizado = novoCodigo.trim().toUpperCase();
    setCupomAplicado(normalizado);
    definirSolicitacao(({ revisao }) => ({ assinatura: assinar(normalizado), revisao: revisao + 1 }));
  }

  function removerCupom() {
    setCodigo("");
    setCupomAplicado("");
    definirSolicitacao(({ revisao }) => ({ assinatura: "", revisao: revisao + 1 }));
  }

  return {
    codigo, setCodigo, cupomAplicado, cotar, removerCupom,
    cotacao: atual && "dados" in atual ? atual.dados : undefined,
    erro: atual && "erro" in atual ? atual.erro : "",
    consultando: consultar && !atual,
  };
}
