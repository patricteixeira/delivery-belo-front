import referencia from "./catalogo-bh-publicado.json";
import type { CardapioPublico } from "@/dominios/cardapio-publico/tipos";

// O JSON tem metadados heterogêneos por produto; os campos ausentes não são
// valores undefined serializados. A fixture segue o contrato público da API.
export const catalogoBH = {
  ...referencia,
  cardapio: referencia.cardapio as CardapioPublico,
};
