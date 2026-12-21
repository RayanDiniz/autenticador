# Segurança

Revisão feita em 21/12/2026, na criação do app. O Autenticador guarda as chaves que geram os códigos de entrada em outros sites,
então quem tiver essas chaves consegue gerar os mesmos códigos. Cada ponto abaixo foi pensado para que elas não saiam do aparelho.

## Como as chaves são guardadas

| Situação | Proteção |
|---|---|
| Sem PIN | As contas ficam cifradas com AES-256-GCM. A chave é criada pelo próprio navegador como **não exportável** e guardada no IndexedDB do app: nenhum script lê os bytes dela, ela só cifra e decifra ali dentro. No Android, os dados do app ficam isolados dos outros apps. Quem tiver o celular desbloqueado na mão consegue abrir o app, como no Google Authenticator. |
| Com PIN | A chave sai do PIN com PBKDF2-SHA256, 600 mil rodadas (recomendação da OWASP) e um sal aleatório de 16 bytes. Ela não é guardada em lugar nenhum: só fica na memória enquanto o app está aberto. O app bloqueia 30 s depois de sair dele, e depois de 5 PINs errados espera cada vez mais (até 1 hora). |
| Backup | Arquivo `.json` cifrado com uma senha própria (mínimo 8 caracteres), com o mesmo PBKDF2 + AES-256-GCM. A chave das contas não aparece no arquivo. O AES-GCM recusa um arquivo alterado. |

**PIN curto:** um PIN de 6 números protege bem contra quem pega o celular (por causa da espera entre tentativas), mas, se alguém copiar os
arquivos do app, dá para testar o milhão de PINs fora do app. Para proteção forte também nesse caso, use uma senha com letras.

**Limite sem PIN:** sem um chip separado (Android Keystore), a chave não exportável continua no armazenamento do app. Ela protege contra
leitura casual dos arquivos e contra cópia do `localStorage`, mas não contra quem tem acesso de root ao aparelho. Um plugin do Keystore
fica como possível melhoria.

## Outros pontos

| Ponto | Proteção |
|---|---|
| Internet | Nenhuma. A CSP da página tem `connect-src 'none'`: o app não consegue mandar nada para a rede. Sem anúncios, análise de uso ou servidor. |
| Prints e apps recentes (Android) | `FLAG_SECURE`: os códigos não aparecem em prints, gravações de tela nem na lista de apps recentes. |
| Prints no Windows | `setContentProtection(true)` na janela do Electron. No Linux não existe esse recurso. |
| Backup automático do Android | Desligado (`allowBackup="false"` e `regras_backup.xml` excluem tudo da nuvem e da transferência entre aparelhos). |
| Permissões no Android | Câmera (só para ler o QR) e armazenamento só até o Android 9 (`maxSdkVersion="28"`), para salvar o backup. |
| Permissões no desktop | O Electron libera só vídeo (sem microfone) e copiar para a área de transferência, e só para a página do próprio app (`file://`). |
| Plugin nativo de salvar (Android) | Aceita só texto, com nome `letras-números.json` de até 80 caracteres e até 5 MB. Grava só em `Download/Autenticador ZinidTech` e não lê nada do aparelho. |
| QR codes de terceiros | Só `otpauth://` e `otpauth-migration://` são aceitos. Tudo é validado (Base32, algoritmo SHA1/SHA256/SHA512, 6 a 8 dígitos, período de 10 a 300 s, chave de no mínimo 16 letras). Nomes aparecem como texto, nunca como HTML. |
| Electron | `contextIsolation`, `sandbox`, sem Node na página, sem navegar para outros sites, sem menu. |
| Chave de assinatura do Android | Nunca fica no repositório: os workflows usam secrets do GitHub (veja `PLAY-STORE.md`). |

## Não testado ainda

- Aparelho Android de verdade: câmera e `BarcodeDetector` no WebView, `FLAG_SECURE`, plugin de backup em Download.
- Tempo do PBKDF2 (600 mil rodadas) em celular fraco: pode levar 1 a 3 segundos para desbloquear.
