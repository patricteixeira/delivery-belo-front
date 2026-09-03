"""Gera a face companheira de algarismos tabulares do Nohemi.

O Nohemi não traz a feature `tnum` e desenha os algarismos com largura
proporcional: o "1" ocupa 1830 unidades e o "4" ocupa 2900. Em colunas de preço,
em horários empilhados e no relógio da fila — que reescreve os segundos — isso
faz o texto tremer.

Este script deriva do mesmo arquivo variável uma face que contém apenas os dez
algarismos, todos com o mesmo avanço e com o desenho recentrado dentro dele. Como
ela é declarada antes do Nohemi na pilha de `font-family`, o navegador usa estes
glifos para os números e o Nohemi para todo o resto.

Uso:
    python scripts/gerar-fonte-tabular.py CAMINHO/Nohemi-VF.ttf
"""

import sys
from pathlib import Path

from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

ALGARISMOS = "0123456789"
DESTINO = Path(__file__).resolve().parent.parent / "src/app/fontes/Nohemi-Tabular.woff2"


def _congelar_avanco(fonte: TTFont, glifos: set[str]) -> None:
    """Impede o avanço de variar ao longo do eixo de peso.

    Equalizar o `hmtx` só acerta a instância padrão: o HVAR e os pontos fantasma do
    `gvar` voltam a alargar cada algarismo de forma própria nos demais pesos. Sem
    isto, um número em peso 100 volta a desalinhar em quase 3%.
    """
    if "HVAR" in fonte:
        del fonte["HVAR"]

    if "gvar" not in fonte:
        return

    for nome in glifos:
        for variacao in fonte["gvar"].variations.get(nome, []):
            # Os quatro últimos pontos são fantasmas; os dois primeiros deles
            # carregam origem e avanço horizontal.
            variacao.coordinates[-4] = (0, 0)
            variacao.coordinates[-3] = (0, 0)


def gerar(origem: Path, destino: Path) -> None:
    fonte = TTFont(origem)
    cmap = fonte.getBestCmap()
    glifos = fonte.getGlyphSet()
    hmtx = fonte["hmtx"]
    tabela_glyf = fonte["glyf"]

    nomes = {digito: cmap[ord(digito)] for digito in ALGARISMOS}
    largura_tabular = max(hmtx[nome][0] for nome in nomes.values())

    for nome in nomes.values():
        avanco, lsb = hmtx[nome]
        deslocamento = (largura_tabular - avanco) / 2

        # Recentra o desenho no novo avanço para o algarismo não encostar no vizinho.
        gravador = RecordingPen()
        glifos[nome].draw(gravador)
        caneta = TTGlyphPen(glifos)
        gravador.replay(TransformPen(caneta, (1, 0, 0, 1, deslocamento, 0)))

        tabela_glyf[nome] = caneta.glyph()
        hmtx[nome] = (largura_tabular, int(round(lsb + deslocamento)))

    _congelar_avanco(fonte, set(nomes.values()))

    # Sem os dez algarismos o resto do arquivo é peso morto: o Nohemi cobre tudo.
    opcoes = Options()
    # Sem nenhuma feature de layout: o kerning entre algarismos reintroduz diferença de
    # largura e desfaz o alinhamento que a face inteira existe para garantir.
    opcoes.layout_features = []
    opcoes.notdef_outline = True
    opcoes.recalc_bounds = True
    subconjunto = Subsetter(options=opcoes)
    subconjunto.populate(text=ALGARISMOS)
    subconjunto.subset(fonte)

    fonte["name"].setName("Nohemi Tabular", 1, 3, 1, 0x409)
    fonte["name"].setName("Nohemi Tabular", 4, 3, 1, 0x409)
    fonte.flavor = "woff2"
    fonte.save(destino)

    print(f"{destino.name}: avanço tabular {largura_tabular}, {destino.stat().st_size / 1024:.1f} kB")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("informe o caminho do Nohemi-VF.ttf")
    gerar(Path(sys.argv[1]), DESTINO)
