"""Gera a imagem de destaque (1024 x 500) e o ícone de 512 x 512 da página da Play Store.

Uso (na raiz do repositório):  npm run loja:imagens
"""
import importlib.util
import os
from PIL import Image, ImageDraw, ImageFont

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
spec = importlib.util.spec_from_file_location("icones", os.path.join(RAIZ, "design", "icones", "gerar-icones.py"))
icones = importlib.util.module_from_spec(spec)
spec.loader.exec_module(icones)

W, H = 1024, 500
img = icones.degrade(W, H).convert("RGB")
ic = icones.icone(icones.GLIFOS["autenticador"], 260)
img.paste(ic, (110, (H - 260) // 2), ic)

d = ImageDraw.Draw(img)
fonte = lambda peso, t: ImageFont.truetype(f"{icones.FONTES}/Inter-{peso}.otf", t)
x = 430
d.text((x, 150), "Autenticador", font=fonte("ExtraBold", 68), fill=icones.BRANCO)
d.text((x, 248), "Códigos de verificação offline", font=fonte("Medium", 32), fill=icones.CINZA)
d.rounded_rectangle([x, 312, x + 64, 320], radius=4, fill=icones.VERMELHO)
largura = d.textlength("Zinid", font=fonte("Bold", 30)) + d.textlength("Tech", font=fonte("Regular", 30))
icones.marca(img, x + largura / 2, 378, 30)  # marca() centraliza no ponto dado
img.save(os.path.join(RAIZ, "play-store", "destaque-1024x500.png"))

icones.icone(icones.GLIFOS["autenticador"], 512, "cheio").save(os.path.join(RAIZ, "play-store", "icone-512.png"))
print("ok")
