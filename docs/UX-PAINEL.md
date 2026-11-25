# Especificação de UX do painel

**Estado:** comportamento decidido para o primeiro marco; direção editorial e tátil da
entrada foi provada no M2, o shell por unidade no M3, a fila operacional no M4, a
configuração de entrega no M5 e o cardápio administrativo no M6.

## 1. Princípio do produto

O painel existe para dar continuidade ao trabalho da unidade. Ele deve reduzir dúvida,
preservar contexto e tornar a próxima ação evidente sem transformar a operação em um
dashboard genérico.

Três compromissos orientam todas as telas:

1. **prioridade antes de volume:** o que exige ação aparece antes de métricas;
2. **estado real antes de sensação de velocidade:** sucesso só após confirmação da API;
3. **identidade antes de ornamento:** linguagem visual do Belô Café com leitura
   operacional intacta.

## 2. Pessoas e permissões

### Atendente

Trabalha na fila, consulta detalhes e avança pedidos confirmados até conclusão. Não vê
configuração de entrega nem gestão do cardápio. Não cancela pedidos criados.

### Gerente de unidade

Opera a fila, pode cancelar pedido ainda `criado` com motivo, configura atendimento e
gere o cardápio da unidade vinculada.

### Administrador geral

Tem as mesmas capacidades administrativas nas unidades para as quais o backend devolver
vínculo ativo. O frontend não presume acesso global fora desse contexto.

## 3. Arquitetura de informação

Navegação autenticada:

- **Pedidos** — destino inicial da unidade;
- **Entrega** — apenas gerente e administrador;
- **Cardápio** — apenas gerente e administrador;
- **Trocar unidade** — quando houver mais de uma;
- **Conta / sair**.

A unidade atual permanece visível no cabeçalho e na URL. Trocar de unidade é uma ação
deliberada; não existe seletor silencioso que mude dados durante um formulário.

## 4. Entrada e sessão

### Tela de entrada

- título direto: “Entrar no painel”;
- campos `Identificador` e `Senha` com rótulos persistentes;
- botão “Entrar”;
- estado de envio impede duplicação e mantém dimensões estáveis;
- mensagem de credencial inválida não revela se a conta existe;
- limite excedido informa espera sem contagem inventada;
- erro de rede preserva o identificador e limpa a senha somente se a política de
  segurança exigir nova digitação.

O carregamento inicial prepara CSRF antes de habilitar o envio. Falha nessa preparação
mostra uma ação “Tentar novamente”, não um formulário destinado a falhar.

### Retomada de sessão

Ao abrir uma rota autenticada:

- mostrar shell estável enquanto a sessão é consultada;
- sessão válida hidrata usuário e unidades;
- sessão expirada conduz à entrada com mensagem breve;
- ausência de unidade ativa mostra um estado de acesso, não uma página vazia.

### Saída

“Sair” confirma a resposta `204`, limpa dados em memória e navega para a entrada. Se a
rede falhar, informa que a saída não pôde ser confirmada e oferece repetição; não finge
que o cookie do servidor foi encerrado.

## 5. Escolha de unidade

- uma unidade: redirecionamento direto para pedidos;
- várias: lista com nome e papel, sem expor IDs operacionais;
- URL de unidade sem vínculo: estado “Você não tem acesso a esta unidade” e atalhos para
  unidades permitidas;
- troca durante formulário alterado: pedir confirmação antes de descartar mudanças.

## 6. Fila de pedidos

### Composição

Em tablet e desktop, o quadro tem quatro raias:

1. `Confirmados`;
2. `Em preparo`;
3. `Prontos`;
4. `Saíram para entrega`.

Cada raia preserva FIFO. Em celular, as raias viram seções ou abas com contagem textual,
mantendo uma visão acessível de todas as etapas sem rolagem horizontal obrigatória.

Pedidos `criado` aparecem no filtro **Pedidos criados**. O cancelamento nesse filtro
exige gerente ou administrador. `concluido` e `cancelado` saem da fila e o
menu **Histórico** usa o [contrato próprio](HISTORICO-PEDIDOS.md), com todos os
estados, filtros, paginação e segunda via.

### Cartão de pedido

Informação primária, visível sem expansão:

- número do pedido;
- estado por texto e tratamento visual;
- horário e tempo decorrido;
- retirada ou entrega;
- nome do cliente;
- resumo de itens e total;
- próxima ação permitida.

Detalhe expandido:

