// Cofre das contas: tudo fica cifrado com AES-GCM (WebCrypto) antes de ir para o armazenamento do aparelho.
//  - Sem PIN: a chave é aleatória, criada pelo próprio navegador como "não exportável" e guardada no IndexedDB.
//    Nenhum script consegue ler os bytes dela; ela só serve para cifrar e decifrar ali dentro.
//  - Com PIN ou senha: a chave sai do PIN com PBKDF2-SHA256 (600 mil rodadas) e um sal aleatório, e só fica na memória
//    enquanto o app está desbloqueado.
//  - Backup: arquivo .json cifrado com uma senha própria (mesmo PBKDF2 + AES-GCM), para levar a outro aparelho.
// Usado pelo app (window.Cofre) e pelos testes (require).
(function (raiz) {
  "use strict";

  const ITERACOES = 600000; // recomendação da OWASP para PBKDF2-SHA256
  const FORMATO_BACKUP = "zinidtech-autenticador-backup";
  const sutil = () => (raiz.crypto || globalThis.crypto).subtle;
  const aleatorio = (n) => (raiz.crypto || globalThis.crypto).getRandomValues(new Uint8Array(n));
  const texto = new TextEncoder();
  const deTexto = new TextDecoder();

  function paraBase64(bytes) {
    let s = "";
    const b = new Uint8Array(bytes);
    for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function deBase64(b64) {
    const s = atob(String(b64 || ""));
    const b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }

  function novaChaveAleatoria() {
    return sutil().generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }

  async function derivarChave(senha, sal, iteracoes) {
    const base = await sutil().importKey("raw", texto.encode(String(senha).normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
    return sutil().deriveKey(
      { name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: iteracoes || ITERACOES },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  // O "extra" (dados associados) amarra o conteúdo ao seu uso: um cofre não passa por backup e vice-versa.
  async function cifrar(chave, valor, extra) {
    const iv = aleatorio(12);
    const params = { name: "AES-GCM", iv };
    if (extra) params.additionalData = texto.encode(extra);
    const dados = await sutil().encrypt(params, chave, texto.encode(JSON.stringify(valor)));
    return { iv: paraBase64(iv), dados: paraBase64(dados) };
  }

  // Lança erro se a chave estiver errada ou o conteúdo tiver sido alterado.
  async function decifrar(chave, caixa, extra) {
    const params = { name: "AES-GCM", iv: deBase64(caixa.iv) };
    if (extra) params.additionalData = texto.encode(extra);
    const claro = await sutil().decrypt(params, chave, deBase64(caixa.dados));
    return JSON.parse(deTexto.decode(claro));
  }

  // ---------- Backup ----------
  async function criarBackup(contas, senha, agora) {
    const sal = aleatorio(16);
    const chave = await derivarChave(senha, sal, ITERACOES);
    const caixa = await cifrar(chave, { contas }, FORMATO_BACKUP);
    return {
      formato: FORMATO_BACKUP,
      versao: 1,
      criado: new Date(agora || Date.now()).toISOString(),
      quantidade: contas.length,
      kdf: { nome: "PBKDF2-SHA256", iteracoes: ITERACOES, sal: paraBase64(sal) },
      cifra: "AES-256-GCM",
      iv: caixa.iv,
      dados: caixa.dados,
    };
  }

  function ehBackup(obj) {
    return !!obj && typeof obj === "object" && obj.formato === FORMATO_BACKUP;
  }

  // Devolve a lista de contas. Lança Error("senha") se a senha estiver errada.
  async function abrirBackup(obj, senha) {
    if (!ehBackup(obj) || obj.versao !== 1 || !obj.kdf || obj.kdf.nome !== "PBKDF2-SHA256") throw new Error("formato");
    const iteracoes = Number(obj.kdf.iteracoes);
    if (!Number.isInteger(iteracoes) || iteracoes < 100000 || iteracoes > 10000000) throw new Error("formato");
    const chave = await derivarChave(senha, deBase64(obj.kdf.sal), iteracoes);
    let conteudo;
    try {
      conteudo = await decifrar(chave, obj, FORMATO_BACKUP);
    } catch (e) {
      throw new Error("senha");
    }
    if (!conteudo || !Array.isArray(conteudo.contas)) throw new Error("formato");
    return conteudo.contas;
  }

  // ---------- Chave do aparelho (IndexedDB) ----------
  const BANCO = "zt-autenticador";
  function abrirBanco() {
    return new Promise((resolve, reject) => {
      if (!raiz.indexedDB) return reject(new Error("sem IndexedDB"));
      const pedido = raiz.indexedDB.open(BANCO, 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore("chaves");
      pedido.onsuccess = () => resolve(pedido.result);
      pedido.onerror = () => reject(pedido.error);
    });
  }
  async function lerChaveAparelho() {
    const banco = await abrirBanco();
    return new Promise((resolve, reject) => {
      const p = banco.transaction("chaves").objectStore("chaves").get("aparelho");
      p.onsuccess = () => resolve(p.result || null);
      p.onerror = () => reject(p.error);
    });
  }
  async function guardarChaveAparelho(chave) {
    const banco = await abrirBanco();
    return new Promise((resolve, reject) => {
      const t = banco.transaction("chaves", "readwrite");
      if (chave) t.objectStore("chaves").put(chave, "aparelho");
      else t.objectStore("chaves").delete("aparelho");
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
    });
  }
  async function chaveDoAparelho() {
    let chave = await lerChaveAparelho();
    if (!chave) {
      chave = await novaChaveAleatoria();
      await guardarChaveAparelho(chave);
    }
    return chave;
  }

  const api = {
    ITERACOES, FORMATO_BACKUP, paraBase64, deBase64, aleatorio, novaChaveAleatoria, derivarChave, cifrar, decifrar,
    criarBackup, ehBackup, abrirBackup, chaveDoAparelho, guardarChaveAparelho,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Cofre = api;
})(typeof window !== "undefined" ? window : globalThis);
