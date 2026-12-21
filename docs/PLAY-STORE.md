# Publicar o Autenticador na Play Store

Conta pessoal criada depois de 13/11/2023 só publica em produção depois de um **teste fechado com pelo menos 12 testadores, por 14 dias seguidos**
([ajuda do Google](https://support.google.com/googleplay/android-developer/answer/14151465)). Então a primeira publicação é no teste fechado.

## 1. Criar a chave de envio (uma vez, no seu PC)

A Play Store exige que o app seja assinado. Com a Assinatura de apps do Google Play, o Google guarda a chave final e você só usa uma
**chave de envio**. A mesma chave pode servir para todos os apps do pacote ZinidTech.

```bash
keytool -genkeypair -v -keystore zinidtech-envio.jks -alias zinidtech -keyalg RSA -keysize 2048 -validity 10000
```

O `keytool` vem com o Java (JDK) ou com o Android Studio. Ele pede uma senha e alguns dados (nome, cidade); escolha a senha você mesmo.
Guarde o arquivo `zinidtech-envio.jks` e a senha num lugar seguro e **nunca** coloque no repositório.

## 2. Guardar a chave nos secrets do GitHub

No repositório: **Settings → Secrets and variables → Actions → New repository secret**. Crie estes quatro:

| Secret | Valor |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | a saída de `base64 -w0 zinidtech-envio.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | a senha que você escolheu |
| `ANDROID_KEY_ALIAS` | `zinidtech` |
| `ANDROID_KEY_PASSWORD` | a mesma senha (o keytool usa a mesma por padrão) |

## 3. Gerar o AAB assinado

**Actions → AAB para a Play Store → Run workflow**. No fim, baixe o artefato `autenticador-play-store-aab`.
Cada execução tem um número maior, e ele vira o `versionCode` (a Play Store não aceita repetir).

## 4. Criar o app no Play Console

1. **Criar app**: nome "Autenticador ZinidTech", idioma Português (Brasil), tipo App, Gratuito, e as declarações que o próprio Console pede.
2. No painel, em **Configurar o app**:
   - **Política de privacidade**: o endereço da página `web/politica-de-privacidade.html` publicada. Este app ainda não tem site: crie um site na Netlify ligado a este repositório (o `netlify.toml` já publica só a pasta `web/`), por exemplo `autenticador-zinidtech`, e use https://autenticador-zinidtech.netlify.app/politica-de-privacidade.html.
   - **Acesso ao app**: tudo disponível sem login.
   - **Anúncios**: não tem anúncios.
   - **Classificação do conteúdo**: responda o questionário (sem violência, sexo, apostas ou compras).
   - **Público-alvo**: 13 anos ou mais evita as regras extras do programa para famílias; a escolha é sua.
   - **Segurança dos dados**: o app não coleta nem compartilha dados (as contas ficam só no aparelho, cifradas; nada vai para a internet).
   - **Categoria**: Ferramentas, e um e-mail de contato.
   - **Recursos financeiros**: não se aplica (o app não é de banco nem faz pagamentos), mesmo sendo usado para entrar em bancos.
3. **Página principal da loja**: textos e imagens da pasta `play-store/` (veja `play-store/textos.md`).

## 5. Teste fechado

1. **Testar → Teste fechado → Criar faixa** (ou usar a faixa "Alpha").
2. Em **Testadores**, crie uma lista com os e-mails das contas Google de pelo menos 12 pessoas.
3. **Criar versão**: envie o AAB do passo 3 e escreva as notas da versão.
4. **Enviar para revisão**. Depois de aprovado, mande o link de participação para os testadores. Eles precisam aceitar e
   ficar no teste por 14 dias seguidos.

## 6. Produção

Quando o teste fechado completar os requisitos, aparece no painel a opção **Solicitar acesso à produção**. Depois da aprovação,
dá para promover a versão do teste para produção.
