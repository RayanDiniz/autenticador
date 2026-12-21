// Códigos de verificação em duas etapas: TOTP (RFC 6238) e HOTP (RFC 4226), Base32 (RFC 4648)
// e links otpauth:// (os que vêm no QR code dos sites). Sem tela: usado pelo app (window.Otp) e pelos testes (require).
(function (raiz) {
  "use strict";

  const ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const ALGORITMOS = { SHA1: "SHA-1", SHA256: "SHA-256", SHA512: "SHA-512" };
  const sutil = () => (raiz.crypto || globalThis.crypto).subtle;

  // Tira espaços, hífens e "=" do fim; aceita minúsculas. Devolve "" se tiver letra fora do Base32.
  function normalizarSegredo(texto) {
    const limpo = String(texto == null ? "" : texto).toUpperCase().replace(/[\s-]/g, "").replace(/=+$/, "");
    return /^[A-Z2-7]*$/.test(limpo) ? limpo : "";
  }

  function base32ParaBytes(texto) {
    const limpo = normalizarSegredo(texto);
    if (!limpo && String(texto || "").trim()) throw new Error("Base32 inválido");
    const saida = [];
    let buffer = 0;
    let bits = 0;
    for (const c of limpo) {
      buffer = (buffer << 5) | ALFABETO.indexOf(c);
      bits += 5;
      if (bits >= 8) {
        bits -= 8;
        saida.push((buffer >> bits) & 0xff);
      }
    }
    return new Uint8Array(saida);
  }

  function bytesParaBase32(bytes) {
    let saida = "";
    let buffer = 0;
    let bits = 0;
    for (const b of bytes) {
      buffer = (buffer << 8) | b;
      bits += 8;
      while (bits >= 5) {
        bits -= 5;
        saida += ALFABETO[(buffer >> bits) & 31];
      }
    }
    if (bits > 0) saida += ALFABETO[(buffer << (5 - bits)) & 31];
    return saida;
  }

  // HOTP: HMAC do contador (8 bytes, big-endian), corte dinâmico e os últimos N dígitos.
  async function hotp(segredo, contador, opcoes) {
    const o = opcoes || {};
    const digitos = o.digitos || 6;
    const algoritmo = ALGORITMOS[o.algoritmo || "SHA1"] || "SHA-1";
    const chaveBytes = typeof segredo === "string" ? base32ParaBytes(segredo) : segredo;
    const chave = await sutil().importKey("raw", chaveBytes, { name: "HMAC", hash: algoritmo }, false, ["sign"]);
    const msg = new Uint8Array(8);
    let c = BigInt(contador);
    for (let i = 7; i >= 0; i--) {
      msg[i] = Number(c & 0xffn);
      c >>= 8n;
    }
    const h = new Uint8Array(await sutil().sign("HMAC", chave, msg));
    const corte = h[h.length - 1] & 0x0f;
    const numero = ((h[corte] & 0x7f) << 24) | (h[corte + 1] << 16) | (h[corte + 2] << 8) | h[corte + 3];
    return String(numero % 10 ** digitos).padStart(digitos, "0");
  }

  function passo(periodo, agoraMs) {
    return Math.floor((agoraMs == null ? Date.now() : agoraMs) / 1000 / (periodo || 30));
  }

  async function totp(segredo, opcoes) {
    const o = opcoes || {};
    return hotp(segredo, passo(o.periodo || 30, o.agora), o);
  }

  // Segundos até o código trocar (1 a período).
  function segundosRestantes(periodo, agoraMs) {
    const p = periodo || 30;
    const s = (agoraMs == null ? Date.now() : agoraMs) / 1000;
    return p - (s % p);
  }

  // "123456" -> "123 456"; "12345678" -> "1234 5678"; 7 dígitos -> "123 4567"
  function formatar(codigo) {
    const c = String(codigo);
    const meio = Math.floor(c.length / 2);
    return c.slice(0, meio) + " " + c.slice(meio);
  }

  function inteiro(valor, padrao, min, max) {
    if (valor == null || valor === "") return padrao;
    if (!/^\d+$/.test(String(valor))) return null;
    const n = Number(valor);
    return n >= min && n <= max ? n : null;
  }

  // Confere e completa uma conta. Devolve { conta } ou { erro } com a frase para a tela.
  function validarConta(dados) {
    const d = dados || {};
    const segredo = normalizarSegredo(d.segredo);
    if (!segredo) return { erro: "A chave secreta só pode ter letras de A a Z e números de 2 a 7." };
    if (segredo.length < 16) return { erro: "A chave secreta está curta demais. Confira se copiou ela inteira." };
    if (segredo.length > 1024) return { erro: "A chave secreta é longa demais." };
    const tipo = (d.tipo || "totp").toLowerCase();
    if (tipo !== "totp" && tipo !== "hotp") return { erro: "Tipo de código não aceito." };
    const algoritmo = String(d.algoritmo || "SHA1").toUpperCase().replace("-", "");
    if (!ALGORITMOS[algoritmo]) return { erro: "Algoritmo não aceito. Use SHA1, SHA256 ou SHA512." };
    const digitos = inteiro(d.digitos, 6, 6, 8);
    if (digitos === null) return { erro: "O código precisa ter de 6 a 8 dígitos." };
    const periodo = inteiro(d.periodo, 30, 10, 300);
    if (periodo === null) return { erro: "O tempo de troca precisa ficar entre 10 e 300 segundos." };
    const contador = inteiro(d.contador, 0, 0, Number.MAX_SAFE_INTEGER);
    if (contador === null) return { erro: "Contador inválido." };
    const emissor = String(d.emissor || "").trim().slice(0, 80);
    const conta = String(d.conta || "").trim().slice(0, 120);
    if (!emissor && !conta) return { erro: "Dê um nome para a conta, como o site ou o seu e-mail." };
    return { conta: { emissor, conta, segredo, tipo, algoritmo, digitos, periodo, contador } };
  }

  // otpauth://totp/Emissor:conta?secret=...&issuer=...&algorithm=SHA1&digits=6&period=30
  function lerOtpauth(texto) {
    let u;
    try {
      u = new URL(String(texto || "").trim());
    } catch (e) {
      return { erro: "Esse QR code não é de um autenticador." };
    }
    if (u.protocol !== "otpauth:") return { erro: "Esse QR code não é de um autenticador." };
    // Em otpauth://totp/x, alguns navegadores põem "totp" em host e outros em pathname.
    let tipo = (u.host || "").toLowerCase();
    let caminho = u.pathname || "";
    if (!tipo) {
      const m = /^\/*([^/]+)\/?(.*)$/.exec(caminho);
      tipo = m ? m[1].toLowerCase() : "";
      caminho = m ? m[2] : "";
    }
    if (tipo !== "totp" && tipo !== "hotp") return { erro: "Tipo de código não aceito: " + (tipo || "vazio") + "." };
    let rotulo = "";
    try {
      rotulo = decodeURIComponent(caminho.replace(/^\/+/, ""));
    } catch (e) {
      rotulo = caminho.replace(/^\/+/, "");
    }
    let emissor = "";
    let conta = rotulo;
    const doisPontos = rotulo.indexOf(":");
    if (doisPontos >= 0) {
      emissor = rotulo.slice(0, doisPontos).trim();
      conta = rotulo.slice(doisPontos + 1).trim();
    }
    const p = u.searchParams;
    const doParametro = (p.get("issuer") || "").trim();
    if (doParametro) {
      // O parâmetro issuer vale mais que o rótulo; se o rótulo começa com ele (mesmo com ":" no nome), o resto é a conta.
      if (rotulo.startsWith(doParametro + ":")) conta = rotulo.slice(doParametro.length + 1).trim();
      emissor = doParametro;
    }
    if (tipo === "hotp" && !p.has("counter")) return { erro: "O QR code de HOTP veio sem o contador." };
    return validarConta({
      tipo,
      emissor,
      conta,
      segredo: p.get("secret"),
      algoritmo: p.get("algorithm") || "SHA1",
      digitos: p.get("digits"),
      periodo: p.get("period"),
      contador: p.get("counter"),
    });
  }

  function montarOtpauth(c) {
    const rotulo = encodeURIComponent(c.emissor ? c.emissor + ":" + c.conta : c.conta);
    const p = new URLSearchParams({ secret: c.segredo });
    if (c.emissor) p.set("issuer", c.emissor);
    p.set("algorithm", c.algoritmo || "SHA1");
    p.set("digits", String(c.digitos || 6));
    if (c.tipo === "hotp") p.set("counter", String(c.contador || 0));
    else p.set("period", String(c.periodo || 30));
    return "otpauth://" + (c.tipo || "totp") + "/" + rotulo + "?" + p.toString();
  }

  // Mesma conta = mesma chave e mesmo jeito de gerar o código (o nome pode ter sido trocado no app).
  function mesmaConta(a, b) {
    return a.segredo === b.segredo && (a.tipo || "totp") === (b.tipo || "totp") &&
      (a.algoritmo || "SHA1") === (b.algoritmo || "SHA1") && (a.digitos || 6) === (b.digitos || 6) &&
      ((a.tipo || "totp") === "hotp" || (a.periodo || 30) === (b.periodo || 30));
  }

  const api = { normalizarSegredo, base32ParaBytes, bytesParaBase32, hotp, totp, passo, segundosRestantes, formatar, validarConta, lerOtpauth, montarOtpauth, mesmaConta };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Otp = api;
})(typeof window !== "undefined" ? window : globalThis);
