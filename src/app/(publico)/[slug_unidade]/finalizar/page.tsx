import Link from "next/link";
import { notFound } from "next/navigation";
import { lerCardapioParaCarrinho, lerInformacoesUnidade } from "@/dominios/cardapio-publico/api-cardapio-publico";
import { FinalizarPedido } from "@/dominios/checkout/finalizar-pedido";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

export const dynamic = "force-dynamic";
export const metadata = { title: "Finalizar pedido — Belô Café", robots: { index: false, follow: false } };

export default async function PaginaFinalizar({ params }: { params: Promise<{ slug_unidade: string }> }) {
  const { slug_unidade } = await params;
  const ambiente = process.env.NEXT_PUBLIC_AMBIENTE;
  if (slug_unidade !== "bh" || (ambiente !== "homologacao" && ambiente !== "producao")) notFound();
  const dados = await Promise.all([lerCardapioParaCarrinho("bh"), lerInformacoesUnidade("bh")]).catch((erro: unknown) => {
    if (erro instanceof ErroApi && erro.status === 404) notFound();
    throw erro;
  });
  if (ambiente === "producao" && (
    dados[1].pagamento?.provedor !== "pagbank" || dados[1].pagamento.sandbox
  )) notFound();
  return <main className="publico-secao" id="conteudo-principal">
    <Link className="publico-voltar" href="/bh/carrinho">Voltar ao carrinho</Link>
    <h1 className="publico-titulo publico-titulo-produto">Finalizar pedido</h1>
    <FinalizarPedido cardapio={dados[0]} informacoes={dados[1]} />
  </main>;
}
