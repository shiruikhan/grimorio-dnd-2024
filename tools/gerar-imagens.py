#!/usr/bin/env python3
"""Gera as ilustrações das magias no ComfyUI (API HTTP), em ordem de círculo (truques primeiro) e nome.
Uso: python tools/gerar-imagens.py [--raw <pasta_png>] [--nomes "Bola de Fogo,Luz"] [--todos] [--seed N] [--url http://host:8188]
  sem --todos só gera as magias que ainda não têm img/magias/<slug>.webp; --seed muda a semente (refazer).
Modelo: Fantasy_Prime_XL, 1024x768, 28 passos. Descrições em tools/imagens-magias.json. Saída: WebP 512x384.
Cada descrição é um texto ou {"p": texto, "neg": negativos extras, "seed": deslocamento} — este último é usado na
curadoria para refazer uma imagem incoerente sem mexer nas outras."""
import os, json, time, uuid, io, zlib, unicodedata, re, argparse, urllib.request
from PIL import Image

raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument("--raw", default=""); ap.add_argument("--nomes", default=""); ap.add_argument("--todos", action="store_true")
ap.add_argument("--seed", type=int, default=0); ap.add_argument("--url", default="http://192.168.2.159:8188")
a = ap.parse_args()

def slug(nome):
    s = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")

magias = json.load(open(os.path.join(raiz, "data", "magias.json"), encoding="utf8"))
desc = json.load(open(os.path.join(raiz, "tools", "imagens-magias.json"), encoding="utf8")); desc.pop("_nota", None)
faltam = [m["nome"] for m in magias if m["nome"] not in desc]
if faltam: raise SystemExit("sem descrição: " + ", ".join(faltam))
magias.sort(key=lambda m: (m["nivel"], slug(m["nome"])))
dest = os.path.join(raiz, "img", "magias"); os.makedirs(dest, exist_ok=True)
if a.raw: os.makedirs(a.raw, exist_ok=True)
if a.nomes: magias = [m for m in magias if m["nome"] in a.nomes.split(",")]
elif not a.todos: magias = [m for m in magias if not os.path.exists(os.path.join(dest, slug(m["nome"]) + ".webp"))]

ESCOLA = {"Abjuração": "abjuration", "Adivinhação": "divination", "Encantamento": "enchantment", "Evocação": "evocation",
          "Ilusão": "illusion", "Invocação": "conjuration", "Necromancia": "necromancy", "Transmutação": "transmutation"}
NEG = "blurry, low quality, deformed, watermark, text, letters, words, signature, logo, frame, border, ui, card, extra fingers, bad anatomy, nsfw"

FOGO = re.compile(r"fire|flame|ember|burn|blaz|lava|inferno|hell|sun|heat|scorch|sear|meteor|ignite|smolder|cinder", re.I)
DEMONIO = re.compile(r"demon|fiend|devil|infernal|hell|horn|lich|skull|skelet|undead|zombie|ghoul|vampir|necromancer", re.I)

def wf(texto, seed, neg=NEG):
    return {"1": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": "Fantasy_Prime_XL.safetensors"}},
            "3": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["1", 1], "text": texto}},
            "4": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["1", 1], "text": neg}},
            "5": {"class_type": "EmptyLatentImage", "inputs": {"width": 1024, "height": 768, "batch_size": 1}},
            "6": {"class_type": "KSampler", "inputs": {"model": ["1", 0], "positive": ["3", 0], "negative": ["4", 0], "latent_image": ["5", 0],
                  "seed": seed, "steps": 28, "cfg": 6, "sampler_name": "dpmpp_2m", "scheduler": "karras", "denoise": 1}},
            "7": {"class_type": "VAEDecode", "inputs": {"samples": ["6", 0], "vae": ["1", 2]}},
            "8": {"class_type": "SaveImage", "inputs": {"images": ["7", 0], "filename_prefix": "grimorio"}}}

def http(path, data=None):
    req = urllib.request.Request(a.url + path, data=json.dumps(data).encode() if data is not None else None,
                                 headers={"Content-Type": "application/json"})
    return urllib.request.urlopen(req, timeout=120).read()

falhas = []
for n, m in enumerate(magias, 1):
    s = slug(m["nome"])
    d = desc[m["nome"]]
    if isinstance(d, str): d = {"p": d}
    cena = d["p"]
    texto = (f"{cena}, fantasy RPG spell illustration of {ESCOLA.get(m['escola'], 'arcane')} magic, the spell effect clearly visible, "
             "painterly digital art, cinematic lighting, rich colors, highly detailed")
    # o modelo puxa fogo e figuras com chifres para quase tudo: bloqueia quando a cena não pede isso
    neg = NEG
    if not FOGO.search(cena): neg += ", fire, flames, burning, embers, lava"
    if not DEMONIO.search(cena): neg += ", horns, demon, devil, skull face, evil face"
    if d.get("neg"): neg += ", " + d["neg"]
    seed = zlib.crc32(s.encode()) % 10**9 + a.seed + d.get("seed", 0)
    try:
        pid = json.loads(http("/prompt", {"prompt": wf(texto, seed, neg), "client_id": str(uuid.uuid4())}))["prompt_id"]
        for _ in range(600):
            h = json.loads(http("/history/" + pid))
            if pid in h and h[pid].get("outputs"): break
            time.sleep(1)
        else:
            raise TimeoutError("timeout")
        im = h[pid]["outputs"]["8"]["images"][0]
        raw = http(f"/view?filename={im['filename']}&subfolder={im['subfolder']}&type={im['type']}")
        if a.raw: open(os.path.join(a.raw, s + ".png"), "wb").write(raw)
        Image.open(io.BytesIO(raw)).convert("RGB").resize((512, 384), Image.LANCZOS).save(os.path.join(dest, s + ".webp"), "WEBP", quality=78, method=6)
        print(f"[{n}/{len(magias)}] {m['nivel']} {m['nome']} -> {s}.webp", flush=True)
    except Exception as e:
        print(f"[{n}/{len(magias)}] FALHA {m['nome']}: {e}", flush=True); falhas.append(m["nome"])
print("falhas:", falhas, flush=True)
# miniaturas da lista + data/imagens.js (o site só mostra arte das magias listadas lá)
import subprocess, sys
subprocess.run([sys.executable, os.path.join(raiz, "tools", "indexar-imagens.py")])
