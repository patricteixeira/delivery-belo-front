# Decisões vigentes do frontend

## Cardápios independentes

Cada unidade possui seu próprio cardápio. O frontend sempre resolve a unidade pela rota e
nunca mistura carrinhos, produtos ou dados entre restaurantes.

## Pagamento adiado

O pagamento será exclusivamente online, mas não integra esta etapa. Não deve existir
opção de pagamento na retirada, na entrega ou confirmação manual no painel.

## Desenvolvimento

TDD é obrigatório para todo código de aplicação. O ciclo é Red, Green, Refactor.

O código e os contratos próprios usam português brasileiro e a linguagem do domínio.
Identificadores são escritos sem acentos; textos, comentários e documentação usam UTF-8
com acentuação correta. Nomes técnicos impostos pelo ecossistema permanecem
convencionais.
