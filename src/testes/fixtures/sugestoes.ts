import type { CardapioPublico, ProdutoResumoPublico } from "@/dominios/cardapio-publico/tipos";
import type { LinhaCarrinho } from "@/dominios/carrinho/tipos";

function produto(id: number, nome: string, preco: string): ProdutoResumoPublico {
  return { id, nome, preco, descricao: nome, chave_foto: "", ordem: id };
}

export const CARDAPIO_SUGESTOES: CardapioPublico = {
  unidade: { nome: "Belô Café BH", slug: "bh" },
  categorias: [
    { id: 1, nome: "Principais", ordem: 1, produtos: [produto(1, "Galinhada Belô", "76.00")] },
    { id: 2, nome: "Softs / Cervejas", ordem: 2, produtos: [
      produto(2, "Coca Cola", "9.00"), produto(3, "Coca Cola Zero", "9.00"),
      produto(4, "Água sem gás", "8.00"), produto(5, "Long Neck", "17.00"),
    ] },
    { id: 3, nome: "Moktails/ Sucos", ordem: 3, produtos: [produto(6, "Suco de laranja", "16.00")] },
    { id: 4, nome: "Sobremesas", ordem: 4, produtos: [
      produto(7, "Brigadeiros da Casa", "10.00"), produto(8, "Bolo da Ju", "31.00"),
    ] },
    { id: 5, nome: "Cafés", ordem: 5, produtos: [
      produto(9, "Espresso", "10.00"), produto(10, "Cappuccino Cremoso", "15.00"),
      produto(11, "Opção com Leite Vegetal", "6.00"),
    ] },
    { id: 6, nome: "LANCHES", ordem: 6, produtos: [
      produto(12, "Pão de Queijo", "8.00"), produto(13, "Croissant Tradicional", "23.00"),
    ] },
    { id: 7, nome: "SOBREMESA", ordem: 7, produtos: [produto(14, "Doce do executivo", "0.00")] },
    { id: 8, nome: "Empório", ordem: 8, produtos: [produto(15, "Café Belô Grão", "39.00")] },
  ],
};

export function linhaDoProduto(id: number): LinhaCarrinho {
  const encontrado = CARDAPIO_SUGESTOES.categorias.flatMap((c) => c.produtos).find((p) => p.id === id)!;
  return { linha_id: `${id}||`, produto_id: id, quantidade: 1, adicionais_ids: [], observacao: "",
    exibicao: { nome: encontrado.nome, preco: encontrado.preco, adicionais: [] } };
}
