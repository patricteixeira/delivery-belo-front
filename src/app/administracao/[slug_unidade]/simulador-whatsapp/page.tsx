import { notFound } from "next/navigation";
import { SimuladorWhatsapp } from "@/dominios/mensagens/simulador-whatsapp";
import { ShellAdministrativo } from "@/dominios/unidades/shell-administrativo";

// Só existe enquanto o número não está vinculado à Meta; o backend também recusa a
// rota fora do canal falso.
export default async function PaginaSimuladorWhatsapp({ params }: { params: Promise<{ slug_unidade: string }> }) {
  const { slug_unidade: slugUnidade } = await params;
  const ambiente = process.env.NEXT_PUBLIC_AMBIENTE;
  if (slugUnidade !== "bh" || (ambiente !== "homologacao" && ambiente !== "desenvolvimento")) notFound();
  return <ShellAdministrativo slugUnidade={slugUnidade}><SimuladorWhatsapp /></ShellAdministrativo>;
}
