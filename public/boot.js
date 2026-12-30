// Roda antes do jogo e em qualquer navegador (por isso a sintaxe antiga): completa o que falta nos mais velhos
// e, se o jogo não conseguir abrir, mostra um aviso em vez de uma tela vazia.
(function () {
  if (!Array.prototype.at) {
    Object.defineProperty(Array.prototype, "at", { configurable: true, writable: true, value: function (i) { return this[i < 0 ? this.length + i : i]; } });
  }
  if (!window.matchMedia) window.matchMedia = function () { return { matches: false }; };
  var said = false;
  function help() {
    var app = document.getElementById("app");
    if (said || window.gelecosOk || !app) return;
    said = true;
    document.getElementById("wake").hidden = true;
    document.getElementById("start").hidden = true;
    var lang = (navigator.language || "en").slice(0, 2);
    var text = {
      pt: ["Os gelecos escorregaram e não abriram.", "Tente de novo. Se continuar, atualize o navegador ou abra no Chrome.", "Tentar de novo"],
      it: ["I gelecos sono scivolati e non si aprono.", "Riprova. Se continua, aggiorna il browser o apri con Chrome.", "Riprova"],
      es: ["Los gelecos se resbalaron y no se abren.", "Inténtalo de nuevo. Si sigue igual, actualiza el navegador o abre el juego en Chrome.", "Intentar de nuevo"]
    }[lang] || ["The gelecos slipped and could not open.", "Try again. If it keeps happening, update your browser or open it in Chrome.", "Try again"];
    app.innerHTML = '<div style="max-width:420px;margin:18vh auto;padding:24px;text-align:center;font-family:sans-serif"><h2>' + text[0] + "</h2><p>" + text[1] + '</p><button id="again" style="font-size:18px;padding:12px 20px">' + text[2] + "</button></div>";
    document.getElementById("again").onclick = function () { location.reload(); };
  }
  // Erro de sintaxe ou de arquivo que não chegou: o jogo nunca vai avisar que abriu.
  window.addEventListener("error", function () { setTimeout(help, 1500); }, true);
  setTimeout(help, 20000);
})();
