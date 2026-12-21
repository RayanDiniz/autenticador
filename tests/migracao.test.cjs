// Testes da importação do Google Authenticator (otpauth-migration).
const { test } = require("node:test");
const assert = require("node:assert/strict");
globalThis.Otp = require("../web/js/otp.js");
const Migracao = require("../web/js/migracao.js");

const contas = [
  { emissor: "GitHub", conta: "rayan", segredo: "JBSWY3DPEHPK3PXP", tipo: "totp", algoritmo: "SHA1", digitos: 6, periodo: 30, contador: 0 },
  { emissor: "Banco", conta: "maria@ex.com", segredo: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", tipo: "totp", algoritmo: "SHA256", digitos: 8, periodo: 30, contador: 0 },
  { emissor: "", conta: "chave antiga", segredo: "MZXW6YTBOJUWU23MNU52GC3TFOVXGK3T", tipo: "hotp", algoritmo: "SHA1", digitos: 6, periodo: 30, contador: 300 },
];

test("lê de volta as contas de um QR de transferência", () => {
  const r = Migracao.lerMigracao(Migracao.montarMigracao(contas, { indice: 1, total: 2 }));
  assert.equal(r.ignoradas, 0);
  assert.deepEqual(r.lote, { indice: 1, total: 2 });
  assert.deepEqual(r.contas, contas);
});

test("aceita o + que virou espaço e base64 de URL", () => {
  const link = Migracao.montarMigracao(contas);
  const dados = decodeURIComponent(link.split("data=")[1]);
  assert.equal(Migracao.lerMigracao("otpauth-migration://offline?data=" + dados.replace(/\+/g, " ")).contas.length, 3);
  assert.equal(Migracao.lerMigracao("otpauth-migration://offline?data=" + dados.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")).contas.length, 3);
});

test("recusa link quebrado ou de outro tipo", () => {
  assert.ok(Migracao.lerMigracao("otpauth://totp/x?secret=JBSWY3DPEHPK3PXP").erro);
  assert.ok(Migracao.lerMigracao("otpauth-migration://offline").erro);
  assert.ok(Migracao.lerMigracao("otpauth-migration://offline?data=%2F%2F%2F%2F").erro);
});
