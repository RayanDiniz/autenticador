"""Gera todos os ícones do Autenticador a partir de um só desenho.

Uso (na raiz do repositório):  npm run icones   (ou python3 design/icones/gerar-icones.py)
Precisa do Pillow e da fonte Inter.

O glifo é uma lista de formas num quadro de 100 x 100. O mesmo desenho vira:
  - design/icones/autenticador.svg e autenticador-1024.png (ícone mestre)
  - web/icone.svg (ícone da aba do navegador)
  - ícones do Android (adaptativo, redondo, legado e monocromático) e telas de abertura
  - desktop/linux/icon.png e desktop/windows/icon.ico (apps de desktop)
  - design/icones/estilo-icones.png (folha de referência)
O estilo segue o padrão visual dos apps simples da ZinidTech (veja ESTILO.md).
"""
import math
import os
from PIL import Image, ImageDraw, ImageFont

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
FONTES = "/usr/share/fonts/opentype/inter"

# ---------- Paleta (mesma da marca ZinidTech) ----------
FUNDO = "#101114"        # fundo principal
FUNDO_ALTO = "#1c1d23"   # topo do degradê do fundo
PAINEL = "#17181d"
BRANCO = "#ffffff"
VERMELHO = "#e32636"     # o único destaque de cada ícone
CINZA = "#a1a1aa"

TRACO = 11               # espessura do traço no quadro de 100
RAIO_CANTO = 0.225       # canto do quadrado arredondado, em fração do lado
GLIFO_NO_ICONE = 0.52    # o glifo ocupa 52% do lado do ícone

B, V = "branco", "vermelho"
COR = {B: BRANCO, V: VERMELHO}

# ---------- Glifos ----------
# ("linha", x1, y1, x2, y2, cor) | ("circulo", cx, cy, r, cor) | ("retangulo", x1, y1, x2, y2, raio, cor)
GLIFOS = {
    "autenticador": [
        ("retangulo", 14, 46, 86, 94, 14, B),                                  # corpo do cadeado
        ("linha", 30, 46, 30, 30, B), ("linha", 70, 46, 70, 30, B),            # alça
    ] + [  # arco da alça, em 12 trechos (centro 50,30, raio 20)
        ("linha", round(50 - 20 * math.cos(math.pi * i / 12), 2), round(30 - 20 * math.sin(math.pi * i / 12), 2),
         round(50 - 20 * math.cos(math.pi * (i + 1) / 12), 2), round(30 - 20 * math.sin(math.pi * (i + 1) / 12), 2), B)
        for i in range(12)
    ] + [
        ("circulo", 50, 70, 6, V),                                            # fechadura (destaque)
    ],
}


# ---------- Desenho em PNG ----------
def desenhar_glifo(img, glifo, x0, y0, lado, cor_unica=None):
    d = ImageDraw.Draw(img)
    k = lado / 100
    w = TRACO * k
    for forma in glifo:
        cor = cor_unica or COR[forma[-1]]
        if forma[0] == "linha":
            _, x1, y1, x2, y2, _c = forma
            p1, p2 = (x0 + x1 * k, y0 + y1 * k), (x0 + x2 * k, y0 + y2 * k)
            d.line([p1, p2], fill=cor, width=round(w))
            for px, py in (p1, p2):
                d.ellipse([px - w / 2, py - w / 2, px + w / 2, py + w / 2], fill=cor)
        elif forma[0] == "circulo":
            _, cx, cy, r, _c = forma
            d.ellipse([x0 + (cx - r) * k, y0 + (cy - r) * k, x0 + (cx + r) * k, y0 + (cy + r) * k], outline=cor, width=round(w))
        elif forma[0] == "retangulo":
            _, x1, y1, x2, y2, r, _c = forma
            d.rounded_rectangle([x0 + x1 * k, y0 + y1 * k, x0 + x2 * k, y0 + y2 * k], radius=r * k, outline=cor, width=round(w))