- telefone;
- endereço somente quando houver entrega;
- observações;
- itens, quantidades, observações e adicionais de snapshot;
- subtotal, desconto, frete e total;
- tempo estimado.

Dados de contato não são copiados automaticamente. Qualquer ação futura de cópia deve
ser explícita e comunicar o que foi copiado.

### Transições

| Estado atual | Ação principal | Resultado |
|---|---|---|
| `confirmado` | “Aceitar pedido” ou “Iniciar preparo”, conforme a impressão | Aguarda impressão ou avança para `em_preparo` |
| `em_preparo` | “Marcar como pronto” | `pronto` |
| `pronto` (retirada) | “Concluir pedido” | `concluido` e saída da fila |
| `pronto` (entrega) | “Saiu para entrega” | `saiu_para_entrega` |
| `saiu_para_entrega` | “Entregue” | `concluido` e saída da fila |

Durante a mutação, somente o pedido afetado fica em progresso. A resposta atualiza o
cartão; conflito mantém o estado conhecido, avisa que o pedido mudou e refaz a fila.

“Concluir pedido” exige confirmação curta porque remove o cartão da operação atual.
Iniciar preparo e marcar como pronto não exigem diálogo extra; ação clara e feedback
imediato são suficientes.

### Cancelamento de `criado`

Disponível somente a gerente/administrador no filtro de criados:

- ação secundária e visualmente destrutiva;
- diálogo com número do pedido e consequência;
- motivo obrigatório em campo de texto;
- foco inicial no título ou campo conforme a primitiva escolhida;
- sucesso remove o cartão do filtro;
- atendente não recebe o controle.

O painel nunca oferece confirmação manual de `criado`.

### Sincronização

- leitura a cada 10 segundos na aba visível. A consulta da fila operacional
  também roda em segundo plano na estação da cozinha;
- “Atualizado às HH:mm:ss” próximo ao controle de atualização;
- atualização em segundo plano não apaga nem bloqueia o quadro;
- offline mostra faixa persistente e marca dados como possivelmente desatualizados;
- reconexão refaz a consulta;
- sem pedidos é um estado positivo: “Nenhum pedido aguardando ação”.

