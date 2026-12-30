# Gelecos

Jogo de dedução online para 2 a 4 pessoas. Cada um tem 5 bonequinhos de gelatina com números nas costas:
todo mundo vê os seus, menos você. Roda no navegador do celular ou do computador, sem instalar nada.

## Idiomas

Português, italiano, inglês e espanhol. Cada aparelho segue o próprio idioma, mesmo com todos na mesma sala
(outros idiomas veem inglês). Dá para trocar nas Configurações (☰). Os textos ficam em `public/i18n.js`.

## App Android, loja e servidor novo

O app fica em `android/`; como gerar e como mudar o servidor: [docs/app-android.md](docs/app-android.md).
Textos, imagens e respostas dos formulários da Google Play ficam em `loja/` (ícones: `tools/gerar-loja.mjs`).
Privacidade e convivência: `public/privacidade.html`.

## Salas públicas

Nomes ofensivos são recusados. Dá para denunciar ou bloquear alguém pelo menu; duas pessoas denunciando o mesmo nome o retiram.
As denúncias aparecem nos registros do servidor com a palavra `DENUNCIA`, sem dizer quem denunciou.

## O que tem

- **Perfil antes da sala**: nome, avatar, acessórios e fundo do perfil. O fundo também decora a área da pessoa na partida.
- **Salas privadas e públicas**: a privada só abre com código ou QR code. A pública aparece na lista do site inteiro,
  que mostra apenas quantas pessoas há (2/4), sem nomes, e não mostra código nem QR code em lugar nenhum (o servidor usa um
  identificador interno). Quem fica 90 segundos desconectado antes da partida libera o lugar.
- **Preparação**: uma roleta sorteia quem pega as 5 do meio; depois todos pegam os seus 5 ao mesmo tempo, um de cada cor,
  em 30 segundos; outra roleta diz quem começa. O resultado vem do servidor, e todos os aparelhos giram igual.
- **Relógio**: 30 segundos para pegar os 5 da preparação (depois o computador completa). A vez tem três tempos, todos em
  `TIMES` (`lib/game.mjs`): 30 segundos com a mesa livre para riscar e pensar, 15 para escolher o geleco na multidão (depois
  o computador escolhe) e 2 minutos para pedir a dica (depois a vez passa). Bots não têm relógio.
- **Relógios à escolha**: nas Configurações dá para mudar os três tempos ou desligar tudo. Valem para a sala de quem a criou,
  e uma mudança no meio da partida só entra na próxima
  (`CLOCKS` em `lib/game.mjs`). Sem relógio, quem cai na preparação é completado pelo computador; na vez, alguém pode pular.
- **O que fazer agora**: a faixa numera os passos da vez (1/3, 2/3, 3/3) e uma linha na prancheta traduz a última dica em "o
  que riscar" (`lesson` em `public/app.js`). Desliga nas Configurações. "Treinar contra 1 bot" abre uma partida sem relógio.
- **Sua vez**: nada cobre a mesa. Uma faixa fixa no alto diz de quem é a vez, o que falta fazer e quanto tempo resta; todos
  veem o mesmo relógio. O botão da faixa leva à multidão antes dos 30 segundos. O celular vibra uma vez (o iPhone não oferece
  isso a sites).
- **Multidão**: um boneco para cada geleco que ainda resta, todos andando livres para qualquer lado. A cada pulo, cada
  um prefere um canto mais vazio, e por isso não se juntam num lugar só (`public/crowd.js`). Sem WebGL, usa a versão 2D; com "reduzir movimento" ligado no aparelho, quase não há animação.
- **Ordem que vai e volta**: A B C, depois C B A, depois A B C (`nextTurn` em `lib/game.mjs`). Quem já não joga é pulado.
- **Declaração certa**: abre 1 segundo para os outros também declararem; tudo é revelado junto no fim, e quem mais acertar empata.
- **Próximas colocações**: com 3 ou 4 jogadores, quem não errou vota por 30 segundos e continua se quiser (precisa de 2, um deles
  gente). O relógio da vez fica parado e volta de onde estava. Sobrar porque os outros erraram ou saíram dá a colocação; porque
  desistiram na votação, não. Se só restarem bots, acaba.
- **Relógio final**: sem gelecos na multidão nem no meio, todos têm 60 segundos para declarar, mesmo com os relógios desligados.
- **Quem cai na própria vez**: o relógio espera até 15 segundos por queda e 30 na partida (`GRACE`). O servidor pergunta a cada 3
  segundos se a pessoa da vez ainda está lá, e percebe em uns 10 quando o sinal some calado.
