# Auditoria do jogo dos gelecos

29 de dezembro de 2026. Nenhuma regra foi mudada por causa deste relatório.

**Atualização, 30 de dezembro de 2026:** a ordem passou a ir e voltar a cada rodada. Em 900 a 1.500 partidas simuladas entre
jogadores perfeitos, o último passou de 44% para 49% (2 jogadores), de 27% para 34% (3) e de 18% para 24% (4). As outras regras
novas estão no README; o texto abaixo descreve o jogo de antes.

**Decisões depois da leitura:** a regra de quem começa fica como está. Os três níveis de bot foram feitos. Os números sobre
bots daqui para baixo são do nível Fácil, o único que existia.

| Pessoa que risca tudo certo, vitórias contra bots | Fácil | Normal | Esperto |
|---|---|---|---|
| Contra 1, perguntas quase ao acaso | 82% | 57% | 20% |
| Contra 1, perguntas perfeitas | 97% | 91% | 59% |
| Contra 3, perguntas quase ao acaso | 77% | 53% | 12% |
| Contra 3, perguntas perfeitas | 93% | 82% | 34% |

São 400 partidas simuladas em cada caso. Quem esquece de riscar ganha menos do que isso.

## De onde vêm os números

- **Partidas reais: só 1 registrada** (1 pessoa contra bots, 10 rodadas, 12 minutos). É pouco para qualquer conclusão.
- **Simulações**: milhares de partidas jogadas pelo computador com as regras do jogo, de três jeitos: só bots; jogadores
  casuais, que perguntam quase ao acaso mas riscam tudo certo; e jogadores perfeitos.
- Pessoas de verdade ficam entre o bot e o casual. A simulação mostra tendências, não prevê o placar da sua sala.

## Como o jogo está hoje

| | 2 jogadores | 3 jogadores | 4 jogadores |
|---|---|---|---|
| Rodadas, só bots | 10 | 9 | 8 |
| Rodadas, casuais | 8 | 6 | 5 |
| Rodadas, perfeitos | 6 | 5 | 4 |
| Declarações erradas por partida, só bots | 0,4 | 0,5 | 0,6 |

A partida sempre termina. Entre dois bots, 36% acabam porque o outro errou e sobrou um só.

## O que está bom e deve ficar

- Só uma chance de declarar: dá tensão e pune o chute.
- Declarar a qualquer momento: quem descobre primeiro não precisa esperar a vez.
- Todos escolhem os 5 ao mesmo tempo: a preparação é rápida.
- O modo Rookie, com selo à vista de todos: ajuda quem começa sem esconder nada.
- O servidor guarda os números: nenhum aparelho recebe os da própria pessoa.

## Onde parece injusto

**1. Quem começa tem vantagem, e o último da rodada sai perdendo.** Cresce quanto melhor a mesa joga.

| Vitórias pela ordem | 1º | 2º | 3º | 4º | O justo seria |
|---|---|---|---|---|---|
| 2, só bots | 53% | 47% | | | 50% |
| 2, casuais | 52% | 48% | | | 50% |
| 2, perfeitos | 61% | 39% | | | 50% |
| 3, só bots | 36% | 34% | 30% | | 33% |
| 3, casuais | 37% | 35% | 28% | | 33% |
| 3, perfeitos | 42% | 34% | 25% | | 33% |
| 4, só bots | 24% | 28% | 25% | 23% | 25% |
| 4, casuais | 27% | 23% | 29% | 21% | 25% |
| 4, perfeitos | 35% | 23% | 25% | 17% | 25% |

As linhas de 4 casuais e 4 perfeitos usam 700 partidas e podem errar uns 3 pontos; as outras usam 1.500.

**2. Os bots são fracos contra quem risca com cuidado.** Uma pessoa perfeita ganha deles 94% a 98% das vezes; uma casual
que não esquece de riscar, 73% a 82%. Eles também só declaram na própria vez, e as pessoas, a qualquer hora.

**3. As duas dicas não valem o mesmo.** "Onde encaixa?" informa quase o dobro de "Tem pontos iguais?". Não favorece ninguém,
porque todos podem escolher, mas quem não sabe disso joga pior.

**4. Os relógios pesam mais para quem está aprendendo.** Na única partida real, antes dos tempos atuais, cada vez levou 58
segundos. Hoje são 30 para riscar e 15 para escolher. Bots não têm relógio, mas também não ganham nada com isso: jogam rápido.

## O que melhorar, em ordem de importância

1. **Compensar a ordem.** Proposta: quando alguém acerta, a rodada termina, e quem ainda não jogou nela tem uma última chance
   de declarar. Alternativa mais simples: o último da ordem começa com uma dica de graça. *Muda regra. Decisão: não fazer.*
2. **Níveis de bot**: Fácil (o de hoje), Normal e Esperto. O Esperto esquece menos e declara fora da vez. *Feito.*
3. **Tempos mais folgados para iniciantes**: já dá para mudar nas Configurações, e o treino não tem relógio. Falta ver, com
   partidas reais, se 30 segundos é o padrão certo.
4. **Mostrar o valor das dicas**: um aviso curto nas primeiras partidas, "esta costuma revelar mais". *Não muda regra.*
5. **Juntar dados reais.** Com umas 50 partidas já dá para conferir a ordem e o tempo por vez; com 200, para ajustar os bots.