def degrade(lado_x, lado_y):
    a, b = Image.new("RGB", (1, 2)), None
    topo, base = Image.new("RGB", (1, 1), FUNDO_ALTO), Image.new("RGB", (1, 1), FUNDO)
    col = Image.new("RGB", (1, lado_y))
    for y in range(lado_y):
        t = y / max(1, lado_y - 1)
        c1, c2 = topo.getpixel((0, 0)), base.getpixel((0, 0))
        col.putpixel((0, y), tuple(round(c1[i] + (c2[i] - c1[i]) * t) for i in range(3)))
    return col.resize((lado_x, lado_y))


def icone(glifo, lado, forma="quadrado", fundo=True, escala_glifo=GLIFO_NO_ICONE, cor_unica=None):
    """forma: quadrado (cantos arredondados), circulo ou cheio (sem máscara)."""
    s = 4  # desenha em 4x e reduz, para bordas lisas
    L = lado * s
    img = Image.new("RGBA", (L, L), (0, 0, 0, 0))
    if fundo:
        base = degrade(L, L).convert("RGBA")
        mascara = Image.new("L", (L, L), 0)
        md = ImageDraw.Draw(mascara)
        if forma == "quadrado":
            md.rounded_rectangle([0, 0, L - 1, L - 1], radius=RAIO_CANTO * L, fill=255)
        elif forma == "circulo":
            md.ellipse([0, 0, L - 1, L - 1], fill=255)
        else:
            md.rectangle([0, 0, L, L], fill=255)
        img.paste(base, (0, 0), mascara)
    g = L * escala_glifo
    desenhar_glifo(img, glifo, (L - g) / 2, (L - g) / 2, g, cor_unica)
    return img.resize((lado, lado), Image.LANCZOS)


# ---------- SVG ----------
def svg(glifo, lado=512):
    g = lado * GLIFO_NO_ICONE
    o = (lado - g) / 2
    k = g / 100
    partes = []
    for forma in glifo:
        cor = COR[forma[-1]]
        if forma[0] == "linha":
            _, x1, y1, x2, y2, _c = forma
            partes.append(f'<line x1="{o+x1*k:.1f}" y1="{o+y1*k:.1f}" x2="{o+x2*k:.1f}" y2="{o+y2*k:.1f}" stroke="{cor}"/>')
        elif forma[0] == "circulo":
            _, cx, cy, r, _c = forma
            partes.append(f'<circle cx="{o+cx*k:.1f}" cy="{o+cy*k:.1f}" r="{r*k:.1f}" fill="none" stroke="{cor}"/>')
        else:
            _, x1, y1, x2, y2, r, _c = forma
            partes.append(f'<rect x="{o+x1*k:.1f}" y="{o+y1*k:.1f}" width="{(x2-x1)*k:.1f}" height="{(y2-y1)*k:.1f}" rx="{r*k:.1f}" fill="none" stroke="{cor}"/>')
    corpo = "\n    ".join(partes)
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{lado}" height="{lado}" viewBox="0 0 {lado} {lado}">
  <defs>
    <linearGradient id="fundo" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="{FUNDO_ALTO}"/>
      <stop offset="1" stop-color="{FUNDO}"/>
    </linearGradient>
  </defs>
  <rect width="{lado}" height="{lado}" rx="{lado*RAIO_CANTO:.1f}" fill="url(#fundo)"/>
  <g stroke-width="{TRACO*k:.1f}" stroke-linecap="round" stroke-linejoin="round">
    {corpo}
  </g>