Na estação da cozinha, a versão local de 12/11 toca um aviso por pedido novo na
fila operacional. Veja o [controle de som](OPERACAO-COZINHA.md#aviso-sonoro-de-novos-pedidos).

## 7. Configuração de entrega

### Estrutura do formulário

1. **Formas de atendimento**
   - aceita retirada;
   - aceita entrega.
2. **Frete**
   - fixo;
   - grátis;
   - por faixa.
3. **Estimativas**
   - retirada em minutos;
   - entrega em minutos.

Campos irrelevantes ao modo selecionado são removidos da navegação por teclado e seu
valor enviado é normalizado conforme o contrato. O resumo antes de salvar explica o
efeito: mudanças valem para novos pedidos, não para pedidos existentes.

### Frete por faixa

Cada linha contém limite de subtotal e valor. A pessoa pode adicionar e remover linhas;
limites são apresentados em ordem crescente. A interface antecipa duplicidade, valor
negativo e linha incompleta, mas exibe também a validação devolvida pelo backend.

Remover a última faixa enquanto `por_faixa` estiver selecionado deixa o formulário
inválido e explica como corrigir; não troca o modo silenciosamente.

### Salvamento

- botão “Salvar configuração” habilitado apenas com mudança válida;
- durante envio, campos permanecem legíveis e o botão evita duplicação;
- sucesso confirmado atualiza o estado-base e anuncia “Configuração salva”;
- falha preserva o rascunho;
- sair com alterações não salvas pede confirmação.

## 8. Gestão do cardápio

**Estado:** implementada e validada no M6 em desktop e celular. A superfície usa um
inventário editorial hierárquico, com ações textuais, diálogos de largura adaptável e
confirmação contextual para exclusões.

### Hierarquia

A tela respeita a estrutura real:

```text
Categoria
└── Produto
    └── Grupo de adicionais
        └── Adicional
```

A leitura inicial mostra ativos, inativos, disponíveis e indisponíveis. Filtros de
visibilidade ajudam a localizar itens, mas não alteram a resposta canônica.

### Categorias

- criar, editar nome, ordem e estado editorial;
- excluir somente quando não houver produtos;
- `RECURSO_EM_USO` explica que produtos devem ser realocados ou removidos primeiro;
- ordenação numérica é explícita; arrastar e soltar não é requisito do primeiro marco.

### Produtos

- categoria, nome, descrição, preço, chave de foto existente, ordem, ativo e disponível;
- preço sempre editado como decimal monetário, sem cálculo em ponto flutuante;
- “Ativo” significa publicado editorialmente;
- “Disponível” é o controle rápido de estoque temporário;
- upload de imagem não aparece enquanto não houver contrato.

### Grupos e adicionais

- grupo pertence a um produto e define mínimo/máximo;
- adicional pertence a um grupo e possui acréscimo e disponibilidade;
- formulário explica a consequência de grupo obrigatório;
- máximo menor que mínimo é impedido localmente e confirmado pelo backend;
- relações fora da unidade nunca aparecem como opções.

### Edição rápida

Alternar disponibilidade:

- possui rótulo textual completo, não apenas ícone;
- mostra progresso no controle afetado;
- aguarda resposta do servidor;
- reverte visualmente e explica a falha;
- não altera `ativo` implicitamente.

### Criação, edição e exclusão

Formulários podem usar painel lateral ou diálogo somente se foco e espaço funcionarem em
tablet e celular. Em telas estreitas, uma rota ou superfície de largura total é
preferível a um diálogo comprimido.

Exclusões exibem recurso e consequência. Nunca se usa confirmação apenas por cor ou
“Tem certeza?” sem contexto.

## 9. Estados de interface

| Estado | Comportamento |
|---|---|
| Carregamento inicial | estrutura estável e descrição acessível |
| Atualização | conteúdo permanece, indicador não bloqueante |
| Vazio | explica o significado e próxima ação, se houver |
| Offline | preserva leitura anterior marcada e bloqueia mutações |
| Erro de rede/5xx | mensagem contextual e “Tentar novamente” |
| Validação | resumo e mensagem junto ao campo |
| Sem sessão | entrada, sem apagar a causa da navegação |
| Sem permissão | sessão mantida e caminho permitido oferecido |
| Não encontrado | não revela se o recurso pertence a outra unidade |
| Conflito | estado não alterado e atualização solicitada |
| Sucesso | confirmação textual depois da API |

Mensagens internas do backend não são despejadas na tela; códigos conhecidos recebem
texto editorial coerente e falhas desconhecidas ganham uma mensagem segura.

## 10. Responsividade

Pontos de verificação, não breakpoints de design rígidos:

- 390 × 844: celular;
- 768 × 1024: tablet vertical, contexto principal;
- 1024 × 768: tablet horizontal/balcão;
- 1440 × 900: desktop.

Em 200% de zoom, conteúdo e ações continuam acessíveis sem sobreposição. Alvos de ação
operacional buscam pelo menos 44 × 44 CSS pixels, acima do mínimo normativo, quando o
layout permitir.

## 11. Direção visual

A primeira fatia visual deve explorar uma linguagem editorial e tátil coerente com um
café contemporâneo: contraste quente, tipografia com personalidade e hierarquia calma.
Isso não autoriza ruído, texturas pesadas ou baixa densidade informacional.

Evitar:

- grade de cards SaaS indiferenciados;
- roxo/azul padrão de dashboard sem relação com a marca;
- sombras e gradientes usados como decoração automática;
- ícones sem rótulo em ações críticas;
- microanimações que atrasem a operação;
- “gamificação” dos estados do pedido.

Tokens de cor, tipografia, espaço, borda e movimento serão definidos e validados na
primeira fatia, preservando contraste e legibilidade.

## 12. Critério de aceite de UX

Cada tela só entra como concluída quando:

- a ação principal é identificável sem instrução externa;
- todos os estados da seção 9 estão cobertos quando aplicáveis;
- permissões correspondem ao papel atual;
- teclado, foco, toque e 200% de zoom funcionam;
- sucesso e erro são anunciados sem depender de cor;
- a unidade atual permanece inequívoca;
- não há promessa visual de capacidade futura;
- o fluxo foi verificado em celular, tablet e desktop.

## Impressão na cozinha

A fila oferece **Imprimir** por pedido em operação e a opção **Imprimir ao iniciar
preparo nesta estação**. A opção fica desligada a cada abertura do quadro e explica a
necessidade de configuração da Epson. O aceite continua independente da impressora.
Falha do navegador preserva a etapa operacional e oferece nova tentativa explícita.
Abertura/fechamento do diálogo não é apresentada como confirmação de saída do papel.
Comanda, configuração e limites: [IMPRESSAO.md](IMPRESSAO.md).
