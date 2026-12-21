// Funções comuns dos apps simples da ZinidTech (v1). Copie para o app junto com zt-apps.css.
// Sem dependências: dados no aparelho (localStorage), avisos com desfazer, exportar e importar.
(function () {
  "use strict";

  // App Android: o Capacitor serve a página em https://localhost. A CSP da página pode bloquear a ponte
  // JavaScript do Capacitor, então o endereço também conta.
  const nativo = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) ||
    (location.hostname === "localhost" && /Android/i.test(navigator.userAgent));

  function carregar(chave, padrao) {
    try {
      const bruto = localStorage.getItem(chave);
      return bruto === null ? padrao : JSON.parse(bruto);
    } catch (e) {
      return padrao;
    }
  }

  function salvar(chave, valor) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
      return true;
    } catch (e) {
      aviso("Não consegui salvar no aparelho.");
      return false;
    }
  }

  // Ícones de traço 2 px (24 x 24), na cor do texto.
  const DESENHOS = {
    mais: '<path d="M12 5v14M5 12h14"/>',
    busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    voltar: '<path d="M15 18l-6-6 6-6"/>',
    avancar: '<path d="M9 18l6-6-6-6"/>',
    fechar: '<path d="M18 6 6 18M6 6l12 12"/>',
    lixeira: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
    fixar: '<path d="M12 17v5M9 3h6l-1 6 4 4H6l4-4z"/>',
    opcoes: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    exportar: '<path d="M12 3v12M7 8l5-5 5 5M5 21h14"/>',
    importar: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    hoje: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.5"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    visto: '<path d="M4 12l5 5L20 6"/>',
    lista: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11"/><circle cx="4.5" cy="18" r="1"/>',
    nota: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  };

  function icone(nome) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${DESENHOS[nome] || ""}</svg>`;
  }

  // Aviso embaixo da tela, com uma ação opcional (ex.: Desfazer). Some em 5 segundos.
  let avisoAtual = null;
  function aviso(texto, acao, aoAgir) {
    if (avisoAtual) avisoAtual.remove();
    const el = document.createElement("div");
    el.className = "zt-aviso";
    el.setAttribute("role", "status");
    const span = document.createElement("span");
    span.textContent = texto;
    el.appendChild(span);
    if (acao) {
      const botao = document.createElement("button");
      botao.type = "button";
      botao.textContent = acao;
      botao.addEventListener("click", () => {
        el.remove();
        aoAgir && aoAgir();
      });
      el.appendChild(botao);
    }
    document.body.appendChild(el);
    avisoAtual = el;
    setTimeout(() => el.remove(), 5000);
  }

  function escapar(texto) {
    return String(texto).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function novoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  function mesmoDia(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }
  function hora(d) {
    return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  // "hoje 14:30", "ontem", "12 dez" ou "12 dez 2025"
  function dataCurta(ts) {
    const d = new Date(ts);
    const agora = new Date();
    const ontem = new Date(agora);
    ontem.setDate(agora.getDate() - 1);
    if (mesmoDia(d, agora)) return "hoje " + hora(d);
    if (mesmoDia(d, ontem)) return "ontem";
    const texto = d.getDate() + " " + MESES[d.getMonth()];
    return d.getFullYear() === agora.getFullYear() ? texto : texto + " " + d.getFullYear();
  }

  // Exportar: no desktop e no navegador baixa um arquivo .json; no Android copia o texto.
  async function exportar(nomeArquivo, dados) {
    const texto = JSON.stringify(dados, null, 2);
    if (!nativo) {
      const url = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = nomeArquivo;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      aviso("Arquivo " + nomeArquivo + " salvo.");
      return;
    }
    try {
      await navigator.clipboard.writeText(texto);
      aviso("Cópia copiada. Cole num arquivo .json para guardar.");
    } catch (e) {
      aviso("Não consegui copiar a cópia dos dados.");
    }
  }

  // Importar: abre a escolha de arquivo e devolve o JSON lido (ou null).
  function importar() {
    return new Promise((resolve) => {
      const entrada = document.createElement("input");
      entrada.type = "file";
      entrada.accept = "application/json,.json,text/plain";
      entrada.addEventListener("change", () => {
        const arquivo = entrada.files && entrada.files[0];
        if (!arquivo) return resolve(null);
        const leitor = new FileReader();
        leitor.onload = () => {
          try {
            resolve(JSON.parse(leitor.result));
          } catch (e) {
            aviso("Esse arquivo não é uma cópia válida.");
            resolve(null);
          }
        };
        leitor.readAsText(arquivo);
      });
      entrada.click();
    });
  }

  window.ZT = { nativo, carregar, salvar, icone, aviso, escapar, novoId, dataCurta, mesmoDia, hora, MESES, exportar, importar };
})();