- **Declarar**: o botão "Já sei" fica na prancheta. Ao preencher o quinto palpite, uma janela oferece declarar ou conferir.
- **Meio da mesa**: cada peça aparece uma vez só, e uma vaga pulsante mostra onde o próximo geleco vai cair e ficar.
- **Nunca tela em branco**: se o 3D falhar ou parar de desenhar, um vigia troca para a versão 2D; se nem ela desenhar,
  ficam botões simples.
- **Colunas**: uma coluna para cada geleco seu, do menor para o maior, com os 12 números da cor dele embaixo. Os
  que já contaram onde encaixam ficam entre as colunas; as respostas sobre pontinhos (= ou ≠), sob o geleco. Deitado, cada
  coluna vira uma linha.
- **Três desenhos da mesa**, em Configurações: "Clássico" (o de fábrica: mesas altas, gelecos grandes, dicas em cartões e os 60
  números juntos), "Tela cheia" (tudo mais baixo, para rolar menos) e "Colunas". A escolha fica no aparelho, e só um é
  desenhado por vez. Deitado, "Tela cheia" fica igual a "Colunas".
- **Quem riscou**: roxo escuro é você, cinza é o **Auto-riscar** (uma chave: ligada, risca o que está à vista e cada número novo que aparecer; quem desmarca um número
  o mantém desmarcado, e desligar não apaga nada), amarelo é o modo Rookie. A legenda fica embaixo.
- **Bots** completam a mesa para 2, 3 ou 4, até para quem joga sozinho, e cedem o lugar quando chega alguém.
- **Resultado**: quem acertou tem uma fila só, em verde; quem errou tem "Você escolheu" sobre "Ordem certa", com os errados em
  vermelho (`results` em `public/stats.js`).
- **Depois do fim**: a prancheta fica parada, e cada pessoa vê o resultado pelo tempo que quiser, mesmo se os outros saírem, pedirem
  outra partida ou o servidor reiniciar. "Mais uma!" leva só quem apertou para a sala (`away` em `lib/game.mjs`); a próxima começa quando
  todos voltarem. "Sair" leva direto à primeira tela. Avisos pequenos num canto contam quem saiu.
- **Fim de partida** com medalhas, tempo, rodadas, peças reais, chutes e números de cada pessoa.
- **Sons** feitos na hora pelo navegador, sem arquivos de áudio: uma voz para cada cor e um efeito para cada ação, com botão para desligar em todas as telas.
- **Modo Rookie**: o computador risca, em amarelo, o que já dá para eliminar, e os outros veem o selo. Quem cria a sala escolhe:
  ninguém (Classic), cada um decide (Mixed, o de fábrica) ou todos (Rookie). Fica travado do começo ao fim da partida.
- **Tutorial** de 4 passos logo antes da partida, com "não mostrar de novo". Reabre pelo menu.

## Moedas e loja

Partida até o fim vale 1 moeda. Quem vence ganha mais 1; quem se classifica, mais 1 por pessoa que ficou abaixo (bots não contam):

| Pessoas | 1º | 2º | 3º | 4º |
|---|---|---|---|---|
| 2 | 3 | 1 | | |
| 3 | 4 | 2 | 1 | |
| 4 | 5 | 3 | 2 | 1 |

Uma pessoa só contra bots é treino: 1 moeda, vencendo ou não. Empatados não contam um ao outro. A colocação é paga na hora; a
moeda de participação, a partir do 1º lugar, para quem terminou a sua parte e está conectado. Quem abandona a disputa não ganha
nada, mas conta como derrotado. Se todos saírem na preparação, quem ficou leva 1 moeda, sem vitória. A conta é `settle` em
`lib/game.mjs`.

A loja tem 20 acessórios, 4 para cada cor, e 10 fundos artísticos; outros 8 fundos são de graça. Preços e catálogo ficam em
`public/gear.js`: mude `price` para mudar um preço, ou acrescente um item em `ITEMS` ou `WALLS`. Os fundos da loja são
desenhados por `tools/gerar-fundos.py`.

O servidor conta as moedas, confere cada compra (`lib/wallet.mjs`) e entrega ao aparelho um passe assinado; por isso tudo
continua mesmo quando ele reinicia. Limpar os dados do navegador ou trocar de aparelho recomeça do zero. Trocar a variável
`PASS_SECRET` anula os passes. Quem tinha prêmios do sistema antigo continua com eles, e as gotas que sobraram viraram moedas.

