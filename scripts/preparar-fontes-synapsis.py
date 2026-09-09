"""Converte a entrega final Synapsis em WOFF2, sem alterar glifos ou metadados.

Requer fonttools[woff]. Uso:
    python scripts/preparar-fontes-synapsis.py CAMINHO/DA/ENTREGA/Synapsis
"""

import hashlib
import json
import shutil
import sys
from pathlib import Path

from fontTools.ttLib import TTFont

DESTINO = Path(__file__).resolve().parent.parent / "src/app/fontes"


def preparar(origem: Path) -> None:
    identificacao = json.loads(
        (origem / "Documentacao/IDENTIFICACAO-E-INTEGRIDADE.json").read_text(encoding="utf-8")
    )
    fontes = identificacao["fonts"]
    if sorted(item["weight"] for item in fontes) != [100, 300, 400, 500, 600, 700, 900]:
        raise SystemExit("A entrega deve conter os sete pesos reais da Synapsis.")

    # Confere toda a origem antes de escrever qualquer arquivo da aplicação.
    for item in fontes:
        arquivo = origem / item["file"]
        if hashlib.sha256(arquivo.read_bytes()).hexdigest() != item["sha256"]:
            raise SystemExit(f"Integridade divergente: {arquivo.name}")
        with TTFont(arquivo) as fonte:
            if fonte["OS/2"].usWeightClass != item["weight"] or "fvar" in fonte:
                raise SystemExit(f"Peso estático divergente: {arquivo.name}")

    DESTINO.mkdir(parents=True, exist_ok=True)
    manifesto = {"familia": "Synapsis", "titular": identificacao["owner"], "fontes": []}
    for item in fontes:
        arquivo = origem / item["file"]
        destino = DESTINO / arquivo.with_suffix(".woff2").name
        with TTFont(arquivo, recalcTimestamp=False) as fonte:
            fonte.flavor = "woff2"
            fonte.save(destino)
        manifesto["fontes"].append({
            "arquivo": destino.name,
            "estilo": item["style"],
            "peso": item["weight"],
            "versao": item["version"],
            "sha256_ttf_origem": item["sha256"],
            "sha256_woff2": hashlib.sha256(destino.read_bytes()).hexdigest(),
        })
        print(f"{destino.name}: peso {item['weight']}, {destino.stat().st_size} bytes")

    (DESTINO / "manifesto.json").write_text(
        json.dumps(manifesto, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    shutil.copyfile(origem / "Licenca/LICENCA-PT.txt", DESTINO / "LICENCA-PT.txt")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Informe a pasta da entrega final Synapsis.")
    preparar(Path(sys.argv[1]))
