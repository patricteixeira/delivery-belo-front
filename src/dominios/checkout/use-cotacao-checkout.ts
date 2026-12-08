import { useRef, useState } from "react";
import { paraCentavos } from "@/dominios/dinheiro/dinheiro";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { cotarPedidoBh, type CotacaoCheckout, type EntradaCotacao } from "./checkout";

export function useCotacaoCheckout(entrada: EntradaCotacao, subtotal: number) {
  const [codigo, setCodigo] = useState("");
  const [cupomAplicado, setCupomAplicado] = useState("");
  const [registro, setRegistro] = useState<{ assinatura: string; dados: CotacaoCheckout }>();
  const [consultando, setConsultando] = useState(false);
  const [erro, setErro] = useState("");
  const emAndamento = useRef(false);

  const cotacao = registro?.assinatura === JSON.stringify({ ...entrada, cupom_codigo: cupomAplicado })
    ? registro.dados : undefined;

  async function cotar(novoCodigo = cupomAplicado) {
    if (emAndamento.current) return;
    emAndamento.current = true;
    setConsultando(true);
    setErro("");
    const dados = { ...entrada, cupom_codigo: novoCodigo.trim().toUpperCase() };
    try {
      const resposta = await cotarPedidoBh(dados);
      if (paraCentavos(resposta.subtotal) !== subtotal) {
        setErro("O cardápio mudou. Confira os preços no carrinho.");
        setRegistro(undefined);
        return;
      }
      setCupomAplicado(resposta.cupom_codigo);
      setRegistro({ assinatura: JSON.stringify({ ...dados, cupom_codigo: resposta.cupom_codigo }), dados: resposta });
    } catch (falha) {
      setErro(falha instanceof ErroApi ? falha.message : "Não foi possível calcular o pedido agora. Tente novamente.");
    } finally {
      setConsultando(false);
      emAndamento.current = false;
    }
  }

  function removerCupom() {
    setCodigo("");
    setCupomAplicado("");
    setRegistro(undefined);
    setErro("");
  }

  return { codigo, setCodigo, cupomAplicado, cotacao, consultando, erro, cotar, removerCupom };
}
