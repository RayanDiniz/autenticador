# Versões oficiais e downloads

O repositório funciona como página oficial de download. Cada versão oficial fica em **Releases**, com os instaláveis das três plataformas,
e as versões antigas continuam lá.

| Arquivo | Plataforma |
|---|---|
| `Autenticador-Windows-Instalador.exe` | Windows, com instalador |
| `Autenticador-Windows-Portatil.exe` | Windows, sem instalar |
| `Autenticador-Linux.AppImage` | Linux, qualquer distribuição |
| `Autenticador-Linux.deb` | Linux Debian, Ubuntu, Mint |
| `Autenticador-Android.apk` | Android |

Como os nomes não mudam de uma versão para outra, estes links sempre apontam para a mais nova:
`https://github.com/RayanDiniz/autenticador/releases/latest/download/<arquivo>`.

## Como lançar uma versão

1. Faça o merge das mudanças na `main`.
2. Abra **Actions → Versão oficial (downloads) → Run workflow** e digite o número da versão (por exemplo `1.0.0`).
3. O workflow roda os testes, gera os cinco arquivos e cria a versão `v1.0.0` em Releases, marcada como a mais nova (Latest).

Use números que só crescem: `1.0.1` para correções, `1.1.0` para novidades, `2.0.0` para mudanças grandes.

## APK assinado

Com os secrets da chave de envio cadastrados (veja `PLAY-STORE.md`), o APK da versão oficial sai assinado como release.
Sem eles, sai o APK de debug, que também instala.

## Pré-releases de teste

Cada push na `main` continua criando uma pré-release `teste-N` só com o APK, para testar no celular. Ela não aparece como Latest.

O APK mais novo da `main` também fica num endereço fixo, que o README usa e que funciona antes de qualquer versão oficial:
`https://github.com/RayanDiniz/autenticador/releases/download/teste-atual/Autenticador-Android-teste.apk`.
A pré-release `teste-atual` é a mesma a cada push; só o arquivo dentro dela é trocado.

Observação: na Play Store, o Google assina o app com a chave dele. Por isso o APK baixado daqui e o app da Play Store não se atualizam um pelo outro;
para trocar de um para o outro, é preciso desinstalar antes.
