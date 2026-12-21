# Ícone do app Autenticador

O ícone segue o **padrão visual dos apps simples da ZinidTech** (fundo escuro, desenho branco e um único detalhe vermelho).
O padrão completo, que vale para todos os apps do pacote, fica guardado fora deste repositório; aqui ficam só os arquivos do app Autenticador.
A folha de referência está em `estilo-icones.png`.

## Paleta usada

| Cor | Hex | Uso |
|---|---|---|
| Fundo | `#101114` | base do ícone e fundo do app |
| Fundo alto | `#1C1D23` | topo do degradê do fundo |
| Branco | `#FFFFFF` | traço principal do desenho |
| Vermelho ZinidTech | `#E32636` | o único destaque (a fechadura do cadeado) |
| Cinza | `#A1A1AA` | textos de apoio, fora do ícone |

## Regras

1. Fundo escuro em degradê vertical, cantos com raio de 22,5% do lado.
2. Desenho centralizado, ocupando 52% do lado do ícone.
3. Traço de 11% do desenho, com pontas e cantos redondos.
4. Tudo em branco, com um único detalhe em vermelho.
5. Sem texto, sombra ou contorno dentro do ícone.
6. No Android, o desenho fica na área segura do ícone adaptativo e tem versão monocromática para o tema do sistema.

## Arquivos

| Arquivo | O que é |
|---|---|
| `gerar-icones.py` | gera todos os ícones a partir do desenho (`npm run icones`) |
| `autenticador.svg` | ícone mestre em vetor (também copiado para `web/icone.svg`) |
| `autenticador-1024.png` | ícone grande, para o README e o site da ZinidTech |
| `estilo-icones.png` | folha de referência |

O script também escreve os ícones do Android (`android/app/src/main/res/mipmap-*` e telas de abertura),
`desktop/linux/icon.png` e `desktop/windows/icon.ico`. O ícone e a imagem de destaque da Play Store saem de `npm run loja:imagens`.
