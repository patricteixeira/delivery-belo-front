import { notFound } from "next/navigation";
import { EntradaCliente } from "@/dominios/clientes/entrada-cliente";

export const dynamic = "force-dynamic";
export const metadata = { title: "Seu cadastro — Belô Café", robots: { index: false, follow: false } };

export default async function PaginaIdentificar({ params }: { params: Promise<{ slug_unidade: string }> }) {
  if ((await params).slug_unidade !== "bh") notFound();
  return <main className="publico-secao" id="conteudo-principal">
    <h1 className="publico-titulo publico-titulo-produto">Seu cadastro no Belô</h1>
    <EntradaCliente />
  </main>;
}
