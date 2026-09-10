# Validação sem bloquear a estação de trabalho

O responsável usa a máquina durante o desenvolvimento. A validação não pode
consumir recursos a ponto de impedir seu trabalho. Em 09/09/2026, uma rodada local
com Next em desenvolvimento, Chromium/E2E e Docker provocou travamentos e foi
interrompida. O pico não foi medido; não é evidência de consumo em produção.

- Vitest local usa um único worker, sem paralelismo entre arquivos; o CI usa dois.
- Playwright mantém um worker. A gravação de vídeo fica restrita ao CI.
- Executar localmente apenas testes relacionados à alteração, quando necessários.
- A bateria completa (`npm run verify`) fica no GitHub Actions. Não a iniciar
  automaticamente na estação compartilhada.
- Não executar build, Vitest, Playwright e inicialização de Docker em paralelo.
- Não subir serviços extras quando o contrato pode ser verificado no CI ou com
  um serviço existente. Encerrar os processos e serviços iniciados para o teste.

Exemplo de verificação local delimitada, sem iniciar navegador ou backend:

```bash
npm test -- src/dominios/cardapio-publico/apresentacao-produto.test.tsx
```

Se a aplicação em execução normal consumir recursos excessivos, medir CPU/RAM,
requisições e renderizações nesse cenário antes de atribuir o problema ao hardware.
Limitar testes não substitui corrigir eventual problema de desempenho do produto.
