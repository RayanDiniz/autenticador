# Estrutura do repositório

O Autenticador é um app web feito com HTML, CSS e JavaScript puro. Esse mesmo código vira o site, o app Android e os apps de desktop.
Cada plataforma tem a sua pasta, e o que é comum fica em `web/`. É o mesmo modelo da Calculadora, da Câmera e dos outros apps simples da ZinidTech.

```
autenticador/
├── web/                         Base de tudo: o site e o conteúdo dos apps
│   ├── index.html               bloqueio, lista de contas, adicionar, leitor de QR, opções e diálogos
│   ├── css/zt-apps.css          padrão visual dos apps ZinidTech (cores, fonte, componentes)
│   ├── css/style.css            o que é só do Autenticador
│   ├── js/zt-comum.js           funções comuns dos apps (avisos, importar arquivo)
│   ├── js/otp.js                TOTP (RFC 6238), HOTP (RFC 4226), Base32 e links otpauth:// (sem tela, testado)
│   ├── js/cofre.js              cifra as contas (AES-GCM), PIN (PBKDF2) e backup com senha (sem tela, testado)
│   ├── js/migracao.js           lê o QR de "Transferir contas" do Google Authenticator (sem tela, testado)
│   ├── js/vendor/jsQR.js        leitor de QR code jsQR 1.4.0 (Apache-2.0), para quando o aparelho não tem leitor próprio
│   ├── js/app.js                telas, câmera, leitura do QR, lista com contagem, PIN e backup
│   ├── fontes/                  fonte Inter (vai junto, funciona sem internet) e a licença dela
│   ├── icone.svg                ícone da aba do navegador
│   └── politica-de-privacidade.html
├── android/                     App Android (projeto nativo do Capacitor)
│   └── app/src/main/java/com/rayandiniz/autenticador/
│       ├── MainActivity.java    liga o FLAG_SECURE (sem prints) e registra o plugin abaixo
│       └── ArquivoPlugin.java   salva o arquivo de backup em Download/Autenticador ZinidTech (MediaStore)
├── desktop/                     Apps de desktop (Electron)
│   ├── electron/main.cjs        janela do app, comum a Linux e Windows (só câmera e copiar liberados)
│   ├── linux/icon.png           recurso só do Linux (AppImage e .deb)
│   └── windows/icon.ico         recurso só do Windows (instalador e portátil)
├── play-store/                  Textos, ícone, destaque e capturas da página da Play Store
├── design/icones/               Ícone do Autenticador e o script que gera todos os tamanhos
├── tests/                       Testes dos códigos, do cofre e da importação (npm test)
├── docs/                        Esta documentação
├── .github/workflows/           Builds, APK de teste, AAB da loja e versões oficiais
├── capacitor.config.json        Configuração do app Android (lê a pasta web/)
├── netlify.toml                 Publica só a pasta web/ no site e define os cabeçalhos de segurança
└── package.json                 Comandos (npm run ...) e configuração do empacotamento do desktop
```

## Como cada plataforma usa a pasta web/

| Plataforma | Como funciona | Comando |
|---|---|---|
| Site | A Netlify publica `web/` (ver `netlify.toml`) quando o site for criado | automático a cada push na `main` |
| Android | O Capacitor copia `web/` para dentro do app | `npm run android:sync` e `npm run android:apk` |
| Linux | O Electron abre `web/index.html` numa janela | `npm run desktop` e `npm run desktop:linux` |
| Windows | O mesmo app do Electron, empacotado para Windows | `npm run desktop:windows` |

## Como o app funciona

- **Adicionar conta:** ler o QR code com a câmera, abrir uma imagem do QR (print), colar a imagem com Ctrl+V no computador
  ou digitar a chave. Colar um link `otpauth://` no campo da chave preenche o resto.
- **Google Authenticator:** o QR de "Transferir contas" (`otpauth-migration://`) traz várias contas de uma vez; o app mostra a lista e pede
  confirmação antes de adicionar.
- **Lista:** cada conta mostra o código, um anel com os segundos que faltam e fica vermelha nos últimos 5 segundos. Tocar copia o código.
  HOTP (por contador) só gera o código quando você toca, e já guarda o próximo contador.
- **Contas repetidas:** a mesma chave com o mesmo jeito de gerar o código não entra duas vezes, mesmo com outro nome.
- **Editar:** troca o nome do site e da conta. Apagar pede confirmação e ainda dá para desfazer pelo aviso.
- **PIN (opcional):** quem cria um PIN passa a ver a tela de bloqueio ao abrir. O app bloqueia sozinho 30 segundos depois de sair dele.
  Depois de 5 PINs errados, o app espera 30 s, depois 1 min, 2 min... até 1 hora entre as tentativas.
- **Backup:** arquivo `.json` cifrado com uma senha própria (mínimo 8 caracteres). No Android vai para `Download/Autenticador ZinidTech`;
  no computador e no site, para a pasta escolhida ou de downloads. Restaurar junta as contas do arquivo com as que já estão no app.

## Onde os dados ficam

| Chave | O que guarda |
|---|---|
| `localStorage` `zt-autenticador` | o cofre: as contas cifradas (AES-256-GCM), o tipo de proteção e, com PIN, o sal e as rodadas do PBKDF2 |
| IndexedDB `zt-autenticador` | sem PIN: a chave do aparelho (CryptoKey não exportável) que abre o cofre |
| `localStorage` `zt-autenticador-pref` | data do último backup e quando mostrar de novo o lembrete (nada secreto) |
| `localStorage` `zt-autenticador-tentativas` | número de PINs errados e até quando esperar |

## Decisões

- **WebCrypto em vez de um plugin do Android Keystore.** O mesmo código cifra no Android, no Linux, no Windows e no site, sem dependência
  nativa de terceiros (os plugins de armazenamento seguro do Capacitor nem sempre acompanham a versão 9). A troca: sem PIN, a chave fica no
  armazenamento do app (protegida pelo isolamento do Android e por não ser exportável), e não num chip separado. Com PIN, a chave nem é
  guardada. Veja `SEGURANCA.md`.
- **PIN opcional, backup incentivado.** Perder o PIN ou o celular sem backup significa perder os códigos, então o app mostra um lembrete
  de backup até o primeiro ser feito.
- **Sem backup automático do Android.** `allowBackup="false"` e as regras de `regras_backup.xml` impedem que o Google copie as chaves
  para a nuvem ou para outro aparelho. O único jeito de levar as contas é o backup cifrado do próprio app.
- **Contas separadas da tela.** `otp.js`, `cofre.js` e `migracao.js` não mexem na página, por isso dá para testar no Node (`npm test`).
- **Scripts clássicos, sem módulos.** Os apps abrem a página como arquivo local, e módulos JavaScript não carregam assim em todos os ambientes.
- **Padrão visual dentro do app.** `zt-apps.css`, `zt-comum.js` e a fonte são cópias do padrão comum dos apps ZinidTech.
- **Nomes fixos nos instaláveis.** Cada versão oficial usa os mesmos nomes de arquivo (`Autenticador-...`), então o link de
  "baixar a última versão" no README nunca muda.

## Antes deste app

Este repositório guardava o script de atendimento da Elo Fiber (`scriptatendimentoelo`, React e uma API em Node). Ele continua na `main`
até o merge desta mudança, e o histórico de commits antigos continua aqui no Git.

Veja também `SEGURANCA.md`, `VERSOES.md` e `PLAY-STORE.md`.
