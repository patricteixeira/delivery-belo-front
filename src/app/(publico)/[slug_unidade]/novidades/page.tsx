import { Novidades } from "@/dominios/marketing/novidades";

export const metadata = {
  title: "Novidades da Belô",
  robots: { index: false, follow: false },
};

export default async function PaginaNovidades({
  params,
}: {
  params: Promise<{ slug_unidade: string }>;
}) {
  const { slug_unidade } = await params;
  return <Novidades slug={slug_unidade} />;
}