</svg>
'''


# ---------- Android ----------
DENSIDADES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}


def android(glifo):
    res = os.path.join(RAIZ, "android", "app", "src", "main", "res")
    # No adaptativo o quadro tem 108 dp e só os 72 do meio aparecem: o glifo fica do mesmo tamanho visível.
    escala_adapt = GLIFO_NO_ICONE * 72 / 108
    for nome, f in DENSIDADES.items():
        pasta = os.path.join(res, f"mipmap-{nome}")
        icone(glifo, round(48 * f), "quadrado").save(os.path.join(pasta, "ic_launcher.png"))
        icone(glifo, round(48 * f), "circulo").save(os.path.join(pasta, "ic_launcher_round.png"))
        icone(glifo, round(108 * f), fundo=False, escala_glifo=escala_adapt).save(os.path.join(pasta, "ic_launcher_foreground.png"))
        icone(glifo, round(108 * f), fundo=False, escala_glifo=escala_adapt, cor_unica=BRANCO).save(os.path.join(pasta, "ic_launcher_monochrome.png"))
    # Telas de abertura (Android 11 ou mais antigo). Do 12 em diante o sistema usa o ícone.
    for raiz, _dirs, arquivos in os.walk(res):
        if "splash.png" in arquivos:
            caminho = os.path.join(raiz, "splash.png")
            w, h = Image.open(caminho).size
            abertura(glifo, w, h).save(caminho)


def abertura(glifo, w, h):
    img = Image.new("RGB", (w, h), FUNDO)
    lado = round(min(w, h) * 0.30)
    ic = icone(glifo, lado, "quadrado")
    img.paste(ic, ((w - lado) // 2, (h - lado) // 2 - lado // 6), ic)
    marca(img, w // 2, (h + lado) // 2 + lado // 5, round(lado * 0.16))
    return img


def marca(img, cx, cy, tamanho):
    d = ImageDraw.Draw(img)
    fb = ImageFont.truetype(f"{FONTES}/Inter-Bold.otf", tamanho)
    fr = ImageFont.truetype(f"{FONTES}/Inter-Regular.otf", tamanho)
    w1, w2 = d.textlength("Zinid", font=fb), d.textlength("Tech", font=fr)
    x = cx - (w1 + w2) / 2
    d.text((x, cy), "Zinid", font=fb, fill=BRANCO, anchor="lm")
    d.text((x + w1, cy), "Tech", font=fr, fill=CINZA, anchor="lm")


# ---------- Desktop (Electron) ----------
def desktop(glifo):
    # Linux usa PNG grande; Windows usa ICO com vários tamanhos.
    icone(glifo, 1024, "quadrado").save(os.path.join(RAIZ, "desktop", "linux", "icon.png"))
    tamanhos = [16, 24, 32, 48, 64, 128, 256]
    imagens = [icone(glifo, t, "quadrado") for t in tamanhos]
    imagens[-1].save(os.path.join(RAIZ, "desktop", "windows", "icon.ico"), sizes=[(t, t) for t in tamanhos], append_images=imagens[:-1])


# ---------- Folha de referência ----------
def folha():
    W, H = 2400, 1700
    img = Image.new("RGB", (W, H), "#0b0c0e")
    d = ImageDraw.Draw(img)
    f = lambda peso, t: ImageFont.truetype(f"{FONTES}/Inter-{peso}.otf", t)
    d.text((120, 110), "Ícone do app Autenticador", font=f("ExtraBold", 84), fill=BRANCO)
    marca(img, 0, 0, 1)  # carrega a fonte
    d.text((120, 215), "No padrão visual dos apps simples da ZinidTech", font=f("Medium", 40), fill=CINZA)
    marca_img = Image.new("RGB", (600, 120), "#0b0c0e")
    marca(marca_img, 300, 60, 64)
    img.paste(marca_img, (W - 720, 110))

    # Ícone principal e tamanhos
    grande = icone(GLIFOS["autenticador"], 520)
    img.paste(grande, (120, 340), grande)
    x = 700
    for t in (192, 96, 48, 32):
        ic = icone(GLIFOS["autenticador"], t)
        img.paste(ic, (x, 340 + 520 - t), ic)
        d.text((x + t / 2, 340 + 520 + 40), f"{t}px", font=f("Medium", 28), fill=CINZA, anchor="mm")
        x += t + 60
    # Máscaras do Android
    x = 1450
    d.text((x, 340), "Formas no Android", font=f("SemiBold", 34), fill=BRANCO)
    for forma, rot in (("quadrado", "Quadrado"), ("circulo", "Círculo")):
        ic = icone(GLIFOS["autenticador"], 220, forma)
        img.paste(ic, (x, 410), ic)
        d.text((x + 110, 670), rot, font=f("Medium", 28), fill=CINZA, anchor="mm")
        x += 280
    mono = Image.new("RGBA", (220, 220), (0, 0, 0, 0))
    ImageDraw.Draw(mono).ellipse([0, 0, 219, 219], fill="#3a4a5c")
    g = icone(GLIFOS["autenticador"], 220, fundo=False, cor_unica="#dfe9f5")
    mono.alpha_composite(g)
    img.paste(mono, (x, 410), mono)
    d.text((x + 110, 670), "Tema do sistema", font=f("Medium", 28), fill=CINZA, anchor="mm")

    # Paleta
    y = 960
    d.text((120, y), "Paleta", font=f("SemiBold", 34), fill=BRANCO)
    for i, (cor, nome, uso) in enumerate([(FUNDO, "Fundo", "base do ícone"), (FUNDO_ALTO, "Fundo alto", "topo do degradê"),
                                          (BRANCO, "Branco", "traço principal"), (VERMELHO, "Vermelho", "1 destaque só"), (CINZA, "Cinza", "textos de apoio")]):
        cx = 120 + i * 230
        d.rounded_rectangle([cx, y + 60, cx + 190, y + 190], radius=24, fill=cor, outline="#2a2b31", width=2)
        d.text((cx, y + 215), nome, font=f("SemiBold", 28), fill=BRANCO)
        d.text((cx, y + 252), cor.upper(), font=f("Medium", 26), fill=CINZA)
        d.text((cx, y + 286), uso, font=f("Regular", 24), fill=CINZA)

    # Regras
    rx = 1350
    d.text((rx, y), "Regras", font=f("SemiBold", 34), fill=BRANCO)
    regras = ["Fundo escuro em degradê, cantos de 22,5% do lado.",
              "Um glifo simples, centralizado, em 52% do lado.",
              "Traço de 11% do glifo, pontas e cantos redondos.",
              "Tudo branco, com um único detalhe vermelho.",
              "Sem texto, sombra ou contorno dentro do ícone.",
              "Glifo no quadro de 100, em gerar-icones.py."]
    for i, r in enumerate(regras):
        d.ellipse([rx, y + 82 + i * 52, rx + 12, y + 94 + i * 52], fill=VERMELHO)
        d.text((rx + 30, y + 88 + i * 52), r, font=f("Regular", 30), fill="#e4e4e7", anchor="lm")

    # Onde o ícone é usado
    y = 1380
    d.text((120, y), "Onde ele aparece", font=f("SemiBold", 34), fill=BRANCO)
    usos = ["Android: ícone adaptativo, redondo, monocromático e tela de abertura",
            "Linux e Windows: desktop/linux/icon.png e desktop/windows/icon.ico",
            "Site: web/icone.svg, na aba do navegador",
            "Play Store: play-store/icone-512.png e a imagem de destaque"]
    for i, u in enumerate(usos):
        d.ellipse([120, y + 82 + i * 52, 132, y + 94 + i * 52], fill=VERMELHO)
        d.text((150, y + 88 + i * 52), u, font=f("Regular", 30), fill="#e4e4e7", anchor="lm")
    img.save(os.path.join(RAIZ, "design", "icones", "estilo-icones.png"))


if __name__ == "__main__":
    pasta = os.path.join(RAIZ, "design", "icones")
    mestre = svg(GLIFOS["autenticador"])
    for destino in (os.path.join(pasta, "autenticador.svg"), os.path.join(RAIZ, "web", "icone.svg")):
        with open(destino, "w") as arq:
            arq.write(mestre)
    icone(GLIFOS["autenticador"], 1024).save(os.path.join(pasta, "autenticador-1024.png"))
    if os.path.isdir(os.path.join(RAIZ, "android")):
        android(GLIFOS["autenticador"])
    desktop(GLIFOS["autenticador"])
    folha()
    print("Ícones gerados.")
