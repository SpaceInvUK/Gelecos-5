# App Android

O app é uma casca pequena, sem bibliotecas de fora, que mostra o jogo do site. Mudou o site, o app já abre a versão nova: só é preciso mandar outra versão para a loja quando a pasta `android/` muda.

O que ele acrescenta: tela de espera enquanto o servidor acorda, aviso sem internet, botão voltar, compartilhar do Android, convites que abrem direto no app e uma cópia de moedas e perfil que sobrevive à troca de endereço e à troca de celular (se a cópia de segurança do Google estiver ligada).

## Mudar o servidor
1. Suba o jogo no endereço novo com o **mesmo `PASS_SECRET`** do antigo: ele assina as moedas.
2. No servidor antigo, crie a variável `MUDOU_PARA=https://endereco-novo`. Links, convites e apps já instalados passam a ir para o novo, com o código da sala junto.
3. Em `android/gelecos.properties`, troque a linha `site=`, some 1 em `versionCode` e gere outra versão.
4. Deixe o antigo ligado até quase todos terem atualizado.

No navegador, moedas e perfil ficam presos ao endereço: ao mudar, só o app os leva junto.

## Gerar
Precisa de JDK 17 ou mais novo, Android SDK 36 e Gradle 8.14. Dentro de `android/`:

```
gradle bundleRelease assembleRelease -Pchave=/pasta/segura/chave.properties
```

- Loja: `app/build/outputs/bundle/release/app-release.aab`
- Testar no celular: `app/build/outputs/apk/release/app-release.apk`
- Testar com outro servidor: `gradle assembleDebug -Psite=http://10.0.2.2:8888`

A pasta segura tem `chave.properties` (linhas `arquivo=`, `nome=`, `senha=`) e o arquivo `.jks`. **Nunca vão para o repositório.**

## Depois de criar o app na Google Play
A loja assina o app com outra chave. Em Integridade do app › Assinatura de apps, copie a impressão digital SHA-256 e ponha no servidor em `ANDROID_SHA256`. Sem isso, os convites abrem no navegador em vez do app.

O nome `com.gelecos.app` não muda mais depois da primeira publicação.
