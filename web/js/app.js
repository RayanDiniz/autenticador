// Autenticador da ZinidTech: códigos de verificação em duas etapas (TOTP e HOTP), sem internet.
// As contas ficam cifradas no aparelho (veja cofre.js). Nada sai do aparelho, a não ser o backup que a pessoa salva.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const CHAVE = "zt-autenticador";            // cofre cifrado
  const PREF = "zt-autenticador-pref";        // preferências sem segredo (último backup, lembrete)
  const ESPERA = "zt-autenticador-tentativas"; // PIN errado: falhas e espera
  const EXTRA = "zt-autenticador-cofre";      // dado associado do AES-GCM do cofre
  const BLOQUEAR_APOS = 30000;                // bloqueia 30 s depois de sair do app (com PIN)
  const PIN_MINIMO = 6;
  const SENHA_BACKUP_MINIMA = 8;

  // ---------- Ícones ----------
  const EXTRAS = {
    qr: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3M21 14v.01M14 21h7M21 17v4"/>',
    imagem: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    teclado: '<rect x="2" y="6" width="20" height="13" rx="3"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 15h10"/>',
    cadeado: '<rect x="4" y="11" width="16" height="10" rx="3"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    lanterna: '<path d="M8 2h8l-1 6H9zM9 8l1 14h4l1-14"/><path d="M12 13v2"/>',
    atualizar: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  };
  function icone(nome) {
    if (EXTRAS[nome]) return `<svg viewBox="0 0 24 24" aria-hidden="true">${EXTRAS[nome]}</svg>`;
    return ZT.icone(nome);
  }
  $("abrir-opcoes").innerHTML = icone("opcoes");
  $("bloquear-agora").innerHTML = icone("cadeado");
  $("adicionar").innerHTML = icone("mais");
  $("icone-busca").outerHTML = icone("busca");
  $("lanterna").innerHTML = icone("lanterna");
  $("dialogo-fechar").innerHTML = icone("fechar");
  document.querySelectorAll("[data-fechar]").forEach((b) => (b.innerHTML = icone("fechar")));
  document.querySelectorAll("[data-icone]").forEach((s) => (s.innerHTML = icone(s.dataset.icone)));
  if (!ZT.nativo) $("dica-colar").hidden = false;

  // ---------- Estado ----------
  let contas = [];
  let chave = null;          // CryptoKey em uso (do aparelho ou do PIN)
  let meta = { protecao: "aparelho" }; // + sal e iteracoes quando há PIN
  let aberto = false;
  const pref = Object.assign({ ultimoBackup: 0, lembreteAte: 0 }, ZT.carregar(PREF, {}));
  const guardarPref = () => ZT.salvar(PREF, pref);

  // Grava o cofre cifrado. As gravações entram numa fila para nunca saírem fora de ordem.
  let fila = Promise.resolve();
  function gravar() {
    const instantaneo = contas.map((c) => Object.assign({}, c));
    const protecao = meta.protecao;
    const extras = meta.protecao === "senha" ? { sal: meta.sal, iteracoes: meta.iteracoes } : {};
    const chaveAgora = chave;
    fila = fila.then(async () => {
      if (!chaveAgora) return;
      const caixa = await Cofre.cifrar(chaveAgora, { contas: instantaneo }, EXTRA);
      ZT.salvar(CHAVE, Object.assign({ versao: 1, protecao }, extras, caixa));
    }).catch(() => ZT.aviso("Não consegui guardar as contas no aparelho."));
    return fila;
  }

  // ---------- Abrir o app ----------
  async function iniciar() {
    const salvo = ZT.carregar(CHAVE, null);
    if (!salvo) {
      try {
        chave = await Cofre.chaveDoAparelho();
      } catch (e) {
        return mostrarErro("Este aparelho não deixou o app criar um lugar seguro para as contas.");
      }
      meta = { protecao: "aparelho" };
      contas = [];
      await gravar();
      return abrirPrincipal();
    }
    if (salvo.protecao === "senha") {
      meta = { protecao: "senha", sal: salvo.sal, iteracoes: salvo.iteracoes };
      return mostrarBloqueio();
    }
    try {
      chave = await Cofre.chaveDoAparelho();
      contas = (await Cofre.decifrar(chave, salvo, EXTRA)).contas || [];
      meta = { protecao: "aparelho" };
      abrirPrincipal();
    } catch (e) {
      chave = null;
      mostrarErro("Não consegui abrir as contas guardadas neste aparelho. Se você tem um backup, dá para restaurar.");
    }
  }

  function abrirPrincipal() {
    aberto = true;
    $("bloqueio").hidden = true;
    $("principal").hidden = false;
    $("bloquear-agora").hidden = meta.protecao !== "senha";
    renderizar();
    iniciarRelogio();
  }

  // ---------- Bloqueio ----------
  const espera = () => Object.assign({ falhas: 0, ate: 0 }, ZT.carregar(ESPERA, {}));
  let contagemEspera = null;

  function mostrarBloqueio() {
    aberto = false;
    $("principal").hidden = true;
    $("bloqueio").hidden = false;
    $("bloqueio-texto").textContent = "Digite seu PIN para ver os códigos.";
    $("form-bloqueio").hidden = false;
    $("bloqueio-acoes").hidden = false;
    $("erro-acoes").hidden = true;
    $("bloqueio-erro").textContent = "";
    $("pin").value = "";
    atualizarEspera();
    setTimeout(() => $("pin").focus(), 50);
  }

  function mostrarErro(texto) {
    aberto = false;
    $("principal").hidden = true;
    $("bloqueio").hidden = false;
    $("bloqueio-texto").textContent = texto;
    $("form-bloqueio").hidden = true;
    $("bloqueio-acoes").hidden = true;
    $("erro-acoes").hidden = false;
    $("bloqueio-erro").textContent = "";
  }

  function atualizarEspera() {
    clearInterval(contagemEspera);
    const tick = () => {
      const falta = Math.ceil((espera().ate - Date.now()) / 1000);
      const travado = falta > 0;
      $("pin").disabled = travado;
      $("desbloquear").disabled = travado;
      if (travado) $("bloqueio-erro").textContent = `Muitas tentativas erradas. Tente de novo em ${falta} s.`;
      else {
        if (/Muitas tentativas/.test($("bloqueio-erro").textContent)) $("bloqueio-erro").textContent = "";
        clearInterval(contagemEspera);
      }
    };
    tick();
    contagemEspera = setInterval(tick, 1000);
  }

  $("form-bloqueio").addEventListener("submit", async (e) => {
    e.preventDefault();
    const pin = $("pin").value;
    if (!pin || espera().ate > Date.now()) return;
    $("desbloquear").disabled = true;
    $("desbloquear").textContent = "Abrindo…";
    try {
      const k = await Cofre.derivarChave(pin, Cofre.deBase64(meta.sal), meta.iteracoes);
      const salvo = ZT.carregar(CHAVE, null);
      contas = (await Cofre.decifrar(k, salvo, EXTRA)).contas || [];
      chave = k;
      ZT.salvar(ESPERA, { falhas: 0, ate: 0 });
      $("pin").value = "";
      abrirPrincipal();
    } catch (erro) {
      const t = espera();
      t.falhas += 1;
      // Da 5ª falha em diante: 30 s, 1 min, 2 min... até 1 hora.
      if (t.falhas >= 5) t.ate = Date.now() + Math.min(3600, 30 * 2 ** (t.falhas - 5)) * 1000;
      ZT.salvar(ESPERA, t);
      $("pin").value = "";
      $("bloqueio-erro").textContent = t.falhas >= 5 ? "" : "PIN errado.";
      atualizarEspera();
    } finally {
      $("desbloquear").textContent = "Desbloquear";
      if (espera().ate <= Date.now()) $("desbloquear").disabled = false;
      if (!aberto) $("pin").focus();
    }
  });

  $("trocar-teclado").addEventListener("click", () => {
    const numerico = $("pin").inputMode === "numeric";
    $("pin").inputMode = numerico ? "text" : "numeric";
    $("trocar-teclado").textContent = numerico ? "Usar números" : "Usar letras";
    $("pin").focus();
  });

  $("esqueci").addEventListener("click", async () => {
    const ok = await confirmar({
      titulo: "Esqueceu o PIN?",
      texto: "<p>O PIN é a chave que cifra as contas, então não tem como recuperá-lo.</p><p>Dá para <strong>restaurar um backup</strong> ou <strong>apagar tudo e começar de novo</strong>. Ao apagar, você precisa entrar em cada site de outro jeito (códigos de recuperação, e-mail) para ligar o autenticador de novo.</p>",
      ok: "Ver as opções",
    });
    if (ok) mostrarErro("Sem o PIN, as contas guardadas não abrem. Restaure um backup ou comece de novo.");
  });

  $("erro-restaurar").addEventListener("click", () => restaurarBackup(true));
  $("erro-apagar").addEventListener("click", async () => {
    const ok = await confirmar({
      titulo: "Apagar todas as contas?",
      texto: "<p>As contas guardadas neste aparelho serão apagadas para sempre. Isso não pode ser desfeito.</p>",
      ok: "Apagar tudo",
      perigo: true,
    });
    if (!ok) return;
    localStorage.removeItem(CHAVE);
    localStorage.removeItem(ESPERA);
    try { await Cofre.guardarChaveAparelho(null); } catch (e) { /* sem chave antiga */ }
    await iniciar();
    ZT.aviso("Tudo apagado. Pode começar de novo.");
  });

  function bloquear() {
    if (meta.protecao !== "senha" || !aberto) return;
    fecharTudo();
    pararRelogio();
    chave = null;
    contas = [];
    $("lista").textContent = "";
    mostrarBloqueio();
  }
  $("bloquear-agora").addEventListener("click", bloquear);

  let saiuEm = 0;
  let timerSaida = null;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      saiuEm = Date.now();
      pararLeitura();
      pararCamera();
      clearTimeout(timerSaida);
      timerSaida = setTimeout(bloquear, BLOQUEAR_APOS);
    } else {
      clearTimeout(timerSaida);
      if (saiuEm && Date.now() - saiuEm >= BLOQUEAR_APOS) bloquear();
      else if (!$("folha-scanner").hidden) iniciarCamera();
      saiuEm = 0;
      if (aberto) atualizarCodigos(true);
    }
  });

  // ---------- Lista ----------
  const cache = new Map(); // id -> { passo, codigo }
  const reveladosHotp = new Map(); // id -> código mostrado

  function nomeCurto(c) { return c.emissor || c.conta || "Conta"; }
  function inicial(c) {
    const n = nomeCurto(c).trim();
    return n ? n[0].toUpperCase() : "?";
  }

  function renderizar() {
    const termo = $("busca").value.trim().toLowerCase();
    $("caixa-busca").hidden = contas.length < 6;
    const visiveis = contas.filter((c) => !termo || (c.emissor + " " + c.conta).toLowerCase().includes(termo));
    const lista = $("lista");
    lista.textContent = "";
    for (const c of visiveis) lista.appendChild(itemConta(c));
    $("vazio").hidden = contas.length > 0;
    $("sem-resultado").hidden = !(contas.length > 0 && visiveis.length === 0);
    $("lembrete-backup").hidden = !(contas.length > 0 && !pref.ultimoBackup && pref.lembreteAte < Date.now());
    atualizarCodigos(true);
  }

  function itemConta(c) {
    const li = document.createElement("li");
    li.className = "conta";
    li.dataset.id = c.id;
    const principal = document.createElement("button");
    principal.type = "button";
    principal.className = "conta-principal";
    const avatar = document.createElement("span");
    avatar.className = "avatar";
    avatar.textContent = inicial(c);
    avatar.setAttribute("aria-hidden", "true");
    const textos = document.createElement("span");
    textos.className = "conta-textos";
    const nome = document.createElement("span");
    nome.className = "conta-nome";
    if (c.emissor) {
      const b = document.createElement("b");
      b.textContent = c.emissor;
      nome.appendChild(b);
      if (c.conta) nome.appendChild(document.createTextNode(" · " + c.conta));
    } else {
      const b = document.createElement("b");
      b.textContent = c.conta;
      nome.appendChild(b);
    }
    const codigo = document.createElement("span");
    codigo.className = "codigo" + (c.digitos >= 7 ? " longo" : "");
    codigo.textContent = "•".repeat(3) + " " + "•".repeat(3);
    textos.append(nome, codigo);
    const lado = document.createElement("span");
    lado.className = "conta-lado";
    if (c.tipo === "hotp") {
      lado.innerHTML = icone("atualizar");
      lado.classList.add("hotp");
    } else {
      lado.innerHTML = '<svg class="anel" viewBox="0 0 36 36" aria-hidden="true"><circle class="fundo-anel" cx="18" cy="18" r="15"/><circle class="frente-anel" cx="18" cy="18" r="15" stroke-dasharray="94.25" stroke-dashoffset="0"/></svg><span class="segundos"></span>';
    }
    principal.append(avatar, textos, lado);
    principal.setAttribute("aria-label", (c.tipo === "hotp" ? "Gerar e copiar o código de " : "Copiar o código de ") + nomeCurto(c));
    principal.addEventListener("click", () => tocarConta(c.id));
    const mais = document.createElement("button");
    mais.type = "button";
    mais.className = "zt-icone-botao conta-mais";
    mais.innerHTML = icone("opcoes");
    mais.setAttribute("aria-label", "Editar " + nomeCurto(c));
    mais.addEventListener("click", () => abrirEdicao(c.id));
    li.append(principal, mais);
    return li;
  }

  async function atualizarCodigos(forcar) {
    if (!aberto) return;
    const agora = Date.now();
    for (const li of $("lista").children) {
      const c = contas.find((x) => x.id === li.dataset.id);
      if (!c) continue;
      const codigoEl = li.querySelector(".codigo");
      if (c.tipo === "hotp") {
        const mostrado = reveladosHotp.get(c.id);
        codigoEl.textContent = mostrado ? Otp.formatar(mostrado) : "Toque para gerar";
        codigoEl.classList.toggle("oculto", !mostrado);
        continue;
      }
      const passo = Otp.passo(c.periodo, agora);
      const resta = Otp.segundosRestantes(c.periodo, agora);
      const acabando = resta <= 5;
      const anel = li.querySelector(".anel");
      const frente = li.querySelector(".frente-anel");
      frente.setAttribute("stroke-dashoffset", String(94.25 * (1 - resta / c.periodo)));
      anel.classList.toggle("acabando", acabando);
      li.querySelector(".segundos").textContent = Math.ceil(resta) + "s";
      codigoEl.classList.toggle("acabando", acabando);
      const salvo = cache.get(c.id);
      if (!forcar && salvo && salvo.passo === passo && salvo.segredo === c.segredo) continue;
      if (salvo && salvo.passo === passo && salvo.segredo === c.segredo) { codigoEl.textContent = Otp.formatar(salvo.codigo); continue; }
      try {
        const codigo = await Otp.hotp(c.segredo, passo, c);
        cache.set(c.id, { passo, codigo, segredo: c.segredo });
        if (li.isConnected) codigoEl.textContent = Otp.formatar(codigo);
      } catch (e) {
        codigoEl.textContent = "Erro na chave";
      }
    }
  }

  let relogio = null;
  function iniciarRelogio() {
    pararRelogio();
    relogio = setInterval(() => atualizarCodigos(false), 1000);
  }
  function pararRelogio() { clearInterval(relogio); relogio = null; }

  async function copiar(texto, mensagem) {
    try {
      await navigator.clipboard.writeText(texto);
    } catch (e) {
      const t = document.createElement("textarea");
      t.value = texto;
      t.setAttribute("readonly", "");
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.append(t);
      t.select();
      const ok = document.execCommand("copy");
      t.remove();
      if (!ok) { ZT.aviso("Não consegui copiar."); return; }
    }
    ZT.aviso(mensagem);
  }

  async function tocarConta(id) {
    const c = contas.find((x) => x.id === id);
    if (!c) return;
    if (c.tipo === "hotp") {
      // HOTP: usa o contador atual e já deixa o próximo guardado.
      const codigo = await Otp.hotp(c.segredo, c.contador, c);
      c.contador += 1;
      reveladosHotp.set(c.id, codigo);
      gravar();
      atualizarCodigos(true);
      return copiar(codigo, "Código de " + nomeCurto(c) + " copiado.");
    }
    const passo = Otp.passo(c.periodo);
    let salvo = cache.get(c.id);
    if (!salvo || salvo.passo !== passo || salvo.segredo !== c.segredo) {
      salvo = { passo, codigo: await Otp.hotp(c.segredo, passo, c), segredo: c.segredo };
      cache.set(c.id, salvo);
    }
    copiar(salvo.codigo, "Código de " + nomeCurto(c) + " copiado.");
  }

  $("busca").addEventListener("input", renderizar);
  $("lembrete-fazer").addEventListener("click", fazerBackup);
  $("lembrete-depois").addEventListener("click", () => {
    pref.lembreteAte = Date.now() + 7 * 24 * 3600 * 1000;
    guardarPref();
    renderizar();
  });

  // ---------- Adicionar contas ----------
  function adicionarContas(novas) {
    let adicionadas = 0;
    let repetidas = 0;
    const ids = [];
    for (const n of novas) {
      if (contas.some((c) => Otp.mesmaConta(c, n))) { repetidas++; continue; }
      const conta = Object.assign({ id: ZT.novoId(), criada: Date.now() }, n);
      contas.push(conta);
      ids.push(conta.id);
      adicionadas++;
    }
    if (adicionadas) {
      gravar();
      renderizar();
      for (const id of ids) {
        const li = $("lista").querySelector(`[data-id="${id}"]`);
        if (li) { li.classList.add("nova"); setTimeout(() => li.classList.remove("nova"), 2500); }
      }
      const ultimo = $("lista").querySelector(`[data-id="${ids[ids.length - 1]}"]`);
      if (ultimo) ultimo.scrollIntoView({ block: "nearest" });
    }
    return { adicionadas, repetidas, ids };
  }

  function desfazerAdicao(ids) {
    contas = contas.filter((c) => !ids.includes(c.id));
    gravar();
    renderizar();
  }

  async function tratarTexto(texto) {
    const bruto = String(texto || "").trim();
    if (/^otpauth-migration:/i.test(bruto)) {
      const r = Migracao.lerMigracao(bruto);
      if (r.erro) { ZT.aviso(r.erro); return false; }
      const nomes = r.contas.map((c) => "<li>" + ZT.escapar(c.emissor ? c.emissor + (c.conta ? " (" + c.conta + ")" : "") : c.conta) + "</li>").join("");
      const lote = r.lote.total > 1 ? `<p>Este é o QR ${r.lote.indice + 1} de ${r.lote.total}. Depois, leia os outros.</p>` : "";
      const ignoradas = r.ignoradas ? `<p>${r.ignoradas} conta(s) usam um formato que o app não aceita e ficaram de fora.</p>` : "";
      fecharTudo();
      const ok = await confirmar({
        titulo: "Trazer do Google Authenticator",
        texto: `<p>Achei ${r.contas.length} conta(s) neste QR code:</p><ul>${nomes}</ul>${lote}${ignoradas}`,
        ok: "Adicionar contas",
      });
      if (!ok) return true;
      const res = adicionarContas(r.contas);
      ZT.aviso(resumoImportacao(res), res.adicionadas ? "Desfazer" : null, () => desfazerAdicao(res.ids));
      return true;
    }
    if (/^otpauth:/i.test(bruto)) {
      const r = Otp.lerOtpauth(bruto);
      if (r.erro) { ZT.aviso(r.erro); return false; }
      fecharTudo();
      const res = adicionarContas([r.conta]);
      if (res.repetidas) ZT.aviso("Essa conta já está no app.");
      else ZT.aviso("Conta " + nomeCurto(r.conta) + " adicionada.", "Desfazer", () => desfazerAdicao(res.ids));
      return true;
    }
    ZT.aviso("Esse QR code não é de um autenticador.");
    return false;
  }

  function resumoImportacao(res) {
    const partes = [];
    if (res.adicionadas) partes.push(res.adicionadas === 1 ? "1 conta adicionada" : res.adicionadas + " contas adicionadas");
    if (res.repetidas) partes.push(res.repetidas === 1 ? "1 já estava no app" : res.repetidas + " já estavam no app");
    return (partes.join(", ") || "Nenhuma conta nova") + ".";
  }

  // ---------- Folhas ----------
  const FOLHAS = ["folha-adicionar", "folha-scanner", "folha-conta", "folha-opcoes"];
  function abrirFolha(id) {
    FOLHAS.forEach((f) => { if (f !== id) $(f).hidden = true; });
    $(id).hidden = false;
  }
  function fecharFolha(id) {
    $(id).hidden = true;
    if (id === "folha-scanner") { pararLeitura(); pararCamera(); }
  }
  function fecharTudo() {
    FOLHAS.forEach(fecharFolha);
    if (!$("dialogo").hidden) $("dialogo-cancelar").click();
  }
  document.querySelectorAll("[data-fechar]").forEach((b) => b.addEventListener("click", () => fecharFolha(b.closest(".zt-folha").id)));

  $("adicionar").addEventListener("click", () => abrirFolha("folha-adicionar"));
  $("opcao-camera").addEventListener("click", abrirScanner);
  $("opcao-imagem").addEventListener("click", () => escolherImagem());
  $("opcao-digitar").addEventListener("click", () => abrirFormulario());
  $("sem-camera-digitar").addEventListener("click", () => abrirFormulario());

  // ---------- Câmera e QR code ----------
  const video = $("video");
  let fluxo = null;
  let iniciando = null;
  let lanternaLigada = false;

  function pararCamera() {
    if (fluxo) fluxo.getTracks().forEach((t) => t.stop());
    fluxo = null;
    video.srcObject = null;
  }

  function semCamera(titulo, texto) {
    $("sem-camera-titulo").textContent = titulo;
    $("sem-camera-texto").textContent = texto;
    $("sem-camera").hidden = false;
  }

  async function iniciarCamera() {
    if (iniciando) return iniciando;
    iniciando = (async () => {
      pararCamera();
      $("sem-camera").hidden = true;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return semCamera("Câmera indisponível", "Este aparelho não dá acesso à câmera. Abra uma imagem do QR code ou digite a chave.");
      }
      try {
        try {
          fluxo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } });
        } catch (e) {
          if (e && (e.name === "NotAllowedError" || e.name === "SecurityError")) throw e;
          fluxo = await navigator.mediaDevices.getUserMedia({ audio: false, video: true });
        }
        if ($("folha-scanner").hidden) return pararCamera();
        video.srcObject = fluxo;
        await video.play().catch(() => {});
        const trilha = fluxo.getVideoTracks()[0];
        const capacidades = trilha && trilha.getCapabilities ? trilha.getCapabilities() : {};
        $("lanterna").hidden = !capacidades.torch;
        lanternaLigada = false;
        $("lanterna").setAttribute("aria-pressed", "false");
        iniciarLeitura();
      } catch (e) {
        pararCamera();
        if (e && (e.name === "NotAllowedError" || e.name === "SecurityError")) {
          semCamera("Sem acesso à câmera", "Permita o acesso à câmera nas configurações do aparelho, ou abra uma imagem do QR code.");
        } else {
          semCamera("Nenhuma câmera encontrada", "Abra uma imagem do QR code ou digite a chave.");
        }
      }
    })();
    try { await iniciando; } finally { iniciando = null; }
  }

  function abrirScanner() {
    abrirFolha("folha-scanner");
    iniciarCamera();
  }
  $("tentar-camera").addEventListener("click", iniciarCamera);
  $("scanner-imagem").addEventListener("click", () => escolherImagem());
  $("lanterna").addEventListener("click", async () => {
    const trilha = fluxo && fluxo.getVideoTracks()[0];
    if (!trilha) return;
    try {
      lanternaLigada = !lanternaLigada;
      await trilha.applyConstraints({ advanced: [{ torch: lanternaLigada }] });
      $("lanterna").setAttribute("aria-pressed", String(lanternaLigada));
    } catch (e) {
      lanternaLigada = false;
      ZT.aviso("Não deu para ligar a lanterna.");
    }
  });

  const detector = "BarcodeDetector" in window ? (() => { try { return new window.BarcodeDetector({ formats: ["qr_code"] }); } catch (e) { return null; } })() : null;
  const amostra = document.createElement("canvas");
  let leitura = null;
  let ocupado = false;

  async function lerQuadro(fonte, largura, altura, insistir) {
    if (detector) {
      try {
        const achados = await detector.detect(fonte);
        if (achados.length) return achados[0].rawValue;
        if (!insistir) return null;
      } catch (e) { /* cai para o jsQR */ }
    }
    const f = Math.min(1, (insistir ? 1600 : 720) / Math.max(largura, altura));
    amostra.width = Math.max(1, Math.round(largura * f));
    amostra.height = Math.max(1, Math.round(altura * f));
    const ctx = amostra.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(fonte, 0, 0, amostra.width, amostra.height);
    const d = ctx.getImageData(0, 0, amostra.width, amostra.height);
    const r = window.jsQR(d.data, d.width, d.height, { inversionAttempts: insistir ? "attemptBoth" : "dontInvert" });
    return r ? r.data : null;
  }

  function iniciarLeitura() {
    pararLeitura();
    leitura = setInterval(async () => {
      if (ocupado || !fluxo || !video.videoWidth || $("folha-scanner").hidden) return;
      ocupado = true;
      try {
        const texto = await lerQuadro(video, video.videoWidth, video.videoHeight, false);
        if (texto) {
          pararLeitura();
          if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(40);
          const ok = await tratarTexto(texto);
          if (!ok && !$("folha-scanner").hidden) setTimeout(iniciarLeitura, 1500); // QR errado: continua lendo
        }
      } finally {
        ocupado = false;
      }
    }, 180);
  }
  function pararLeitura() { if (leitura) clearInterval(leitura); leitura = null; }

  async function lerImagem(arquivo) {
    if (!arquivo || !/^image\//.test(arquivo.type)) { ZT.aviso("Escolha uma imagem."); return; }
    try {
      const bitmap = await createImageBitmap(arquivo);
      const texto = await lerQuadro(bitmap, bitmap.width, bitmap.height, true);
      if (bitmap.close) bitmap.close();
      if (texto) await tratarTexto(texto);
      else ZT.aviso("Não achei um QR code nessa imagem.");
    } catch (e) {
      ZT.aviso("Não consegui abrir essa imagem.");
    }
  }

  function escolherImagem() {
    const entrada = document.createElement("input");
    entrada.type = "file";
    entrada.accept = "image/*";
    entrada.addEventListener("change", () => lerImagem(entrada.files && entrada.files[0]));
    entrada.click();
  }

  // Colar (Ctrl+V): uma imagem com QR code ou um link otpauth.
  document.addEventListener("paste", (e) => {
    if (!aberto || !$("dialogo").hidden || !$("folha-conta").hidden) return;
    const itens = (e.clipboardData && e.clipboardData.items) || [];
    for (const item of itens) {
      if (item.kind === "file" && /^image\//.test(item.type)) { e.preventDefault(); lerImagem(item.getAsFile()); return; }
    }
    const texto = e.clipboardData && e.clipboardData.getData("text");
    if (texto && /^otpauth(-migration)?:/i.test(texto.trim())) { e.preventDefault(); tratarTexto(texto); }
  });

  // ---------- Formulário: digitar ou editar ----------
  let editando = null;

  function abrirFormulario() {
    editando = null;
    $("conta-titulo").textContent = "Digitar a chave";
    $("salvar-conta").textContent = "Adicionar";
    $("apagar-conta").hidden = true;
    $("grupo-chave").hidden = false;
    $("form-conta").reset();
    $("campo-periodo").value = "30";
    $("campo-contador").value = "0";
    $("conta-erro").textContent = "";
    trocarTipo();
    abrirFolha("folha-conta");
    setTimeout(() => $("campo-emissor").focus(), 50);
  }

  function abrirEdicao(id) {
    const c = contas.find((x) => x.id === id);
    if (!c) return;
    editando = id;
    $("conta-titulo").textContent = "Editar conta";
    $("salvar-conta").textContent = "Salvar";
    $("apagar-conta").hidden = false;
    $("grupo-chave").hidden = true;
    $("campo-emissor").value = c.emissor;
    $("campo-conta").value = c.conta;
    $("conta-erro").textContent = "";
    abrirFolha("folha-conta");
  }

  function trocarTipo() {
    const hotp = $("campo-tipo").value === "hotp";
    $("rotulo-periodo").hidden = hotp;
    $("rotulo-contador").hidden = !hotp;
  }
  $("campo-tipo").addEventListener("change", trocarTipo);

  // Quem cola um link otpauth na chave já ganha o resto preenchido.
  $("campo-chave").addEventListener("input", () => {
    const v = $("campo-chave").value.trim();
    if (!/^otpauth:/i.test(v)) return;
    const r = Otp.lerOtpauth(v);
    if (!r.conta) { $("conta-erro").textContent = r.erro; return; }
    const c = r.conta;
    $("campo-emissor").value = c.emissor;
    $("campo-conta").value = c.conta;
    $("campo-chave").value = c.segredo;
    $("campo-tipo").value = c.tipo;
    $("campo-algoritmo").value = c.algoritmo;
    $("campo-digitos").value = String(c.digitos);
    $("campo-periodo").value = String(c.periodo);
    $("campo-contador").value = String(c.contador);
    $("conta-erro").textContent = "";
    trocarTipo();
  });

  $("form-conta").addEventListener("submit", (e) => {
    e.preventDefault();
    if (editando) {
      const c = contas.find((x) => x.id === editando);
      const emissor = $("campo-emissor").value.trim().slice(0, 80);
      const conta = $("campo-conta").value.trim().slice(0, 120);
      if (!emissor && !conta) { $("conta-erro").textContent = "Dê um nome para a conta, como o site ou o seu e-mail."; return; }
      c.emissor = emissor;
      c.conta = conta;
      gravar();
      fecharFolha("folha-conta");
      renderizar();
      ZT.aviso("Conta salva.");
      return;
    }
    const r = Otp.validarConta({
      emissor: $("campo-emissor").value,
      conta: $("campo-conta").value,
      segredo: $("campo-chave").value,
      tipo: $("campo-tipo").value,
      algoritmo: $("campo-algoritmo").value,
      digitos: $("campo-digitos").value,
      periodo: $("campo-periodo").value.trim(),
      contador: $("campo-contador").value.trim(),
    });
    if (r.erro) { $("conta-erro").textContent = r.erro; return; }
    const res = adicionarContas([r.conta]);
    if (res.repetidas) { $("conta-erro").textContent = "Essa conta já está no app."; return; }
    fecharFolha("folha-conta");
    ZT.aviso("Conta " + nomeCurto(r.conta) + " adicionada.", "Desfazer", () => desfazerAdicao(res.ids));
  });

  $("apagar-conta").addEventListener("click", async () => {
    const indice = contas.findIndex((x) => x.id === editando);
    if (indice < 0) return;
    const c = contas[indice];
    const ok = await confirmar({
      titulo: "Apagar " + nomeCurto(c) + "?",
      texto: "<p>Sem esta conta no app, você pode ficar sem conseguir entrar no site.</p><p>Antes de apagar, desligue a verificação em duas etapas no site ou ligue ela em outro autenticador.</p>",
      ok: "Apagar conta",
      perigo: true,
    });
    if (!ok) return;
    contas.splice(indice, 1);
    cache.delete(c.id);
    gravar();
    fecharFolha("folha-conta");
    renderizar();
    ZT.aviso(nomeCurto(c) + " apagada.", "Desfazer", () => {
      contas.splice(Math.min(indice, contas.length), 0, c);
      gravar();
      renderizar();
    });
  });

  // ---------- Opções ----------
  function atualizarOpcoes() {
    const temPin = meta.protecao === "senha";
    $("op-criar-pin").hidden = temPin;
    $("op-trocar-pin").hidden = !temPin;
    $("op-tirar-pin").hidden = !temPin;
    $("info-backup").textContent = pref.ultimoBackup
      ? "Último backup: " + ZT.dataCurta(pref.ultimoBackup) + ". Faça outro sempre que adicionar contas."
      : "Arquivo cifrado com uma senha sua, para levar as contas a outro aparelho.";
  }
  $("abrir-opcoes").addEventListener("click", () => { atualizarOpcoes(); abrirFolha("folha-opcoes"); });

  async function novaChaveDePin(pin) {
    const sal = Cofre.aleatorio(16);
    const k = await Cofre.derivarChave(pin, sal, Cofre.ITERACOES);
    return { chave: k, meta: { protecao: "senha", sal: Cofre.paraBase64(sal), iteracoes: Cofre.ITERACOES } };
  }

  async function conferirPinAtual(titulo) {
    const pin = await pedirSenha({ titulo, texto: "<p>Digite o PIN atual.</p>", rotulo: "PIN atual", numerico: true, ok: "Continuar",
      validar: async (v) => {
        try {
          const k = await Cofre.derivarChave(v, Cofre.deBase64(meta.sal), meta.iteracoes);
          await Cofre.decifrar(k, ZT.carregar(CHAVE, null), EXTRA);
          return null;
        } catch (e) { return "PIN errado."; }
      } });
    return pin !== null;
  }

  async function pedirNovoPin(titulo) {
    return pedirSenha({
      titulo,
      texto: `<p>Use pelo menos ${PIN_MINIMO} números, ou uma senha com letras para mais proteção.</p><p><strong>Guarde bem:</strong> sem o PIN, as contas só voltam com um backup.</p>`,
      rotulo: "Novo PIN", repetir: "Repita o PIN", minimo: PIN_MINIMO, numerico: true, ok: "Salvar PIN",
    });
  }

  $("op-criar-pin").addEventListener("click", async () => {
    const pin = await pedirNovoPin("Criar PIN de acesso");
    if (pin === null) return;
    const novo = await novaChaveDePin(pin);
    chave = novo.chave;
    meta = novo.meta;
    await gravar();
    try { await Cofre.guardarChaveAparelho(null); } catch (e) { /* não tinha */ }
    $("bloquear-agora").hidden = false;
    atualizarOpcoes();
    ZT.aviso("PIN criado. O app vai pedir o PIN ao abrir.");
  });

  $("op-trocar-pin").addEventListener("click", async () => {
    if (!(await conferirPinAtual("Trocar PIN"))) return;
    const pin = await pedirNovoPin("Novo PIN");
    if (pin === null) return;
    const novo = await novaChaveDePin(pin);
    chave = novo.chave;
    meta = novo.meta;
    await gravar();
    ZT.aviso("PIN trocado.");
  });

  $("op-tirar-pin").addEventListener("click", async () => {
    if (!(await conferirPinAtual("Tirar PIN"))) return;
    chave = await Cofre.chaveDoAparelho();
    meta = { protecao: "aparelho" };
    await gravar();
    $("bloquear-agora").hidden = true;
    atualizarOpcoes();
    ZT.aviso("PIN tirado. O app abre direto.");
  });

  // ---------- Backup ----------
  function dataArquivo() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  async function salvarArquivo(nome, texto) {
    const plugin = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Arquivo;
    if (ZT.nativo && plugin) {
      const r = await plugin.salvar({ nome, texto });
      return "Backup salvo em " + r.local + ".";
    }
    if (ZT.nativo) {
      // Sem o plugin, o WebView do Android não baixa arquivos: copia o backup (já cifrado) para colar num arquivo.
      await navigator.clipboard.writeText(texto);
      return "Backup copiado. Cole num arquivo .json para guardar.";
    }
    const url = URL.createObjectURL(new Blob([texto], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return "Backup " + nome + " salvo.";
  }

  async function fazerBackup() {
    if (!contas.length) { ZT.aviso("Ainda não há contas para guardar."); return; }
    const senha = await pedirSenha({
      titulo: "Fazer backup",
      texto: `<p>O arquivo vai cifrado com a senha que você criar agora. Ela pode ser diferente do PIN.</p><p><strong>Sem essa senha, o backup não abre.</strong> Anote num lugar seguro e guarde o arquivo fora do celular (no computador ou na nuvem).</p>`,
      rotulo: "Senha do backup", repetir: "Repita a senha", minimo: SENHA_BACKUP_MINIMA, ok: "Salvar backup",
    });
    if (senha === null) return;
    try {
      const backup = await Cofre.criarBackup(contas, senha);
      const msg = await salvarArquivo("autenticador-backup-" + dataArquivo() + ".json", JSON.stringify(backup, null, 2));
      pref.ultimoBackup = Date.now();
      guardarPref();
      fecharFolha("folha-opcoes");
      renderizar();
      ZT.aviso(msg);
    } catch (e) {
      ZT.aviso("Não consegui salvar o backup.");
    }
  }
  $("op-backup").addEventListener("click", fazerBackup);

  async function restaurarBackup(daTelaDeErro) {
    const obj = await ZT.importar();
    if (!obj) return;
    if (!Cofre.ehBackup(obj)) { ZT.aviso("Esse arquivo não é um backup do Autenticador."); return; }
    let lidas = null;
    const senha = await pedirSenha({
      titulo: "Restaurar backup",
      texto: `<p>Backup com ${Number(obj.quantidade) || "algumas"} conta(s). Digite a senha que você criou ao fazer o backup.</p>`,
      rotulo: "Senha do backup", ok: "Restaurar",
      validar: async (v) => {
        try { lidas = await Cofre.abrirBackup(obj, v); return null; }
        catch (e) { return e.message === "senha" ? "Senha errada." : "Esse backup está danificado ou é de outra versão."; }
      },
    });
    if (senha === null || !lidas) return;
    const validas = [];
    let invalidas = 0;
    for (const c of lidas) {
      const r = Otp.validarConta(c);
      if (r.conta) validas.push(r.conta); else invalidas++;
    }
    if (daTelaDeErro) {
      // O cofre antigo não abre: começa um cofre novo, só com as contas do backup.
      localStorage.removeItem(CHAVE);
      localStorage.removeItem(ESPERA);
      try { await Cofre.guardarChaveAparelho(null); } catch (e) { /* nada */ }
      chave = await Cofre.chaveDoAparelho();
      meta = { protecao: "aparelho" };
      contas = [];
      abrirPrincipal();
    }
    fecharFolha("folha-opcoes");
    const res = adicionarContas(validas);
    let msg = resumoImportacao(res);
    if (invalidas) msg += " " + invalidas + " com defeito.";
    ZT.aviso(msg);
  }
  $("op-restaurar").addEventListener("click", () => restaurarBackup(false));
  $("op-google").addEventListener("click", async () => {
    const ok = await confirmar({
      titulo: "Trazer do Google Authenticator",
      texto: "<p>No Google Authenticator, toque no menu, depois em <strong>Transferir contas</strong> e <strong>Exportar contas</strong>. Escolha as contas e ele mostra um QR code.</p><p>Leia esse QR code aqui com a câmera, ou abra um print dele. As contas continuam no Google Authenticator até você apagar lá.</p>",
      ok: "Abrir a câmera",
    });
    if (ok) abrirScanner();
  });

  // ---------- Diálogo genérico ----------
  let fecharDialogo = null;
  function dialogo(opcoes) {
    return new Promise((resolve) => {
      if (fecharDialogo) fecharDialogo(null);
      $("dialogo-titulo").textContent = opcoes.titulo;
      $("dialogo-texto").innerHTML = opcoes.texto || "";
      const campos = $("dialogo-campos");
      campos.textContent = "";
      const entradas = (opcoes.campos || []).map((c) => {
        const rotulo = document.createElement("label");
        rotulo.textContent = c.rotulo;
        const entrada = document.createElement("input");
        entrada.className = "zt-campo" + (c.numerico ? " campo-pin" : "");
        entrada.type = "password";
        entrada.autocomplete = "new-password";
        entrada.maxLength = 128;
        if (c.numerico) entrada.inputMode = "numeric";
        rotulo.appendChild(entrada);
        campos.appendChild(rotulo);
        return entrada;
      });
      if (opcoes.campos && opcoes.campos.some((c) => c.numerico)) {
        const trocar = document.createElement("button");
        trocar.type = "button";
        trocar.className = "zt-botao zt-botao--texto";
        trocar.textContent = "Usar letras";
        trocar.addEventListener("click", () => {
          const num = entradas[0].inputMode === "numeric";
          entradas.forEach((e) => (e.inputMode = num ? "text" : "numeric"));
          trocar.textContent = num ? "Usar números" : "Usar letras";
          entradas[0].focus();
        });
        campos.appendChild(trocar);
      }
      $("dialogo-erro").textContent = "";
      $("dialogo-ok").textContent = opcoes.ok || "OK";
      $("dialogo-ok").className = "zt-botao zt-botao--principal" + (opcoes.perigo ? " botao-perigo" : "");
      $("dialogo-ok").disabled = false;
      $("dialogo").hidden = false;
      setTimeout(() => (entradas[0] || $("dialogo-ok")).focus(), 50);

      const terminar = (valor) => {
        $("dialogo").hidden = true;
        $("dialogo-form").onsubmit = null;
        fecharDialogo = null;
        entradas.forEach((e) => (e.value = ""));
        resolve(valor);
      };
      fecharDialogo = terminar;
      $("dialogo-form").onsubmit = async (e) => {
        e.preventDefault();
        const valores = entradas.map((x) => x.value);
        const erro = opcoes.conferir ? await opcoes.conferir(valores, () => { $("dialogo-ok").disabled = true; }) : null;
        $("dialogo-ok").disabled = false;
        if (erro) { $("dialogo-erro").textContent = erro; if (entradas[0]) { entradas.forEach((x) => (x.value = "")); entradas[0].focus(); } return; }
        terminar(entradas.length ? valores[0] : true);
      };
    });
  }
  $("dialogo-cancelar").addEventListener("click", () => fecharDialogo && fecharDialogo(null));
  $("dialogo-fechar").addEventListener("click", () => fecharDialogo && fecharDialogo(null));

  async function confirmar(opcoes) {
    return (await dialogo(opcoes)) === true;
  }

  function pedirSenha(o) {
    const campos = [{ rotulo: o.rotulo, numerico: o.numerico }];
    if (o.repetir) campos.push({ rotulo: o.repetir, numerico: o.numerico });
    return dialogo({
      titulo: o.titulo, texto: o.texto, ok: o.ok, campos,
      conferir: async (v, ocupar) => {
        if (!v[0]) return "Preencha a senha.";
        if (o.minimo && v[0].length < o.minimo) return `Use pelo menos ${o.minimo} caracteres.`;
        if (o.repetir && v[0] !== v[1]) return "As duas não são iguais.";
        if (o.validar) { ocupar(); $("dialogo-erro").textContent = "Conferindo…"; return o.validar(v[0]); }
        return null;
      },
    });
  }

  // ---------- Teclado ----------
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!$("dialogo").hidden) return fecharDialogo && fecharDialogo(null);
    for (const f of ["folha-scanner", "folha-conta", "folha-adicionar", "folha-opcoes"]) {
      if (!$(f).hidden) return fecharFolha(f);
    }
  });

  // Botão voltar do Android: fecha o que estiver aberto antes de sair.
  if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
    window.Capacitor.Plugins.App.addListener("backButton", () => {
      if (!$("dialogo").hidden) return fecharDialogo && fecharDialogo(null);
      const aberta = ["folha-scanner", "folha-conta", "folha-adicionar", "folha-opcoes"].find((f) => !$(f).hidden);
      if (aberta) return fecharFolha(aberta);
      window.Capacitor.Plugins.App.exitApp();
    });
  }

  iniciar();
})();
