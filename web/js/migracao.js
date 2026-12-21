// Importa contas do Google Authenticator: a tela "Transferir contas" dele mostra QR codes
// otpauth-migration://offline?data=... com as contas num protobuf (MigrationPayload).
// Também monta esse link (só para os testes). Usado pelo app (window.Migracao) e pelos testes (require).
(function (raiz) {
  "use strict";
  const Otp = raiz.Otp || (typeof require === "function" ? require("./otp.js") : null);

  const ALGO = { 0: "SHA1", 1: "SHA1", 2: "SHA256", 3: "SHA512" }; // 4 = MD5, não aceito
  const DIGITOS = { 0: 6, 1: 6, 2: 8 };
  const TIPO = { 0: "totp", 1: "hotp", 2: "totp" };

  function deBase64(b64) {
    // No link, "+" pode chegar como espaço, e às vezes vem em base64 de URL.
    const limpo = String(b64 || "").replace(/ /g, "+").replace(/-/g, "+").replace(/_/g, "/");
    const s = atob(limpo + "===".slice((limpo.length + 3) % 4));
    const b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return b;
  }

  // Leitor mínimo de protobuf: varint (tipo 0) e bytes (tipo 2). Outros tipos são pulados.
  function lerCampos(bytes) {
    const campos = [];
    let i = 0;
    function varint() {
      let valor = 0n;
      let desloca = 0n;
      for (;;) {
        if (i >= bytes.length) throw new Error("fim");
        const b = bytes[i++];
        valor |= BigInt(b & 0x7f) << desloca;
        if (!(b & 0x80)) return valor;
        desloca += 7n;
        if (desloca > 63n) throw new Error("varint");
      }
    }
    while (i < bytes.length) {
      const chave = Number(varint());
      const numero = chave >> 3;
      const tipo = chave & 7;
      if (tipo === 0) campos.push({ numero, valor: varint() });
      else if (tipo === 2) {
        const n = Number(varint());
        if (i + n > bytes.length) throw new Error("tamanho");
        campos.push({ numero, bytes: bytes.subarray(i, i + n) });
        i += n;
      } else if (tipo === 1) i += 8;
      else if (tipo === 5) i += 4;
      else throw new Error("tipo");
    }
    return campos;
  }

  const utf8 = (b) => new TextDecoder().decode(b);

  // Devolve { contas, ignoradas, lote: { indice, total } } ou { erro }.
  function lerMigracao(texto) {
    let u;
    try {
      u = new URL(String(texto || "").trim());
    } catch (e) {
      return { erro: "Esse QR code não é de transferência de contas." };
    }
    if (u.protocol !== "otpauth-migration:") return { erro: "Esse QR code não é de transferência de contas." };
    const m = /[?&]data=([^&]+)/.exec(u.search);
    if (!m) return { erro: "O QR code de transferência veio vazio." };
    let campos;
    try {
      campos = lerCampos(deBase64(decodeURIComponent(m[1])));
    } catch (e) {
      return { erro: "Não consegui ler esse QR code de transferência." };
    }
    const contas = [];
    let ignoradas = 0;
    let indice = 0;
    let total = 1;
    for (const c of campos) {
      if (c.numero === 3 && c.valor != null) total = Number(c.valor) || 1;
      if (c.numero === 4 && c.valor != null) indice = Number(c.valor);
      if (c.numero !== 1 || !c.bytes) continue;
      const p = { segredo: null, nome: "", emissor: "", algoritmo: 0, digitos: 0, tipo: 0, contador: 0n };
      try {
        for (const f of lerCampos(c.bytes)) {
          if (f.numero === 1 && f.bytes) p.segredo = f.bytes;
          else if (f.numero === 2 && f.bytes) p.nome = utf8(f.bytes);
          else if (f.numero === 3 && f.bytes) p.emissor = utf8(f.bytes);
          else if (f.numero === 4 && f.valor != null) p.algoritmo = Number(f.valor);
          else if (f.numero === 5 && f.valor != null) p.digitos = Number(f.valor);
          else if (f.numero === 6 && f.valor != null) p.tipo = Number(f.valor);
          else if (f.numero === 7 && f.valor != null) p.contador = f.valor;
        }
      } catch (e) {
        ignoradas++;
        continue;
      }
      if (!p.segredo || !(p.algoritmo in ALGO) || !(p.digitos in DIGITOS) || !(p.tipo in TIPO)) { ignoradas++; continue; }
      // O nome costuma vir como "Emissor:conta".
      let conta = p.nome;
      let emissor = p.emissor;
      const dp = conta.indexOf(":");
      if (dp >= 0) {
        if (!emissor) emissor = conta.slice(0, dp).trim();
        conta = conta.slice(dp + 1).trim();
      }
      const r = Otp.validarConta({
        tipo: TIPO[p.tipo], emissor, conta, segredo: Otp.bytesParaBase32(p.segredo),
        algoritmo: ALGO[p.algoritmo], digitos: DIGITOS[p.digitos], contador: String(p.contador),
      });
      if (r.conta) contas.push(r.conta); else ignoradas++;
    }
    if (!contas.length && !ignoradas) return { erro: "O QR code de transferência veio sem contas." };
    return { contas, ignoradas, lote: { indice, total } };
  }

  // ---------- Montar (testes) ----------
  function varintBytes(n) {
    const out = [];
    let v = BigInt(n);
    do {
      let b = Number(v & 0x7fn);
      v >>= 7n;
      if (v) b |= 0x80;
      out.push(b);
    } while (v);
    return out;
  }
  function campoBytes(numero, bytes) { return [...varintBytes((numero << 3) | 2), ...varintBytes(bytes.length), ...bytes]; }
  function campoVarint(numero, valor) { return [...varintBytes(numero << 3), ...varintBytes(valor)]; }

  function montarMigracao(contas, lote) {
    const enc = new TextEncoder();
    const algo = { SHA1: 1, SHA256: 2, SHA512: 3 };
    let corpo = [];
    for (const c of contas) {
      const p = [
        ...campoBytes(1, Otp.base32ParaBytes(c.segredo)),
        ...campoBytes(2, enc.encode(c.emissor ? c.emissor + ":" + c.conta : c.conta)),
        ...campoBytes(3, enc.encode(c.emissor || "")),
        ...campoVarint(4, algo[c.algoritmo || "SHA1"]),
        ...campoVarint(5, c.digitos === 8 ? 2 : 1),
        ...campoVarint(6, c.tipo === "hotp" ? 1 : 2),
        ...campoVarint(7, c.contador || 0),
      ];
      corpo = corpo.concat(campoBytes(1, p));
    }
    const l = lote || { indice: 0, total: 1 };
    corpo = corpo.concat(campoVarint(2, 1), campoVarint(3, l.total), campoVarint(4, l.indice), campoVarint(5, 12345));
    let s = "";
    for (const b of corpo) s += String.fromCharCode(b);
    return "otpauth-migration://offline?data=" + encodeURIComponent(btoa(s));
  }

  const api = { lerMigracao, montarMigracao };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Migracao = api;
})(typeof window !== "undefined" ? window : globalThis);