## Vozes e sons

Cada cor tem uma voz calculada na hora (`public/voices.js`): um modelo simples de garganta e boca, com altura, rouquidão,
sopro e falas próprias. São guardadas depois da primeira vez, para não pesar. Cada ação tem o seu efeito em `public/sound.js`.

## Desempenho

- Os gelecos 3D são fotografados de 24 ângulos uma única vez (`bake` em `public/gel3d.js`). A multidão usa essas fotos em
  malhas que se deformam, e sai inteira em um desenho por quadro. Só o escolhido, em tela cheia, é 3D completo.
- Na mesa, o desenho de cada geleco é parado; só as caixas em volta se movem, e a placa de vídeo cuida disso.
- O que está fora da tela, ou atrás da multidão, fica pausado.
- A qualidade se ajusta sozinha: se os quadros atrasam, a resolução cai, os enfeites param e, por fim, limita a 30 por segundo.

## Se a placa de vídeo falhar

A multidão nunca pode ficar vazia (`public/turn.js`):

- O jogo confere de tempos em tempos se o 3D pintou alguma coisa. Se não pintou, deu erro ou o celular tomou a placa de
  vídeo, segue em 2D no mesmo instante, e o aparelho fica 3 dias sem 3D.
- Se o navegador travou com a multidão 3D aberta, a visita seguinte já começa em 2D.
- Se nem o 2D desenhar, aparecem botões comuns. No menu dá para ligar o modo simples ou voltar ao 3D.
- `public/boot.js` cobre navegadores antigos e mostra um aviso se o jogo não abrir.

## Bots e dados de jogo

Os bots (`lib/bots.mjs`) só usam o que uma pessoa veria naquele lugar. Quem cria a sala escolhe o nível, regulado em `LEVELS`:

- **Fácil**: deixa passar números, esquece dicas e às vezes declara em dúvida. É o do treino.
- **Normal**: mais atento, chuta menos.
- **Esperto**: quase não se distrai, escolhe a melhor pergunta e declara mais rápido.

Todos podem declarar fora da vez, como as pessoas; muda o tempo que levam para conferir e quanto se enganam.

Cada partida terminada vira uma linha curta (`lib/diary.mjs`): rodadas, duração, tipo de dica, riscos, declarações e tempo por
turno. Não há nome, sala nem aparelho. As médias ficam abertas em `/api/dados`, e os bots se ajustam a elas a partir de 8
pessoas registradas. A memória do servidor some quando ele dorme; por isso cada aparelho guarda as últimas 16 linhas,
assinadas, e as devolve na visita seguinte.

### Estatísticas em texto, no GitHub

Com a variável `DADOS_TOKEN` no Render, cada partida terminada acrescenta linhas a um arquivo de texto no ramo `dados` deste
repositório: `partidas/AAAA-MM.csv`, um por mês, uma linha por jogador (`lib/journal.mjs`). Abre no Excel ou no Google
Planilhas. O ramo `dados` não publica o site de novo. Sem a variável, as linhas desde que o servidor acordou ficam só em
`/api/partidas.csv`.

Para ligar: no GitHub, *Settings → Developer settings → Fine-grained tokens → Generate new token*, só este repositório,
permissão *Contents: Read and write*. No Render, *Environment → Add environment variable*, nome `DADOS_TOKEN`, valor o token.
Quando o token vencer, gere outro e troque o valor.

| Coluna | O que é |
|---|---|
| `partida`, `dia` | código sorteado e data |
| `jogadores`, `bots` | tamanho da mesa e quantos eram bots |
| `nivel` | nível dos bots; vazio sem bots |
| `relogio` | `padrao`, `desligado` ou os segundos escolhidos: riscar-escolher-dica |
| `modo` | Rookie da sala: `classic`, `mixed` ou `rookie` |
| `rodadas`, `segundos` | duração |
| `fim` | `acertou` , `sobrou` (os outros erraram ou saíram), `tempo` (acabou o relógio final) ou `so_bots` |
| `ordem` | 1 = quem começou |
| `quem`, `rookie`, `venceu` | `pessoa` ou `bot`, modo Rookie, resultado |
| `lugar` | colocação; vazio sem colocação |
| `declarou` | `certo`, `errado`, `nao` ou `saiu` |
| `turnos`, `segundos_por_turno` | quanto jogou e quanto demorou |
| `dicas_posicao`, `dicas_pontinhos`, `riscos` | o que usou (riscos fica vazio se o aparelho não contou) |

