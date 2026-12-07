#!/usr/bin/env python3
"""Indexa as ilustrações já geradas: cria as miniaturas da lista (img/magias/mini/<slug>.webp, 96x96)
e regrava data/imagens.js com os slugs que têm arte — o site só pede imagens que existem.
Uso: python tools/indexar-imagens.py   (gerar-imagens.py chama no fim de cada lote)"""
import os, glob, json
from PIL import Image

raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pasta = os.path.join(raiz, "img", "magias"); mini = os.path.join(pasta, "mini")
os.makedirs(mini, exist_ok=True)

slugs = []
for f in sorted(glob.glob(os.path.join(pasta, "*.webp"))):
    s = os.path.splitext(os.path.basename(f))[0]; slugs.append(s)
    alvo = os.path.join(mini, s + ".webp")
    if os.path.exists(alvo) and os.path.getmtime(alvo) >= os.path.getmtime(f): continue
    im = Image.open(f).convert("RGB"); w, h = im.size; lado = min(w, h)
    # recorte quadrado central, um pouco acima do meio (o assunto costuma estar no terço superior)
    x = (w - lado) // 2; y = max(0, min(h - lado, int((h - lado) * 0.4)))
    im.crop((x, y, x + lado, y + lado)).resize((96, 96), Image.LANCZOS).save(alvo, "WEBP", quality=72, method=6)

for f in glob.glob(os.path.join(mini, "*.webp")):  # miniatura órfã (ilustração apagada/rejeitada)
    if os.path.splitext(os.path.basename(f))[0] not in slugs: os.remove(f)

with open(os.path.join(raiz, "data", "imagens.js"), "w", encoding="utf8", newline="\n") as o:
    o.write("// gerado por tools/indexar-imagens.py — magias com ilustração em img/magias/<slug>.webp\n")
    o.write("window.MAGIAS_ARTE=" + json.dumps(slugs, separators=(",", ":")) + ";\n")
print(f"{len(slugs)} ilustrações indexadas")
