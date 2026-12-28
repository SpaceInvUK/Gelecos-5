// Idiomas do jogo. Cada aparelho usa o seu, mesmo com todos na mesma sala.
export const NAME = "Gelecos"; // igual em todos os idiomas
const pt = {
  title: "Gelecos: descubra os seus 5 números", yourTurnTitle: "🟢 Sua vez! · Gelecos", langLabel: "Idioma",
  colors: ["verde", "rosa", "azul", "vermelho", "laranja"],
  dots: (n) => `${n} ${n > 1 ? "pontinhos" : "pontinho"}`,
  jellyBack: (c, n, d) => `Geleco ${c}, número ${n}, ${d}`, jellyFront: (c) => `Geleco ${c}, número escondido`,
  mineLabel: (i, c) => `Seu ${i}º geleco, ${c}`,
  noConn: "A internet escorregou. Um instantinho!", rested: "A sala tirou uma soneca.", connecting: "Acordando os gelecos…", reconnecting: "Grudando de volta…", backToGame: "Bora voltar!", entering: "Entrando na geleca…",
  you: "Você", someone: "Alguém",
  lead: "Cinco gelecos escondem os seus números nas costas. Todo mundo vê. Menos você!",
  yourName: "Seu nome", namePh: "Como te chamam?", chooseAvatar: "Quem é você?", wallTitle: "Fundo do perfil", wallInfo: "Ele também decora a sua mesa, e todo mundo vê.",
  walls: ["Liso", "Bolinhas", "Listras", "Nuvens", "Estrelas", "Ondas", "Folhas", "Xadrez"], toRooms: "Bora para as salas!", enterRoom: (c) => `Entrar na sala ${c}`, edit: "Mudar perfil",
  gearTitle: "Trilha de prêmios", gearInfo: "Toda partida até o fim dá 1 gota de geleca. Vencer dá 3! Cada prêmio veste o geleco daquela cor, no seu perfil e na sua mesa.",
  nextPrize: (item, c, games, wins) => `Jogue mais <b>${games} ${games === 1 ? "partida" : "partidas"}</b> para ganhar: <b>${item}</b> para o ${c}!${games > 1 ? ` Com vitória é mais rápido: ${wins === 1 ? "basta 1" : `bastam ${wins}`}.` : ""}`,
  allPrizes: "Você ganhou TODOS os prêmios. Lenda da geleca!", record: (w, g) => `${w} ${w === 1 ? "vitória" : "vitórias"} em ${g} ${g === 1 ? "partida" : "partidas"}`, prizeAt: (g) => (g === 1 ? "falta 1 gota" : `faltam ${g} gotas`), gearNew: (i, c) => `🎁 Prêmio novo: ${i} para o ${c}! Já está vestido.`, drops: (n) => `+${n} ${n === 1 ? "gota" : "gotas"} de geleca`,
  openRooms: "Salas abertas agora", noRooms: "Nenhuma sala aberta. Crie a primeira e veja quem aparece!", seats: (n) => `${n} de 4 pessoas`, jump: "Pular dentro!", looking: "Procurando salas…",
  newRoom: "Criar uma sala", isPrivate: "Privada", privateInfo: "Só entra quem tem o código ou o QR code.", isPublic: "Pública", publicInfo: "Aparece na lista para o mundo todo.", create: "Criar sala", haveCode: "Tem um código?", roomCode: "Código da sala", join: "Entrar", how: "Como se joga?",
  codeLen: "O código tem 4 letras.",
  invite: "Chame a turma!", sendInvite: "Enviar convite", copyLink: "Copiar link", copied: "Link copiado!", sendThis: (u) => `Envie este link: ${u}`, shareText: (c) => `Vem se melecar no Gelecos! Sala ${c}`, qr: "QR code para entrar na sala",
  scan: "Aponte a câmera para o QR code ou digite o código no site. Vale do sofá ao outro lado do mundo.",
  inRoom: (n) => `Na sala: ${n}/4`, youTag: "(você)", madeRoom: "Manda na geleca", ready: "A postos!", offline: "Sumiu…", remove: "Tirar", removeWho: (p) => `Tirar ${p} da sala`,
  waitMore: "Falta gente nessa geleca…", start: "Soltar os gelecos!",
  waitHost: (p) => `${p} já vai soltar os gelecos…`,
  room: (c) => `Sala ${c}`, soundOn: "Desligar os sons", soundOff: "Ligar os sons", moves: "O que já rolou", rules: "Regras", leave: "Sair",
  others: "Outros jogadores", center: "Meio da mesa", board: "Sua prancheta", outSee: "Olha só os números que você tinha!",
  noTable: "O meio da mesa ficou vazio.",
  left: "Escapuliu", won: "Venceu!", wrong: "Chutou errado", wrongOut: "Errou e derreteu", playing: "Pensando…",
  crossed: "riscado", boxLabel: (i, c) => `Seu ${i}º geleco, ${c}: anotar um palpite`, crossSeen: "Riscar tudo que eu vejo", clear: "Limpar",
  guessOne: (c) => `Que número o ${c} esconde?`, guessNone: "Ainda não sei", cluesHere: "Dicas de lugar entram na fila. As de pontinhos grudam aqui.",
  toastWrong: (p, me) => (me ? "Ih, derreteu! Você está fora desta." : `${p} chutou errado e derreteu!`), toastLeft: (p, me) => (me ? "Você saiu da partida." : `${p} escapuliu da partida.`),
  logStart: (p) => `${p} começa!`, logReveal: (p, me, n) => `${p} virou o ${n}`,
  place: (s) => (s === 0 ? "antes do 1º geleco" : s === 5 ? "depois do 5º geleco" : `entre o ${s}º e o ${s + 1}º`),
  logPos: (p, me, by, byMe, n, place) => `${p} perguntou a ${byMe ? "você" : by} onde encaixa o ${n}: ${place}${me ? " da sua fila" : ""}!`,
  logCmp: (p, me, by, byMe, n, i, c, ans) => `${p} comparou o ${n} com o ${i}º geleco (${c}). ${byMe ? "Você" : by} respondeu: ${ans}`,
  yes: "Pontinhos iguais!", no: "Pontinhos diferentes!",
  logWrong: (p, me, nums, w) => `${p} gritou ${nums} e ${w("errou")}!`, logSkip: (p, me) => `A vez de ${me ? "<b>você</b>" : p} foi pulada.`, logWin: (p) => `${p} venceu!`, ended: "Fim de jogo.",
  again: "Mais uma!", noMore: "<b>Acabaram os gelecos!</b> Agora é só cabeça: descubra e declare.", turnOf: (p) => `Vez de ${p}`, skip: "Pular a vez (sem conexão)",
  yourTurn: "Sua vez!", pickNow: "Chamar os gelecos!", seeBoard: "Espiar a mesa antes", revealLabel: (c, q) => `Pegar um ${c}, há ${q}`,
  crowdSay: ["Cutuca um! Qual número ele esconde?", "Eles estão se tremendo de medo…", "Vai no instinto: qual te chamou?", "Psiu! Aquele ali te olhou torto.", "Pega um antes que ele escorregue!"],
  pickClue: "Escolha um geleco para a dica!", askTo: "Quem responde?", askWith: (n, to) => `O ${n} vai te ajudar! Quem responde: ${to}`,
  sameAs: (n) => `Comparar os pontinhos do ${n} com qual dos seus?`, cmpLabel: (i, c) => `Comparar com o seu ${i}º, ${c}`, back: "Voltar",
  pos: "Onde encaixa?", posSub: "o lugar dele na sua fila", cmp: "Tem pontos iguais?", cmpSub: "iguais aos de um dos seus", shout: "Já sei",
  close: "Fechar", cancel: "Cancelar",
  guessTitle: "Hora da verdade!", guessWarn: "Diga os seus 5 números. É <b>uma chance só</b>: errou um, derreteu.", guessLabel: (i, c) => `${i}º número, ${c}`, declare: "É isso, declarar!", think: "Pensar mais",
  allFive: "Faltou número! Preencha os cinco.", growing: "Os números têm que crescer da esquerda para a direita.",
  youWon: "VOCÊ VENCEU!", youLost: "Foi por uma gosma!", exact: "Acertou os cinco na mosca:", last: "Todo mundo derreteu, só sobrou um! Os números eram:", seeTable: "Ver a mesa",
  comeBack: "Caiu? Abra o mesmo link neste aparelho e o seu lugar continua grudado aqui.",
  leaveGame: "Escapulir da partida? Não dá para voltar, e ela não conta para os prêmios.", leaveRoom: "Sair da sala?", wipe: "Limpar a prancheta inteira?",
  menu: "Menu",
  rookie: "Modo Rookie", rookieInfo: "O computador risca por você o que já dá para eliminar. Os outros veem o selo Rookie.", rookieLocked: "O selo fica até o fim da partida.", rookieBoard: "Rookie: o que está sombreado o computador já eliminou.", autoOut: "eliminado pelo computador",
  tutorial: "Tutorial", next: "Próximo", prev: "Voltar", letsGo: "Bora jogar!", skipTut: "Pular", dontShow: "Não mostrar de novo", stepOf: (a, b) => `${a} de ${b}`,
  tut: [["Eles escondem o seu segredo", "Pegue 5 gelecos da multidão, um de cada cor. Eles fazem fila do menor para o maior e olham para você, e o número fica nas costas: só os outros veem."], ["Sua vez? Cutuque um!", "A multidão invade a tela. Toque num geleco: ele vira, mostra o número e pula para o meio da mesa."], ["Agora, a dica", "Escolha um do meio. Ele conta <b>onde encaixa</b> na sua fila ou se <b>tem pontinhos iguais</b> aos de um dos seus."], ["Risque, pense, grite!", "Risque na prancheta o que não pode ser seu. Descobriu os 5? Toque em <b>Já sei</b>, lá no canto. É uma chance só!"]],
  help: (grid) => `<h2>Como se joga</h2>
    <p><b>Missão:</b> descobrir os seus 5 números antes de todo mundo.</p>
    <h3>Os gelecos</h3><p>São 60, de 1 a 60, em 5 cores, com 1 a 3 pontinhos nas costas. Uma roleta sorteia quem pega as 5 do meio. Depois cada pessoa pega as suas, uma de cada cor, em 30 segundos, e elas ficam do menor para o maior. Outra roleta diz quem começa. Todos veem os seus números, menos você.</p>${grid}
    <h3>Na sua vez</h3><ol><li><b>Cutuque</b> um geleco da multidão, da cor que quiser. Aperte o botão do “Sua vez!” e escolha: são 15 segundos no total. Se o tempo acabar antes do botão, você perde a vez; se acabar durante a escolha, o computador pega por você. Ele vai para o meio da mesa, que fica com 6.</li>
    <li><b>Peça uma dica</b> a alguém ao seu lado, com um dos 6:<br><b>Onde encaixa?</b> O lugar desse número na sua fila.<br><b>Tem pontos iguais?</b> Se ele tem a mesma quantidade de pontinhos que um dos seus.</li></ol>
    <p>O geleco usado entra na sua fila, bem no lugar onde encaixa, ou gruda embaixo do seu, com = ou ≠ nos pontinhos. A resposta é sempre certa, porque quem confere é o jogo.</p>
    <h3>Já sei</h3><p>A qualquer momento, mesmo fora da sua vez, declare os 5 números. Acertou tudo, venceu! Errou um, derreteu, e os outros continuam. Se só uma pessoa sobrar sem errar, ela vence.</p>
    <h3>Prancheta</h3><p>Toque nos números para riscar os que não podem ser seus, e toque num dos seus gelecos para anotar um palpite. Cada número existe uma vez só: tudo o que está à vista pode ser riscado.</p>`,
  botsTitle: "Falta gente? Chama os bots!", botsNone: "Só gente", botsTotal: (n) => `Mesa de ${n}`, botsInfo: "Eles completam a mesa e cedem o lugar quando chega alguém. São espertinhos, mas também se enrolam.", botReady: "Bip bop. Pronto!",
  medals: {
    brain: ["Cérebro de Ouro", (n) => `Desvendou tudo em ${n} ${n === 1 ? "rodada" : "rodadas"}`], pen: ["Furacão da Canetinha", (n) => `${n} ${n === 1 ? "número eliminado" : "números eliminados"} na prancheta`],
    pos: ["GPS de Geleca", (n) => `Perguntou ${n}x onde encaixa`], cmp: ["Detetive dos Pontinhos", (n) => `Investigou pontinhos ${n}x`], near: ["Por um Fio de Gosma", (n) => `Acertou ${n} de 5 e derreteu`],
    fast: ["Raio Gelatinoso", (t) => `Média de ${t} por jogada`], slow: ["Filósofo da Gosma", (t) => `Meditou ${t} numa jogada só`], fan: [(c) => `Fã nº 1 do ${c}`, (n) => `Cutucou ${n} dessa cor`],
  },
  st: { time: "de partida", rounds: (n) => (n === 1 ? "rodada" : "rodadas"), turns: (n) => (n === 1 ? "jogada" : "jogadas"), medals: "Medalhas da partida", each: "Dossiê de cada um", real: "Eram estes", guess: "Chutou", got: "Cutucou", pos: "posição", cmp: "pontinhos", x: "riscos", avg: "por jogada" },
  wheelMiddle: "Quem escolhe as 5 do meio?", wheelStart: "Quem começa a partida?", wheelMiddleWho: (p, me) => (me ? "<b>Você</b> escolhe as 5 do meio!" : `<b>${p}</b> escolhe as 5 do meio!`),
  draftMiddle: "As 5 do meio!", draftMiddleSay: ["Pegue um de cada cor para a mesa!", "Eles vão para o meio, à vista de todos."], draftOwn: "Escolha os seus!", draftOwnSay: ["Um de cada cor. O número é segredo!", "Pega quem piscar para você!", "Eles entram em ordem na sua fila."],
  pickingMiddle: (p, me) => (me ? "Escolha as 5 peças do meio!" : `${p} está escolhendo as 5 do meio…`), waitingFor: (p) => `Os seus já estão na fila! Falta: ${p}`, soonHere: "As 5 peças do meio chegam já, já.",
  logAuto: (p, me, n) => `O tempo escorregou! O computador virou o ${n} por ${me ? "<b>você</b>" : p}`,
  nobody: "Tela vazia? Modo simples", simpleOn: "Ligar o modo simples (sem 3D)", simpleOff: "Voltar ao 3D", simpleNow: "Modo simples ligado: mais leve, mesmo jogo.", simpleGone: "3D de volta!",
  popSay: "Os gelecos estão esperando. Vai lá escolher um!", popLate: "O relógio já está correndo. Se zerar, você perde a vez.", logLate: (p, me) => (me ? "Tempo esgotado! <b>Você</b> perdeu a vez." : `Tempo esgotado! ${p} perdeu a vez.`), tapMine: "Toque nele, na sua prancheta!", spot: "Vaga do próximo geleco", freeSeat: "Lugar livre",
  err: {
    hostBots: "Só quem criou a sala chama os bots.",
    name: "Todo geleco tem nome. Qual é o seu?", started: "Essa partida já começou. Tente a próxima!", full: "Sala lotada: já tem 4 pessoas.", already: "A partida já começou.",
    hostStarts: "Quem criou a sala é que solta os gelecos.", need2: "Precisa de pelo menos 2 pessoas.", noGame: "Não há partida rolando.", notTurn: "Calma, ainda não é a sua vez!", notNow: "Isso não vale agora.",
    noColor: "Os gelecos dessa cor acabaram.", pickTable: "Escolha um geleco do meio da mesa.", pickNeighbor: "Peça a dica a alguém ao seu lado.", pickOwn: "Escolha um dos seus gelecos.",
    usedChance: "Você já gastou a sua chance.", fill5: "Preencha os 5 números.", ascending: "Os números têm que estar em ordem crescente.", cantKick: "Não dá para tirar essa pessoa.", goneAlready: "Essa pessoa já saiu.",
    connected: "Essa pessoa ainda está conectada.", notOver: "A partida ainda não acabou.", notInRoom: "Você não está mais nesta sala.",
    badAction: "Ação desconhecida.", badToken: "Identificação inválida. Recarregue a página.", noRoom: "Essa sala não existe mais. Confira o código.", joinFirst: "Entre em uma sala primeiro.", server: "O servidor escorregou na geleca. Tente de novo.",
  },
};

