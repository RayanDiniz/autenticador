<p align="center">
  <img src="design/icones/autenticador-1024.png" alt="Ícone do Autenticador" width="128">
</p>

<h1 align="center">Autenticador</h1>

<p align="center">
  Códigos de verificação em duas etapas (como o Google Authenticator), da <b>ZinidTech</b>.<br>
  Funciona no navegador, no Android, no Linux e no Windows, sem anúncios e sem coletar dados.
</p>

<p align="center">
  <a href="https://github.com/RayanDiniz/autenticador/releases/download/teste-atual/Autenticador-Android-teste.apk"><img src="https://img.shields.io/badge/Android-baixar%20APK-101114?style=flat-square&logo=android&logoColor=3DDC84" alt="Android"></a>
  <a href="https://github.com/RayanDiniz/autenticador/releases/latest/download/Autenticador-Windows-Instalador.exe"><img src="https://img.shields.io/badge/Windows-baixar-101114?style=flat-square&logo=windows&logoColor=white" alt="Windows"></a>
  <a href="https://github.com/RayanDiniz/autenticador/releases/latest/download/Autenticador-Linux.AppImage"><img src="https://img.shields.io/badge/Linux-baixar-101114?style=flat-square&logo=linux&logoColor=white" alt="Linux"></a>
</p>

<p align="center">
  <img src="play-store/captura-1-codigos.png" alt="Lista de contas com os códigos e a contagem" width="260">
</p>

## Baixar

A versão mais nova de cada plataforma está em **[Releases → Latest](https://github.com/RayanDiniz/autenticador/releases/latest)**,
e as versões antigas continuam na **[lista de versões](https://github.com/RayanDiniz/autenticador/releases)**.

| Plataforma | Download |
|---|---|
| 🌐 Web | [atendimentoelo.netlify.app](https://atendimentoelo.netlify.app), depois do merge desta versão |
| 🤖 Android | [APK de teste mais novo](https://github.com/RayanDiniz/autenticador/releases/download/teste-atual/Autenticador-Android-teste.apk) |
| 🪟 Windows | [Instalador](https://github.com/RayanDiniz/autenticador/releases/latest/download/Autenticador-Windows-Instalador.exe) · [Portátil, sem instalar](https://github.com/RayanDiniz/autenticador/releases/latest/download/Autenticador-Windows-Portatil.exe) |
| 🐧 Linux | [AppImage](https://github.com/RayanDiniz/autenticador/releases/latest/download/Autenticador-Linux.AppImage) · [.deb (Debian, Ubuntu, Mint)](https://github.com/RayanDiniz/autenticador/releases/latest/download/Autenticador-Linux.deb) |

O APK do Android é sempre o teste mais novo da `main` (atualizado a cada mudança, sem precisar lançar versão).
Os instaláveis de Windows e Linux saem na versão oficial mais nova; veja [docs/VERSOES.md](docs/VERSOES.md).

No Android, permita instalar apps desta fonte quando o celular pedir. No Windows, se aparecer o aviso do SmartScreen,
clique em **Mais informações** e depois em **Executar assim mesmo**.

## Recursos

- **Adicionar conta:** lê o QR code do site pela câmera, de um print ou colado com Ctrl+V; ou digite a chave.
- **Códigos:** TOTP (por tempo, RFC 6238) e HOTP (por contador), SHA1, SHA256 ou SHA512, de 6 a 8 dígitos. Tocar copia o código.
- **Google Authenticator:** traz as contas pelo QR de "Transferir contas".
- **Cifrado no aparelho:** as contas ficam cifradas (AES-256-GCM). PIN de acesso opcional, com bloqueio automático.
- **Backup:** arquivo cifrado com uma senha sua, para levar as contas a outro aparelho.
- No Android, os códigos não aparecem em prints nem na tela de apps recentes.
- Funciona sem internet. Sem anúncios, sem conta e sem coleta de dados ([política de privacidade](web/politica-de-privacidade.html)).

## Estrutura

```
web/            o app em HTML, CSS e JavaScript: o site e a base de todas as plataformas
android/        app Android (Capacitor), com o plugin que salva o backup em Download
desktop/        apps de desktop (Electron): electron/ comum, linux/ e windows/ com os recursos de cada um
play-store/     textos e imagens da página da Play Store
design/icones/  ícone do Autenticador e o gerador de todos os tamanhos
tests/          testes dos códigos (vetores dos RFCs), do cofre e da importação
docs/           documentação
```

Detalhes em [docs/ESTRUTURA.md](docs/ESTRUTURA.md).

## Desenvolvimento

Precisa do Node 24. O Android pede também o JDK 21 e o Android SDK.

```bash
npm install
npm test                 # testes dos códigos, do cofre e da importação
npm run desktop          # abre o app de desktop
npm run desktop:linux    # gera AppImage e .deb em dist/
npm run desktop:windows  # gera o instalador e o portátil em dist/
npm run android:apk      # gera o APK de debug
```

Para testar no navegador sem o site, sirva a pasta `web/` num endereço local (por exemplo `npx serve web`): o navegador só libera a câmera e a cifra (WebCrypto) em `https` ou em `localhost`.

## Documentação

- [Estrutura e decisões](docs/ESTRUTURA.md)
- [Análise de segurança](docs/SEGURANCA.md)
- [Versões oficiais e downloads](docs/VERSOES.md)
- [Publicar na Play Store](docs/PLAY-STORE.md)
- [Ícone e estilo](design/icones/ESTILO.md)

## Ajude o projeto

Para apoiar o trabalho, você pode enviar um Pix pelo link https://livepix.gg/rayandiniz
