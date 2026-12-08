#!/usr/bin/env python3
"""Gera as ilustrações das magias no ComfyUI (API HTTP), em ordem de círculo (truques primeiro) e nome.
Uso: python tools/gerar-imagens.py [--dest <pasta>] [--raw <pasta_png>] [--nomes "Bola de Fogo,Luz"] [--todos] [--seed N] [--url http://host:8188]
  sem --todos só gera as magias que ainda não têm img/magias/<slug>.webp; --seed muda a semente (refazer).
Modelo: Z-Image Turbo (segue o prompt; o Fantasy_Prime_XL anterior desenhava retratos posados em vez da magia),
1024x768, 9 passos. Descrições em tools/imagens-magias.json: {"p": cena, "seed": deslocamento, "curadoria": motivo}.
"seed" refaz uma imagem incoerente sem mexer nas outras. --dest grava numa pasta de teste, sem reindexar. Saída: WebP 512x384."""
import os, json, time, uuid, io, zlib, unicodedata, re, argparse, urllib.request
from PIL import Image

raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument("--raw", default=""); ap.add_argument("--nomes", default=""); ap.add_argument("--todos", action="store_true")
ap.add_argument("--seed", type=int, default=0); ap.add_argument("--dest", default=""); ap.add_argument("--url", default="http://192.168.2.159:8188")
a = ap.parse_args()

def slug(nome):
    s = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")

magias = json.load(open(os.path.join(raiz, "data", "magias.json"), encoding="utf8"))
desc = json.load(open(os.path.join(raiz, "tools", "imagens-magias.json"), encoding="utf8")); desc.pop("_nota", None)
faltam = [m["nome"] for m in magias if m["nome"] not in desc]
if faltam: raise SystemExit("sem descrição: " + ", ".join(faltam))
magias.sort(key=lambda m: (m["nivel"], slug(m["nome"])))
dest = a.dest or os.path.join(raiz, "img", "magias"); os.makedirs(dest, exist_ok=True)
if a.raw: os.makedirs(a.raw, exist_ok=True)
if a.nomes: magias = [m for m in magias if m["nome"] in a.nomes.split(",")]
elif not a.todos: magias = [m for m in magias if not os.path.exists(os.path.join(dest, slug(m["nome"]) + ".webp"))]

# estilo comum a todas: escuro e pictórico, para combinar com o nanquim do site
ESTILO = ("fantasy RPG spell illustration, painterly digital art, dramatic cinematic lighting, dark atmospheric background, "
          "rich colors, highly detailed, no text")

def wf(texto, seed):
    return {"1": {"class_type": "UNETLoader", "inputs": {"unet_name": "z_image_turbo_bf16.safetensors", "weight_dtype": "default"}},
            "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_3_4b.safetensors", "type": "lumina2"}},
            "3": {"class_type": "VAELoader", "inputs": {"vae_name": "ae.safetensors"}},
            "4": {"class_type": "ModelSamplingAuraFlow", "inputs": {"model": ["1", 0], "shift": 3}},
            "5": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 0], "text": texto}},
            "6": {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": ["5", 0]}},
            "7": {"class_type": "EmptySD3LatentImage", "inputs": {"width": 1024, "height": 768, "batch_size": 1}},
            "8": {"class_type": "KSampler", "inputs": {"model": ["4", 0], "positive": ["5", 0], "negative": ["6", 0], "latent_image": ["7", 0],
                  "seed": seed, "steps": 9, "cfg": 1, "sampler_name": "res_multistep", "scheduler": "simple", "denoise": 1}},
            "9": {"class_type": "VAEDecode", "inputs": {"samples": ["8", 0], "vae": ["3", 0]}},
            "10": {"class_type": "SaveImage", "inputs": {"images": ["9", 0], "filename_prefix": "grimorio"}}}

def http(path, data=None):
    req = urllib.request.Request(a.url + path, data=json.dumps(data).encode() if data is not None else None,
                                 headers={"Content-Type": "application/json"})
    return urllib.request.urlopen(req, timeout=120).read()

falhas = []
for n, m in enumerate(magias, 1):
    s = slug(m["nome"])
    d = desc[m["nome"]]
    if isinstance(d, str): d = {"p": d}
    texto = f"{d['p']}, {ESTILO}"
    seed = zlib.crc32(s.encode()) % 10**9 + a.seed + d.get("seed", 0)
    try:
        pid = json.loads(http("/prompt", {"prompt": wf(texto, seed), "client_id": str(uuid.uuid4())}))["prompt_id"]
        for _ in range(600):
            h = json.loads(http("/history/" + pid))
            if pid in h and h[pid].get("outputs"): break
            time.sleep(1)
        else:
            raise TimeoutError("timeout")
        im = h[pid]["outputs"]["10"]["images"][0]
        raw = http(f"/view?filename={im['filename']}&subfolder={im['subfolder']}&type={im['type']}")
        if a.raw: open(os.path.join(a.raw, s + ".png"), "wb").write(raw)
        Image.open(io.BytesIO(raw)).convert("RGB").resize((512, 384), Image.LANCZOS).save(os.path.join(dest, s + ".webp"), "WEBP", quality=78, method=6)
        print(f"[{n}/{len(magias)}] {m['nivel']} {m['nome']} -> {s}.webp", flush=True)
    except Exception as e:
        print(f"[{n}/{len(magias)}] FALHA {m['nome']}: {e}", flush=True); falhas.append(m["nome"])
print("falhas:", falhas, flush=True)
# miniaturas da lista + data/imagens.js (o site só mostra arte das magias listadas lá)
import subprocess, sys
if not a.dest: subprocess.run([sys.executable, os.path.join(raiz, "tools", "indexar-imagens.py")])