const it = {
  title: "Gelecos: scopri i tuoi 5 numeri", yourTurnTitle: "🟢 Tocca a te! · Gelecos", langLabel: "Lingua",
  colors: ["verde", "rosa", "azzurro", "rosso", "arancione"],
  dots: (n) => `${n} ${n > 1 ? "puntini" : "puntino"}`,
  jellyBack: (c, n, d) => `Geleco ${c}, numero ${n}, ${d}`, jellyFront: (c) => `Geleco ${c}, numero nascosto`,
  mineLabel: (i, c) => `Il tuo ${i}º geleco, ${c}`,
  noConn: "Internet è scivolato. Un attimo!", rested: "La stanza ha fatto un pisolino.", connecting: "Sveglio i gelecos…", reconnecting: "Mi riattacco…", backToGame: "Torniamo!", entering: "Entro nella gelatina…",
  you: "Tu", someone: "Qualcuno",
  lead: "Cinque gelecos nascondono i tuoi numeri sulla schiena. Li vedono tutti. Tranne te!",
  yourName: "Il tuo nome", namePh: "Come ti chiami?", chooseAvatar: "Chi sei?", wallTitle: "Sfondo del profilo", wallInfo: "Decora anche il tuo tavolo, e lo vedono tutti.",
  walls: ["Liscio", "Pallini", "Righe", "Nuvole", "Stelle", "Onde", "Foglie", "Scacchi"], toRooms: "Ci sono, andiamo!", enterRoom: (c) => `Entra nella stanza ${c}`, edit: "Cambia profilo",
  gearTitle: "La strada dei premi", gearInfo: "Ogni partita finita dà 1 goccia di gelatina. Vincere ne dà 3! Ogni premio veste il geleco di quel colore, nel profilo e sul tuo tavolo.",
  nextPrize: (item, c, games, wins) => `Gioca ancora <b>${games} ${games === 1 ? "partita" : "partite"}</b> e vinci: <b>${item}</b> per il ${c}!${games > 1 ? ` Vincendo fai prima: ${wins === 1 ? "ne basta 1" : `ne bastano ${wins}`}.` : ""}`,
  allPrizes: "Hai vinto TUTTI i premi. Leggenda della gelatina!", record: (w, g) => `${w} ${w === 1 ? "vittoria" : "vittorie"} in ${g} ${g === 1 ? "partita" : "partite"}`, prizeAt: (g) => (g === 1 ? "manca 1 goccia" : `mancano ${g} gocce`), gearNew: (i, c) => `🎁 Nuovo premio: ${i} per il ${c}! Già addosso.`, drops: (n) => `+${n} ${n === 1 ? "goccia" : "gocce"} di gelatina`,
  openRooms: "Stanze aperte ora", noRooms: "Nessuna stanza aperta. Crea la prima e vedi chi arriva!", seats: (n) => `${n} persone su 4`, jump: "Salta dentro!", looking: "Cerco le stanze…",
  newRoom: "Crea una stanza", isPrivate: "Privata", privateInfo: "Entra solo chi ha il codice o il QR code.", isPublic: "Pubblica", publicInfo: "Appare nella lista per tutto il mondo.", create: "Crea la stanza", haveCode: "Hai un codice?", roomCode: "Codice della stanza", join: "Entra", how: "Come si gioca?",
  codeLen: "Il codice ha 4 lettere.",
  invite: "Chiama gli amici!", sendInvite: "Invia l’invito", copyLink: "Copia il link", copied: "Link copiato!", sendThis: (u) => `Invia questo link: ${u}`, shareText: (c) => `Vieni a giocare a Gelecos! Stanza ${c}`, qr: "QR code per entrare nella stanza",
  scan: "Inquadra il QR code o scrivi il codice sul sito. Funziona dal divano all’altro capo del mondo.",
  inRoom: (n) => `Nella stanza: ${n}/4`, youTag: "(tu)", madeRoom: "Ha creato la stanza", ready: "Non vede l’ora", offline: "Senza linea…", remove: "Togli", removeWho: (p) => `Togli ${p} dalla stanza`,
  waitMore: "Manca qualcuno…", start: "Libera i gelecos!",
  waitHost: (p) => `${p} sta per liberare i gelecos…`,
  room: (c) => `Stanza ${c}`, soundOn: "Spegni i suoni", soundOff: "Accendi i suoni", moves: "Cos’è successo", rules: "Regole", leave: "Esci",
  others: "Altri giocatori", center: "Centro del tavolo", board: "La tua lavagnetta", outSee: "Ecco i numeri che avevi!",
  noTable: "Il centro del tavolo è vuoto.",
  left: "Ha lasciato", won: "Ha vinto!", wrong: "Ha sbagliato", wrongOut: "Errore, fuori!", playing: "Sta pensando…",
  crossed: "barrato", boxLabel: (i, c) => `Il tuo ${i}º geleco, ${c}: annota un’ipotesi`, crossSeen: "Barra tutto ciò che vedo", clear: "Cancella",
  guessOne: (c) => `Che numero nasconde il ${c}?`, guessNone: "Non lo so ancora", cluesHere: "Gli indizi di posto entrano nella fila. Quelli sui puntini si attaccano qui.",
  toastWrong: (p, me) => (me ? "Splash! Sei fuori da questa partita." : `${p} ha sbagliato ed è fuori!`), toastLeft: (p, me) => (me ? "Hai lasciato la partita." : `${p} ha lasciato la partita.`),
  logStart: (p, me) => (me ? "<b>Cominci tu!</b>" : `Comincia ${p}!`), logReveal: (p, me, n) => `${p} ${me ? "hai" : "ha"} girato il ${n}`,
  place: (s) => (s === 0 ? "prima del 1º geleco" : s === 5 ? "dopo il 5º geleco" : `tra il ${s}º e il ${s + 1}º`),
  logPos: (p, me, by, byMe, n, place) => `${p} ${me ? "hai" : "ha"} chiesto a ${byMe ? "te" : by} dove si incastra il ${n}: ${place}${me ? " della tua fila" : ""}!`,
  logCmp: (p, me, by, byMe, n, i, c, ans) => `${p} ${me ? "hai" : "ha"} confrontato il ${n} con il ${i}º geleco (${c}). ${byMe ? "Tu hai" : `${by} ha`} risposto: ${ans}`,
  yes: "Puntini uguali!", no: "Puntini diversi!",
  logWrong: (p, me, nums, w) => `${p} ${me ? "hai" : "ha"} gridato ${nums} e ${w(me ? "hai sbagliato" : "ha sbagliato")}!`, logSkip: (p, me) => (me ? "Il tuo turno è stato saltato." : `Il turno di ${p} è stato saltato.`), logWin: (p, me) => `${p} ${me ? "hai" : "ha"} vinto!`, ended: "Partita finita.",
  again: "Ancora una!", noMore: "<b>Gelecos finiti!</b> Ora conta solo la testa: deduci e dichiara.", turnOf: (p) => `Tocca a ${p}`, skip: "Salta il turno (senza connessione)",
  yourTurn: "Tocca a te!", pickNow: "Chiama i gelecos!", seeBoard: "Prima sbircia il tavolo", revealLabel: (c, q) => `Prendi un ${c}, ce ne sono ${q}`,
  crowdSay: ["Punzecchiane uno! Che numero nasconde?", "Stanno tremando di paura…", "Vai d’istinto: quale ti chiama?", "Psst! Quello lì ti ha guardato male.", "Prendine uno prima che scivoli via!"],
  pickClue: "Scegli un geleco per l’indizio!", askTo: "Chi risponde?", askWith: (n, to) => `Il ${n} ti aiuterà! Chi risponde: ${to}`,
  sameAs: (n) => `Con quale dei tuoi confronto i puntini del ${n}?`, cmpLabel: (i, c) => `Confronta con il tuo ${i}º, ${c}`, back: "Indietro",
  pos: "Dove si incastra?", posSub: "il suo posto nella tua fila", cmp: "Stessi puntini?", cmpSub: "come uno dei tuoi", shout: "Lo so",
  close: "Chiudi", cancel: "Annulla",
  guessTitle: "L’ora della verità!", guessWarn: "Di’ i tuoi 5 numeri. Hai <b>una sola possibilità</b>: un errore e ti sciogli.", guessLabel: (i, c) => `${i}º numero, ${c}`, declare: "Dichiaro!", think: "Ci penso ancora",
  allFive: "Manca un numero! Riempi tutti e cinque.", growing: "I numeri devono crescere da sinistra a destra.",
  youWon: "HAI VINTO!", youLost: "Per una goccia!", exact: "Cinque su cinque, perfetto:", last: "Si sono sciolti tutti tranne uno! I numeri erano:", seeTable: "Guarda il tavolo",
  comeBack: "Caduta la linea? Apri lo stesso link su questo dispositivo: il tuo posto è ancora attaccato qui.",
  leaveGame: "Sgusciare via? Non potrai rientrare, e la partita non conta per i premi.", leaveRoom: "Uscire dalla stanza?", wipe: "Cancellare tutta la lavagnetta?",
  menu: "Menu",
  rookie: "Modalità Rookie", rookieInfo: "Il computer barra per te ciò che si può già escludere. Gli altri vedono il distintivo Rookie.", rookieLocked: "Il distintivo resta fino alla fine della partita.", rookieBoard: "Rookie: le caselle ombreggiate le ha già escluse il computer.", autoOut: "escluso dal computer",
  tutorial: "Tutorial", next: "Avanti", prev: "Indietro", letsGo: "Si gioca!", skipTut: "Salta", dontShow: "Non mostrare più", stepOf: (a, b) => `${a} di ${b}`,
  tut: [["Nascondono il tuo segreto", "Prendi 5 gelecos dalla folla, uno per colore. Si mettono in fila dal più piccolo al più grande, guardano verso di te e il numero è sulla schiena: lo vedono solo gli altri."], ["Tocca a te? Punzecchiane uno!", "La folla invade lo schermo. Tocca un geleco: si gira, mostra il numero e salta al centro del tavolo."], ["Ora l’indizio", "Scegline uno al centro. Ti dice <b>dove si incastra</b> nella tua fila o se ha <b>gli stessi puntini</b> di uno dei tuoi."], ["Barra, pensa, grida!", "Barra sulla lavagnetta ciò che non può essere tuo. Sai tutti e 5? Tocca <b>Lo so</b>, nell’angolo. Hai una sola possibilità!"]],
  help: (grid) => `<h2>Come si gioca</h2>
    <p><b>Missione:</b> scoprire i tuoi 5 numeri prima di tutti.</p>
    <h3>I gelecos</h3><p>Sono 60, da 1 a 60, in 5 colori, con 1, 2 o 3 puntini sulla schiena. Una ruota sorteggia chi prende i 5 del centro. Poi ognuno prende i suoi, uno per colore, in 30 secondi, e si dispongono dal più piccolo al più grande. Un’altra ruota dice chi comincia. Tutti vedono i tuoi numeri, tranne te.</p>${grid}
    <h3>Nel tuo turno</h3><ol><li><b>Punzecchia</b> un geleco della folla, del colore che vuoi. Premi il pulsante di “Tocca a te!” e scegli: hai 15 secondi in tutto. Se il tempo finisce prima del pulsante, perdi il turno; se finisce mentre scegli, sceglie il computer. Va al centro del tavolo, che arriva a 6.</li>
    <li><b>Chiedi un indizio</b> a chi ti sta accanto, con uno dei 6:<br><b>Dove si incastra?</b> Il posto di quel numero nella tua fila.<br><b>Stessi puntini?</b> Se ha tanti puntini quanti uno dei tuoi.</li></ol>
    <p>Il geleco usato entra nella tua fila, proprio dove si incastra, o si attacca sotto il tuo, con = o ≠ sui puntini. La risposta è sempre giusta, perché la controlla il gioco.</p>
    <h3>Lo so</h3><p>In qualsiasi momento, anche fuori dal tuo turno, dichiara i 5 numeri. Tutti giusti: hai vinto! Un errore: ti sciogli, e gli altri continuano. Se resta una sola persona senza errori, vince lei.</p>
    <h3>Lavagnetta</h3><p>Tocca i numeri per barrare quelli che non possono essere tuoi, e tocca uno dei tuoi gelecos per annotare un’ipotesi. Ogni numero esiste una volta sola: tutto ciò che vedi si può barrare.</p>`,
  botsTitle: "Manca gente? Chiama i bot!", botsNone: "Solo persone", botsTotal: (n) => `Tavolo da ${n}`, botsInfo: "Completano il tavolo e cedono il posto quando arriva qualcuno. Sono furbetti, ma ogni tanto si impappinano.", botReady: "Bip bop. Pronto!",
  medals: {
    brain: ["Cervello d’Oro", (n) => `Ha scoperto tutto in ${n} ${n === 1 ? "giro" : "giri"}`], pen: ["Uragano di Pennarello", (n) => `${n} ${n === 1 ? "numero eliminato" : "numeri eliminati"} sulla lavagnetta`],
    pos: ["GPS di Gelatina", (n) => `Ha chiesto ${n} volte dove si incastra`], cmp: ["Detective dei Puntini", (n) => `Ha indagato sui puntini ${n} volte`], near: ["Per un Filo di Slime", (n) => `Ne ha indovinati ${n} su 5, poi splash`],
    fast: ["Fulmine Gelatinoso", (t) => `Media di ${t} a mossa`], slow: ["Filosofo dello Slime", (t) => `Ha meditato ${t} in una sola mossa`], fan: [(c) => `Fan n. 1 del ${c}`, (n) => `Ne ha punzecchiati ${n} di quel colore`],
  },
  st: { time: "di partita", rounds: (n) => (n === 1 ? "giro" : "giri"), turns: (n) => (n === 1 ? "mossa" : "mosse"), medals: "Medaglie della partita", each: "Il dossier di ognuno", real: "Erano questi", guess: "Ha detto", got: "Ha pescato", pos: "posizione", cmp: "puntini", x: "cancellati", avg: "a mossa" },
  wheelMiddle: "Chi sceglie i 5 del centro?", wheelStart: "Chi comincia la partita?", wheelMiddleWho: (p, me) => (me ? "<b>Tu</b> scegli i 5 del centro!" : `<b>${p}</b> sceglie i 5 del centro!`),
  draftMiddle: "I 5 del centro!", draftMiddleSay: ["Prendine uno per colore per il tavolo!", "Vanno al centro, visibili a tutti."], draftOwn: "Scegli i tuoi!", draftOwnSay: ["Uno per colore. Il numero è segreto!", "Prendi chi ti fa l’occhiolino!", "Entrano in ordine nella tua fila."],
  pickingMiddle: (p, me) => (me ? "Scegli i 5 pezzi del centro!" : `${p} sta scegliendo i 5 del centro…`), waitingFor: (p) => `I tuoi sono già in fila! Manca: ${p}`, soonHere: "I 5 pezzi del centro stanno arrivando.",
  logAuto: (p, me, n) => `Il tempo è scivolato via! Il computer ha girato il ${n} per ${me ? "<b>te</b>" : p}`,
  nobody: "Schermo vuoto? Modalità semplice", simpleOn: "Attiva la modalità semplice (senza 3D)", simpleOff: "Torna al 3D", simpleNow: "Modalità semplice attiva: più leggera, stesso gioco.", simpleGone: "Il 3D è tornato!",
  popSay: "I gelecos ti aspettano. Vai a sceglierne uno!", popLate: "Il tempo sta già scorrendo. Se finisce, perdi il turno.", logLate: (p, me) => (me ? "Tempo scaduto! <b>Hai</b> perso il turno." : `Tempo scaduto! ${p} ha perso il turno.`), tapMine: "Toccalo sulla tua lavagnetta!", spot: "Posto del prossimo geleco", freeSeat: "Posto libero",
  err: {
    hostBots: "Solo chi ha creato la stanza chiama i bot.",
    name: "Ogni geleco ha un nome. Il tuo?", started: "Questa partita è già iniziata. Prova la prossima!", full: "Stanza piena: ci sono già 4 persone.", already: "La partita è già iniziata.",
    hostStarts: "I gelecos li libera chi ha creato la stanza.", need2: "Servono almeno 2 persone.", noGame: "Non c’è nessuna partita in corso.", notTurn: "Calma, non tocca ancora a te!", notNow: "Ora non si può.",
    noColor: "I gelecos di questo colore sono finiti.", pickTable: "Scegli un geleco al centro del tavolo.", pickNeighbor: "Chiedi l’indizio a chi ti sta accanto.", pickOwn: "Scegli uno dei tuoi gelecos.",
    usedChance: "Hai già usato la tua possibilità.", fill5: "Riempi i 5 numeri.", ascending: "I numeri devono essere in ordine crescente.", cantKick: "Non puoi togliere questa persona.", goneAlready: "Questa persona è già uscita.",
    connected: "Questa persona è ancora connessa.", notOver: "La partita non è ancora finita.", notInRoom: "Non sei più in questa stanza.",
    badAction: "Azione sconosciuta.", badToken: "Identificazione non valida. Ricarica la pagina.", noRoom: "Questa stanza non esiste più. Controlla il codice.", joinFirst: "Prima entra in una stanza.", server: "Il server è scivolato sulla gelatina. Riprova.",
  },
};

