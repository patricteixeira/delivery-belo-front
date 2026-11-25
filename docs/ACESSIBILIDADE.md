# Acessibilidade

O alvo do painel é conformidade **WCAG 2.2 nível AA**. A referência normativa é a
[recomendação WCAG 2.2 do W3C](https://www.w3.org/TR/WCAG22/). Conformidade não se resume
a uma varredura automática: comportamento por teclado, foco, zoom, contraste e
tecnologia assistiva entram no aceite de cada fatia.

## 1. Semântica

- Uma região principal e um `h1` identificam cada página.
- Cabeçalhos seguem hierarquia sem saltos usados apenas por estilo.
- Navegação, formulário, lista, tabela e diálogo usam elementos nativos adequados.
- Botões executam ações; links navegam. Elementos genéricos com clique não substituem
  controles.
- O número do pedido e a unidade fazem parte do nome ou contexto acessível.
- Estado do pedido é texto legível, não apenas cor, posição ou ícone.

## 2. Teclado e foco

- Toda ação funciona sem mouse e sem gesto de precisão.
- Ordem de foco acompanha leitura e nunca depende de `tabindex` positivo.
- Foco visível possui contraste suficiente e não é removido por estilo.
- Ao navegar, o foco chega ao título ou conteúdo principal de forma previsível.
- Ao abrir um diálogo, o foco entra nele; ao fechar, retorna ao acionador.
- Diálogos confinam foco sem impedir `Escape`, exceto quando o fechamento causaria perda
  que precisa de confirmação.
- Depois de excluir ou concluir um item, o foco vai para um ponto lógico próximo e não
  retorna ao topo sem explicação.

## 3. Formulários

- Todo campo tem rótulo persistente e associação programática.
- Placeholder é exemplo, nunca substituto de rótulo.
- Obrigatoriedade e formato são comunicados antes do erro quando possível.
- Erro aparece junto ao campo e num resumo navegável quando houver vários.
- `aria-describedby` liga instrução e erro ao controle.
- Mensagem não depende apenas de borda vermelha.
- Valores monetários aceitam entrada previsível em português sem perder a string decimal
  exigida pela API.
- Alternâncias expressam estado e consequência em texto.

## 4. Conteúdo dinâmico

- Carregamento recebe texto acessível sem anunciar a cada repaint.
- Resultado de uma ação iniciada pela pessoa usa região de status adequada.
- Polling silencioso não dispara anúncio completo a cada 10 segundos.
- O novo pedido aparece na lista com estado textual. Na estação da cozinha, o
  aviso sonoro complementa a fila e pode ser silenciado. Quando a reprodução
  está bloqueada, a interface anuncia a falha e oferece um botão para liberar o som.
- Offline, reconexão, sessão expirada e sucesso de salvamento são anunciados de forma
  concisa.

## 5. Quadro de pedidos

- Raias têm títulos e contagem textual.
- A ordem visual coincide com a ordem do DOM.
- Cartões podem ser percorridos por conteúdo sem transformar cada bloco em um único
  controle gigante.
- A ação principal tem nome específico, como “Iniciar preparo do pedido BH-042”.
- Alteração de coluna não depende de arrastar; botões são o mecanismo principal.
- Em celular e zoom, nenhuma ação exige rolagem horizontal bidimensional.

## 6. Cor, contraste e tipografia

- Texto e controles atendem aos contrastes do nível AA.
- Estado combina texto, forma e cor.
- Texto pode aumentar a 200% sem corte, sobreposição ou perda de função.
- Espaçamento de texto ajustado pelo usuário não quebra controles.
- Não usar corpo de texto pequeno para aumentar densidade operacional.
- Informações essenciais não ficam embutidas em imagens.

## 7. Alvos, gesto e movimento

- O mínimo normativo de alvo da WCAG 2.2 é respeitado; para ações operacionais, o alvo
  de projeto é 44 × 44 CSS pixels sempre que possível.
- Nenhuma ação depende apenas de hover, swipe, drag ou pressionamento prolongado.
- Movimento respeita `prefers-reduced-motion`.
- Animações são curtas, funcionais e interrompíveis; não há piscadas ou paralaxe.

## 8. Tabelas, listas e dados

- Tabela é usada apenas para relação tabular real e possui cabeçalhos associados.
- Listas de cardápio preservam a hierarquia categoria → produto → grupo → adicional.
- Valores, tempos e estados têm rótulos claros; abreviações não ficam sem expansão.
- Telefone e endereço são lidos em ordem compreensível.

## 9. Autenticação acessível

- Campos de entrada possuem `autocomplete` apropriado.
- Colar senha continua permitido.
- Erros de credencial não apagam silenciosamente todo o formulário.
- Não há desafio cognitivo, limite de tempo artificial ou bloqueio de gerenciador de
  senhas no frontend.

## 10. Verificação por fatia

Automática:

- lint semântico quando aplicável;
- Testing Library consultando por papel e nome;
- `axe` nos fluxos principais;
- Playwright para foco, teclado e estados dinâmicos.

No aceite automatizado do M6, os fluxos do cardápio passaram no Chromium em 1440×900 e
390×844 sem violações do axe e sem rolagem horizontal. Isso não substitui a rodada
manual do M7 descrita abaixo.

No endurecimento automatizado do M7, a matriz foi ampliada para 768×1024 e 1024×768,
o atalho “Pular para o conteúdo” foi exercitado por teclado e os diálogos passaram a
conter a rolagem interna. As `32` execuções continuaram sem violações do axe ou rolagem
horizontal; leitor de tela, alto contraste e zoom permanecem aceites humanos.

Manual:

- somente teclado;
- 200% e 400% de zoom conforme o cenário;
- modo de alto contraste quando disponível;
- leitor de tela em entrada, navegação, quadro e formulários;
- celular, tablet e desktop;
- contraste dos tokens reais;
- redução de movimento.

Uma ausência de erro automatizado não autoriza marcar acessibilidade como concluída.

## 11. Critério de bloqueio

Bloqueiam integração:

- ação essencial inacessível por teclado;
- foco perdido, invisível ou preso;
- campo sem rótulo;
- estado comunicado apenas por cor;
- diálogo sem nome ou sem retorno de foco;
- conteúdo cortado em 200% de zoom;
- contraste insuficiente em texto ou controle essencial;
- atualização que interrompe repetidamente tecnologia assistiva;
- teste E2E crítico sem alternativa acessível ao gesto visual.