## Testar de graça no Render

No Render: **New → Blueprint**, entre com o GitHub e escolha este repositório. O `render.yaml` já traz a configuração. Cada
push na `main` publica de novo. Com o repositório privado, o aplicativo do Render no GitHub precisa ter acesso a ele.

Sem uso por 15 minutos o servidor grátis dorme, e as salas abertas somem. Acordar leva cerca de 1 minuto. As moedas e as
compras continuam no aparelho de cada um. Enquanto isso:

- Quem já jogou naquele aparelho abre o jogo na hora, de uma cópia guardada (`public/sw.js`), e vê uma tela de
  carregamento, que tenta de novo sozinha até ele responder (`public/wake.js`). A cópia se renova a cada visita.
- Quem abre pela primeira vez com ele dormindo vê antes a página de espera do próprio Render.
- Arquivo novo em `public/` precisa entrar na lista de `public/sw.js`; um teste avisa se faltar.

## Publicar na Netlify

> Só conecte este repositório à Netlify quando quiser publicar: depois de conectado, cada push na branch principal gasta créditos.

Em <https://app.netlify.com>: **Add new project → Import an existing project → GitHub**, escolha este repositório e
toque em **Deploy**. O `netlify.toml` já traz a configuração; não há chave nem banco de dados para preencher.
Para conferir, `/api/saude` deve responder `{"ok":true}`.

### Custos no plano Free (consultado em 27/12/2026)

- São 300 créditos por mês. Cada publicação em produção gasta 15, e, com o GitHub conectado, cada push publica de novo.
- O servidor gasta 3 créditos por hora ligado e desliga sozinho 5 minutos depois que a última pessoa sai.
- Contas criadas antes de 16/12/2026 não pagam o servidor até 07/01/2027.
- Salas sem jogadas por 20 minutos se desconectam, e abas escondidas por 3 minutos também, para poupar créditos.

O Netlify Server está em Acesso Antecipado, com lançamento geral marcado para 07/01/2027.

## Como funciona

| Parte | Arquivo |
|---|---|
| Regras (módulo puro) | `lib/game.mjs` |
| Salas, lista pública, reconexão e gravação | `lib/rooms.mjs`, `lib/stores.mjs` |
| Moedas e compras | `lib/wallet.mjs`, `public/shop.js` |
| Passe da carteira e linhas do diário, assinados | `lib/pass.mjs` |
| Bots, diário e estatísticas em texto | `lib/bots.mjs`, `lib/diary.mjs`, `lib/journal.mjs` |
| Servidor do Render e de desenvolvimento | `dev.mjs` |
| Entrada do servidor na Netlify | `netlify/server/index.mjs` |
| Tela | `public/app.js`, `public/style.css` |
| Traduções | `public/i18n.js` |
| Bonequinhos na mesa e em 3D | `public/jelly.js`, `public/gel3d.js` |
| Tela do turno e física da multidão | `public/turn.js`, `public/crowd.js` |
| Vozes e efeitos | `public/voices.js`, `public/sound.js` |
| Carregamento e servidor dormindo | `public/wake.js`, `public/sw.js` |
| Medalhas e estatísticas | `public/stats.js` |
| Roletas | `public/wheel.js` |
| Proteção para navegador antigo | `public/boot.js` |
| Papéis de parede e acessórios | `public/gear.js` |
| Deduções do modo Rookie | `public/deduce.js` |
| Imagens geradas do modelo 3D | `tools/gerar-imagens.mjs` |

- O servidor decide tudo e só manda a cada pessoa o que ela pode ver: os próprios números nunca chegam ao aparelho.
- Na Netlify, cada jogada é gravada no Netlify Blobs antes de aparecer. Quem cai volta ao mesmo lugar abrindo o link no mesmo aparelho.
- Salas são apagadas depois de 24 horas sem uso, quando alguém cria uma nova.
- A prancheta fica só no aparelho de cada um.
- Depois do primeiro estado, o servidor manda só o que mudou (`public/sync.js`): cerca de 5 KB por minuto numa sala de 4.

Para desenvolver: `npm install`, `npm test`, `npm run dev`.

Fontes Baloo 2 e Titan One (licença OFL, em `public/fonts/OFL.txt` e `OFL-titan-one.txt`) e qrcode-generator (MIT, em `public/vendor`).