const nth = (i) => `${i}${["th", "st", "nd", "rd"][i] ?? "th"}`;
const en = {
  title: "Gelecos: crack your 5 numbers", yourTurnTitle: "🟢 Your turn! · Gelecos", langLabel: "Language",
  colors: ["green", "pink", "blue", "red", "orange"],
  dots: (n) => `${n} ${n > 1 ? "dots" : "dot"}`,
  jellyBack: (c, n, d) => `${c} geleco, number ${n}, ${d}`, jellyFront: (c) => `${c} geleco, hidden number`,
  mineLabel: (i, c) => `Your ${nth(i)} geleco, ${c}`,
  noConn: "The internet slipped. Hang on!", rested: "The room took a little nap.", connecting: "Waking up the gelecos…", reconnecting: "Sticking back on…", backToGame: "Back we go!", entering: "Squishing in…",
  you: "You", someone: "Someone",
  lead: "Five gelecos are hiding your numbers on their backs. Everyone can see them. Except you!",
  yourName: "Your name", namePh: "What do they call you?", chooseAvatar: "Who are you?", wallTitle: "Profile background", wallInfo: "It decorates your table too, for everyone to see.",
  walls: ["Plain", "Dots", "Stripes", "Clouds", "Stars", "Waves", "Leaves", "Checks"], toRooms: "I’m ready, let’s go!", enterRoom: (c) => `Join room ${c}`, edit: "Edit profile",
  gearTitle: "Prize trail", gearInfo: "Every finished game earns 1 slime drop. Winning earns 3! Each prize dresses the geleco of that colour, on your profile and on your table.",
  nextPrize: (item, c, games, wins) => `Play <b>${games} more ${games === 1 ? "game" : "games"}</b> to get: <b>${item}</b> for ${c}!${games > 1 ? ` Winning is faster: ${wins} ${wins === 1 ? "win does" : "wins do"} it.` : ""}`,
  allPrizes: "You’ve won EVERY prize. Slime legend!", record: (w, g) => `${w} ${w === 1 ? "win" : "wins"} in ${g} ${g === 1 ? "game" : "games"}`, prizeAt: (g) => `${g} ${g === 1 ? "drop" : "drops"} to go`, gearNew: (i, c) => `🎁 New prize: ${i} for ${c}! Already on.`, drops: (n) => `+${n} slime ${n === 1 ? "drop" : "drops"}`,
  openRooms: "Rooms open right now", noRooms: "No open rooms. Start the first one and see who drops in!", seats: (n) => `${n} of 4 players`, jump: "Jump in!", looking: "Looking for rooms…",
  newRoom: "Create a room", isPrivate: "Private", privateInfo: "Only people with the code or QR code can join.", isPublic: "Public", publicInfo: "Shows up in the list for the whole world.", create: "Create room", haveCode: "Got a code?", roomCode: "Room code", join: "Join", how: "How to play",
  codeLen: "The code has 4 letters.",
  invite: "Call your friends!", sendInvite: "Send invite", copyLink: "Copy link", copied: "Link copied!", sendThis: (u) => `Send this link: ${u}`, shareText: (c) => `Come and get slimy in Gelecos! Room ${c}`, qr: "QR code to join the room",
  scan: "Point your camera at the QR code or type the code on the site. Works from the sofa or across the world.",
  inRoom: (n) => `In the room: ${n}/4`, youTag: "(you)", madeRoom: "Room boss", ready: "Ready to wobble", offline: "Vanished…", remove: "Remove", removeWho: (p) => `Remove ${p} from the room`,
  waitMore: "Waiting for more slime…", start: "Release the gelecos!",
  waitHost: (p) => `${p} is about to release the gelecos…`,
  room: (c) => `Room ${c}`, soundOn: "Turn sounds off", soundOff: "Turn sounds on", moves: "What just happened", rules: "Rules", leave: "Leave",
  others: "Other players", center: "Middle of the table", board: "Your board", outSee: "So those were your numbers!",
  noTable: "The middle of the table is empty.",
  left: "Slipped away", won: "Winner!", wrong: "Wrong guess", wrongOut: "Wrong guess, melted", playing: "Thinking…",
  crossed: "crossed out", boxLabel: (i, c) => `Your ${nth(i)} geleco, ${c}: note a guess`, crossSeen: "Cross out all I can see", clear: "Clear",
  guessOne: (c) => `What number is ${c} hiding?`, guessNone: "No idea yet", cluesHere: "Position clues join the row. Dot clues stick here.",
  toastWrong: (p, me) => (me ? "Splat! You melted. You’re out of this one." : `${p} guessed wrong and melted!`), toastLeft: (p, me) => (me ? "You left the game." : `${p} slipped away.`),
  logStart: (p, me) => `${p} ${me ? "go" : "goes"} first!`, logReveal: (p, me, n) => `${p} flipped ${n}`,
  place: (s) => (s === 0 ? "before the 1st geleco" : s === 5 ? "after the 5th geleco" : `between the ${nth(s)} and ${nth(s + 1)}`),
  logPos: (p, me, by, byMe, n, place) => `${p} asked ${byMe ? "you" : by} where ${n} fits: ${place}${me ? " in your row" : ""}!`,
  logCmp: (p, me, by, byMe, n, i, c, ans) => `${p} matched ${n} against the ${nth(i)} geleco (${c}). ${byMe ? "You" : by} said: ${ans}`,
  yes: "Same dots!", no: "Different dots!",
  logWrong: (p, me, nums, w) => `${p} shouted ${nums} and ${w(me ? "were wrong" : "was wrong")}!`, logSkip: (p, me) => (me ? "Your turn was skipped." : `${p}’s turn was skipped.`), logWin: (p) => `${p} won!`, ended: "Game over.",
  again: "One more!", noMore: "<b>No gelecos left!</b> It’s all brainpower now: work it out and declare.", turnOf: (p) => `${p}’s turn`, skip: "Skip turn (offline)",
  yourTurn: "Your turn!", pickNow: "Call the gelecos!", seeBoard: "Peek at the table first", revealLabel: (c, q) => `Grab a ${c} one, there are ${q}`,
  crowdSay: ["Poke one! What number is it hiding?", "They’re shaking in their slime…", "Trust your gut: who’s calling you?", "Psst! That one gave you a look.", "Grab one before it slips away!"],
  pickClue: "Choose one geleco for a clue!", askTo: "Who answers?", askWith: (n, to) => `${n} is here to help! Who answers: ${to}`,
  sameAs: (n) => `Match the dots on ${n} with which of yours?`, cmpLabel: (i, c) => `Compare with your ${nth(i)}, ${c}`, back: "Back",
  pos: "Where does it fit?", posSub: "its spot in your row", cmp: "Same dots?", cmpSub: "as one of yours", shout: "I know",
  close: "Close", cancel: "Cancel",
  guessTitle: "Moment of truth!", guessWarn: "Call your 5 numbers. You get <b>one shot</b>: one mistake and you melt.", guessLabel: (i, c) => `${nth(i)} number, ${c}`, declare: "That’s it, declare!", think: "Keep thinking",
  allFive: "One’s missing! Fill in all five.", growing: "The numbers must go up from left to right.",
  youWon: "YOU WON!", youLost: "So close, so slimy!", exact: "Five out of five, spot on:", last: "Everyone melted but one! The numbers were:", seeTable: "See the table",
  comeBack: "Dropped out? Open the same link on this device. Your seat is still stuck here.",
  leaveGame: "Slip away from the game? You can’t come back, and it won’t count towards prizes.", leaveRoom: "Leave the room?", wipe: "Clear the whole board?",
  menu: "Menu",
  rookie: "Rookie mode", rookieInfo: "The computer crosses out what can already be ruled out. Other players see a Rookie badge.", rookieLocked: "The badge stays until the end of the game.", rookieBoard: "Rookie: the computer has already ruled out the shaded squares.", autoOut: "ruled out by the computer",
  tutorial: "Tutorial", next: "Next", prev: "Back", letsGo: "Let’s play!", skipTut: "Skip", dontShow: "Don’t show again", stepOf: (a, b) => `${a} of ${b}`,
  tut: [["They’re hiding your secret", "Grab 5 gelecos from the crowd, one of each colour. They line up smallest to largest and face you, with the number on their back: only the others can see it."], ["Your turn? Poke one!", "The crowd takes over the screen. Tap a geleco: it spins, shows its number and jumps to the middle of the table."], ["Now, the clue", "Choose one from the middle. It tells you <b>where it fits</b> in your row, or whether it has the <b>same dots</b> as one of yours."], ["Cross out, think, shout!", "On your board, cross out what can’t be yours. Cracked all 5? Tap <b>I know</b> up in the corner. You only get one shot!"]],
  help: (grid) => `<h2>How to play</h2>
    <p><b>Mission:</b> crack your 5 numbers before anyone else.</p>
    <h3>The gelecos</h3><p>There are 60, numbered 1 to 60, in 5 colours, with 1 to 3 dots on their backs. A wheel draws who picks the middle 5. Then everyone picks their own, one of each colour, in 30 seconds, and they line up smallest to largest. Another wheel says who goes first. Everyone sees your numbers, except you.</p>${grid}
    <h3>On your turn</h3><ol><li><b>Poke</b> a geleco in the crowd, in any colour. Press the “Your turn!” button and choose: you have 15 seconds in total. If time runs out before you press it, you lose your turn; if it runs out while you’re choosing, the computer picks for you. It joins the middle of the table, making 6.</li>
    <li><b>Ask for a clue</b> from a player next to you, using one of the 6:<br><b>Where does it fit?</b> That number’s spot in your row.<br><b>Same dots?</b> Whether it has as many dots as one of yours.</li></ol>
    <p>The geleco you used joins your row right where it fits, or sticks under yours with = or ≠ on the dots. Answers are always right, because the game checks them.</p>
    <h3>I know</h3><p>At any time, even when it isn’t your turn, declare your 5 numbers. All correct and you win! One mistake and you melt, while the others play on. If only one player is left without a mistake, that player wins.</p>
    <h3>Board</h3><p>Tap numbers to cross out the ones that can’t be yours, and tap one of your gelecos to note a guess. Each number exists only once, so anything you can see can be crossed out.</p>`,
  botsTitle: "Short on friends? Call the bots!", botsNone: "People only", botsTotal: (n) => `Table of ${n}`, botsInfo: "They fill the table and give up their seat when someone joins. Clever-ish, but they mess up too.", botReady: "Beep boop. Ready!",
  medals: {
    brain: ["Golden Brain", (n) => `Cracked it in ${n} ${n === 1 ? "round" : "rounds"}`], pen: ["Marker Hurricane", (n) => `${n} ${n === 1 ? "number" : "numbers"} wiped off the board`],
    pos: ["Slime GPS", (n) => `Asked where it fits ${n}x`], cmp: ["Dot Detective", (n) => `Investigated dots ${n}x`], near: ["Hanging by a Slime", (n) => `Got ${n} out of 5, then melted`],
    fast: ["Jelly Lightning", (t) => `${t} per move on average`], slow: ["Slime Philosopher", (t) => `Pondered ${t} over a single move`], fan: [(c) => `Number 1 ${c} fan`, (n) => `Poked ${n} of that colour`],
  },
  st: { time: "of play", rounds: (n) => (n === 1 ? "round" : "rounds"), turns: (n) => (n === 1 ? "move" : "moves"), medals: "Match medals", each: "Everyone’s file", real: "The real ones", guess: "Guessed", got: "Poked", pos: "position", cmp: "dots", x: "crossed", avg: "per move" },
  wheelMiddle: "Who picks the middle 5?", wheelStart: "Who goes first?", wheelMiddleWho: (p, me) => (me ? "<b>You</b> pick the middle 5!" : `<b>${p}</b> picks the middle 5!`),
  draftMiddle: "The middle 5!", draftMiddleSay: ["Grab one of each colour for the table!", "They go to the middle for all to see."], draftOwn: "Pick your five!", draftOwnSay: ["One of each colour. The number stays secret!", "Grab whoever winks at you!", "They line up in order on your board."],
  pickingMiddle: (p, me) => (me ? "Pick the 5 middle pieces!" : `${p} is picking the middle 5…`), waitingFor: (p) => `Yours are lined up! Still picking: ${p}`, soonHere: "The 5 middle pieces are on their way.",
  logAuto: (p, me, n) => `Time slipped away! The computer flipped ${n} for ${me ? "<b>you</b>" : p}`,
  nobody: "Blank screen? Simple mode", simpleOn: "Turn on simple mode (no 3D)", simpleOff: "Back to 3D", simpleNow: "Simple mode is on: lighter, same game.", simpleGone: "3D is back!",
  popSay: "The gelecos are waiting. Go and pick one!", popLate: "The clock is already ticking. If it runs out, you lose your turn.", logLate: (p, me) => (me ? "Time’s up! <b>You</b> lost your turn." : `Time’s up! ${p} lost their turn.`), tapMine: "Tap it on your board!", spot: "Next geleco’s spot", freeSeat: "Free seat",
  err: {
    hostBots: "Only the room’s creator can call the bots.",
    name: "Every geleco has a name. What’s yours?", started: "This game has already started. Catch the next one!", full: "Room full: there are already 4 players.", already: "The game has already started.",
    hostStarts: "Whoever created the room releases the gelecos.", need2: "You need at least 2 players.", noGame: "There’s no game on.", notTurn: "Easy! It isn’t your turn yet.", notNow: "You can’t do that right now.",
    noColor: "No gelecos of that colour left.", pickTable: "Choose a geleco from the middle of the table.", pickNeighbor: "Ask a player next to you.", pickOwn: "Choose one of your gelecos.",
    usedChance: "You’ve already used your shot.", fill5: "Fill in the 5 numbers.", ascending: "The numbers must be in ascending order.", cantKick: "You can’t remove that player.", goneAlready: "That player has already left.",
    connected: "That player is still connected.", notOver: "The game isn’t over yet.", notInRoom: "You are no longer in this room.",
    badAction: "Unknown action.", badToken: "Invalid identification. Reload the page.", noRoom: "That room is gone. Check the code.", joinFirst: "Join a room first.", server: "The server slipped on some slime. Try again.",
  },
};

export const LANGS = { pt, it, en };
export const LANG_NAMES = { pt: "Português", it: "Italiano", en: "English" };

/** Primeiro idioma do aparelho que o jogo fala; se nenhum, inglês. */
export function detect(prefs = navigator.languages?.length ? navigator.languages : [navigator.language]) {
  for (const pref of prefs) {
    const base = String(pref).toLowerCase().split(/[-_]/)[0];
    if (Object.prototype.hasOwnProperty.call(LANGS, base)) return base;
  }
  return "en";
}

export let T = en;
export function use(lang) { T = LANGS[lang] ?? en; }
