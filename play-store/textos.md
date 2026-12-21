# Página da Play Store: Autenticador

**Nome do app** (até 30 caracteres): Autenticador ZinidTech

**Descrição curta** (até 80 caracteres):
Códigos de verificação em duas etapas, cifrados no celular e sem internet.

**Descrição completa** (até 4.000 caracteres):

Proteja suas contas com a verificação em duas etapas. O Autenticador gera os códigos de 6 dígitos que sites como Google, GitHub, Instagram e bancos pedem na hora de entrar.

• Adicione uma conta lendo o QR code que o site mostra, abrindo um print do QR ou digitando a chave.
• Toque no código para copiar. Um anel mostra quanto tempo falta para ele trocar.
• Traga suas contas do Google Authenticator pelo QR code de "Transferir contas".
• As contas ficam cifradas no celular. Crie um PIN de acesso, se quiser, e o app bloqueia sozinho quando você sai dele.
• Faça um backup em arquivo, cifrado com uma senha sua, para não perder os códigos se trocar de celular.
• Os códigos não aparecem em prints nem na tela de apps recentes.
• Aceita códigos por tempo (TOTP) e por contador (HOTP), com 6, 7 ou 8 dígitos e SHA1, SHA256 ou SHA512.
• Funciona sem internet. Sem anúncios, sem cadastro e sem coletar nenhum dado. Tudo fica só no seu celular.

O Autenticador faz parte do pacote de apps simples da ZinidTech: apps leves, bonitos e sem distrações.

**Categoria:** Ferramentas
**Tags sugeridas:** autenticador, verificação em duas etapas, 2FA

## Imagens (nesta pasta)

| Arquivo | Onde usar | Tamanho |
|---|---|---|
| `icone-512.png` | Ícone do app | 512 x 512 |
| `destaque-1024x500.png` | Imagem de destaque | 1024 x 500 |
| `captura-1-codigos.png` | Capturas de tela do celular (lista com os códigos) | 1080 x 2160 |
| `captura-2-adicionar.png` | Capturas de tela do celular (jeitos de adicionar conta) | 1080 x 2160 |
| `captura-3-protecao.png` | Capturas de tela do celular (PIN e backup) | 1080 x 2160 |

O ícone e o destaque são gerados por `npm run loja:imagens`. As capturas foram tiradas do próprio app, numa tela de celular,
com contas de exemplo (chaves de teste dos RFCs, não de contas reais).

**Política de privacidade:** arquivo `web/politica-de-privacidade.html`. A Play Store pede um endereço público: depois de criar o site na Netlify
(veja `docs/PLAY-STORE.md`), use https://atendimentoelo.netlify.app/politica-de-privacidade.html (ou o novo endereço, se o site for renomeado).

**Segurança dos dados:** o app não coleta nem compartilha dados. Ele pede a câmera, e o Console pergunta por ela: explique que a câmera
é usada só para ler o QR code de configuração, com tudo processado no aparelho.
