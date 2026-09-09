# Tipografia — Synapsis

O site público e o painel usam a entrega final do titular Digital Artisan Patric
Teixeira, emitida em **06/09/2026**, disponível localmente em
`C:/Users/patri/Documents/FONTES/Synapsis`. O pacote final de uso prevalece sobre
os arquivos históricos de produção.

| Estilo | Peso CSS | Versão técnica |
| --- | ---: | --- |
| Thin | 100 | 1.204 |
| Light | 300 | 1.101 |
| Regular | 400 | 1.214 |
| Medium | 500 | 1.214 |
| Semibold | 600 | 1.234 |
| Bold | 700 | 1.240 |
| Black | 900 | 1.244 |

As sete faces estáticas são registradas por `next/font/local` no layout raiz.
Os tokens editorial, operacional e tabular apontam para a mesma família. O navegador
carrega apenas as faces usadas, com `display: swap` e fallback de sistema.
`font-synthesis: none` impede pesos e itálicos artificiais; a entrega não tem itálico.

O CSS atual usa Regular, Medium, Semibold e Bold. Os valores intermediários foram
aproximados ao peso real mais próximo, com empate para o mais forte:

| Pesos anteriores encontrados | Peso atual |
| --- | ---: |
| 410, 420, 430, 440 | 400 |
| 450, 460, 480, 500, 510, 520, 530, 540 | 500 |
| 560, 580, 600, 610, 620, 640 | 600 |
| 650, 680, 700, 720, 730, 740, 750, 760, 780 | 700 |

Tamanhos, entreletras, cores e estrutura foram preservados. Horários e valores em
colunas usam `font-variant-numeric: tabular-nums`, com os glifos `tnum` originais da
Synapsis. Não é necessária uma segunda família de algarismos.

## Arquivos e reprodução

[`src/app/fontes/manifesto.json`](../src/app/fontes/manifesto.json) registra versões,
pesos e SHA-256 de cada TTF original e WOFF2 correspondente. A conversão preserva o
repertório completo, contornos, métricas, recursos OpenType e metadados autorais.
A licença do titular acompanha os arquivos em `src/app/fontes/LICENCA-PT.txt`.

Em um ambiente Python com `fonttools[woff]` instalado:

```powershell
python scripts/preparar-fontes-synapsis.py "C:\Users\patri\Documents\FONTES\Synapsis"
```

O script confere os hashes e pesos da origem antes de converter. Não modifica os
TTFs nem os masters externos. Os sete WOFF2 somam 235.508 bytes; os quatro pesos
usados atualmente somam 135.300 bytes, antes do cache do navegador.

## Verificação

`e2e/tipografia.spec.ts` verifica a família aplicada no site e na entrada do painel,
ausência de transbordamento horizontal, carregamento dos sete pesos e igualdade de
avanço dos algarismos tabulares. A regressão foi confirmada antes da implementação:
o navegador ainda renderizava a família anterior em vez de Synapsis.

Validação local de 06/09/2026: lint e build com TypeScript aprovados; 261 testes
Vitest; 12 cenários de tipografia e 12 cenários existentes de compra, acessibilidade
da entrada e operação de pedidos aprovados nos quatro projetos de navegador. As
capturas de cardápio e entrada do painel foram conferidas em desktop e celular.
Os fluxos E2E usam as APIs simuladas do projeto; não constituem aceite de produção.
