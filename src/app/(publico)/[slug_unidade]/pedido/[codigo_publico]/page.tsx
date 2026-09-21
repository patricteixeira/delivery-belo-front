import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AcompanhamentoPedido } from "@/dominios/acompanhamento/acompanhamento-pedido";
import { codigoDePedidoValido } from "@/dominios/acompanhamento/api-acompanhamento";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Acompanhe seu pedido | Belô Café BH",
  description: "Consulte o andamento do seu pedido no Belô Café BH.",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export default async function PaginaPedido({ params }: {
  params: Promise<{ slug_unidade: string; codigo_publico: string }>;
}) {
  const { slug_unidade, codigo_publico } = await params;
  if (slug_unidade !== "bh" || !codigoDePedidoValido(codigo_publico)) notFound();
  return <main className="publico-secao" id="conteudo-principal">
    <Link className="publico-voltar" href="/bh" prefetch={false}>Voltar ao cardápio de BH</Link>
    <h1 className="publico-titulo publico-titulo-produto">Acompanhe seu pedido</h1>
    <AcompanhamentoPedido codigoPublico={codigo_publico} />
  </main>;
}
