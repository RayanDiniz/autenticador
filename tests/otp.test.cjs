// Testes dos códigos: vetores oficiais do RFC 6238 (TOTP) e RFC 4226 (HOTP), Base32 e links otpauth.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Otp = require("../web/js/otp.js");

const b32 = (s) => Otp.bytesParaBase32(new TextEncoder().encode(s));
// Chaves do apêndice B do RFC 6238 (ASCII de "1234567890" repetido até 20, 32 e 64 bytes).
const SEG = { SHA1: b32("12345678901234567890"), SHA256: b32("12345678901234567890123456789012"), SHA512: b32("1234567890123456789012345678901234567890123456789012345678901234") };

test("Base32: ida e volta e o exemplo do RFC 4648", () => {
  assert.equal(Otp.bytesParaBase32(new TextEncoder().encode("foobar")), "MZXW6YTBOI");
  assert.equal(new TextDecoder().decode(Otp.base32ParaBytes("MZXW6YTBOI======")), "foobar");
  assert.equal(new TextDecoder().decode(Otp.base32ParaBytes("mzxw 6ytb-oi")), "foobar");
  assert.equal(SEG.SHA1, "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  assert.throws(() => Otp.base32ParaBytes("ABC1"));
});

test("HOTP: valores do apêndice D do RFC 4226", async () => {
  const esperado = ["755224", "287082", "359152", "969429", "338314", "254676", "287922", "162583", "399871", "520489"];
  for (let i = 0; i < esperado.length; i++) assert.equal(await Otp.hotp(SEG.SHA1, i), esperado[i], "contador " + i);
});

test("TOTP: tabela do apêndice B do RFC 6238 (8 dígitos, 30 s)", async () => {
  const tabela = [
    [59, "94287082", "46119246", "90693936"],
    [1111111109, "07081804", "68084774", "25091201"],
    [1111111111, "14050471", "67062674", "99943326"],
    [1234567890, "89005924", "91819424", "93441116"],
    [2000000000, "69279037", "90698825", "38618901"],
    [20000000000, "65353130", "77737706", "47863826"],
  ];
  for (const [t, s1, s256, s512] of tabela) {
    const agora = t * 1000;
    assert.equal(await Otp.totp(SEG.SHA1, { agora, digitos: 8, algoritmo: "SHA1" }), s1, "SHA1 " + t);
    assert.equal(await Otp.totp(SEG.SHA256, { agora, digitos: 8, algoritmo: "SHA256" }), s256, "SHA256 " + t);
    assert.equal(await Otp.totp(SEG.SHA512, { agora, digitos: 8, algoritmo: "SHA512" }), s512, "SHA512 " + t);
  }
});

test("TOTP de 6 dígitos são os últimos 6 do de 8", async () => {
  assert.equal(await Otp.totp(SEG.SHA1, { agora: 59000 }), "287082");
});

test("Contagem regressiva e formatação", () => {
  assert.equal(Otp.segundosRestantes(30, 0), 30);
  assert.equal(Otp.segundosRestantes(30, 29000), 1);
  assert.equal(Otp.segundosRestantes(30, 31000), 29);
  assert.equal(Otp.formatar("123456"), "123 456");
  assert.equal(Otp.formatar("12345678"), "1234 5678");
});

test("Link otpauth do exemplo do Google (Key Uri Format)", async () => {
  const r = Otp.lerOtpauth("otpauth://totp/Example:alice@google.com?secret=JBSWY3DPEHPK3PXP&issuer=Example");
  // JBSWY3DPEHPK3PXP tem 16 letras: o mínimo aceito.
  assert.deepEqual(r.conta, { emissor: "Example", conta: "alice@google.com", segredo: "JBSWY3DPEHPK3PXP", tipo: "totp", algoritmo: "SHA1", digitos: 6, periodo: 30, contador: 0 });
  // Código conhecido dessa chave no instante 0.
  assert.equal(await Otp.totp(r.conta.segredo, { agora: 0 }), "282760");
});

test("otpauth: emissor só no parâmetro, espaços, 8 dígitos, SHA256, período 60 e HOTP", () => {
  const a = Otp.lerOtpauth("otpauth://totp/Banco%20X%3A%20maria%40ex.com?secret=jbsw%20y3dp%20ehpk%203pxp&digits=8&algorithm=SHA256&period=60");
  assert.equal(a.conta.emissor, "Banco X");
  assert.equal(a.conta.conta, "maria@ex.com");
  assert.equal(a.conta.segredo, "JBSWY3DPEHPK3PXP");
  assert.equal(a.conta.digitos, 8);
  assert.equal(a.conta.algoritmo, "SHA256");
  assert.equal(a.conta.periodo, 60);
  const b = Otp.lerOtpauth("otpauth://totp/joao?secret=JBSWY3DPEHPK3PXP&issuer=GitHub");
  assert.equal(b.conta.emissor, "GitHub");
  assert.equal(b.conta.conta, "joao");
  const h = Otp.lerOtpauth("otpauth://hotp/Ex:eu?secret=JBSWY3DPEHPK3PXP&counter=7");
  assert.equal(h.conta.tipo, "hotp");
  assert.equal(h.conta.contador, 7);
});

test("otpauth: recusa o que não serve", () => {
  assert.ok(Otp.lerOtpauth("https://site.com").erro);
  assert.ok(Otp.lerOtpauth("otpauth://totp/x?issuer=Y").erro, "sem chave");
  assert.ok(Otp.lerOtpauth("otpauth://totp/x?secret=ABC").erro, "chave curta");
  assert.ok(Otp.lerOtpauth("otpauth://totp/x?secret=JBSWY3DPEHPK3PX1").erro, "letra fora do Base32");
  assert.ok(Otp.lerOtpauth("otpauth://totp/x?secret=JBSWY3DPEHPK3PXP&algorithm=MD5").erro);
  assert.ok(Otp.lerOtpauth("otpauth://totp/x?secret=JBSWY3DPEHPK3PXP&digits=4").erro);
  assert.ok(Otp.lerOtpauth("otpauth://totp/x?secret=JBSWY3DPEHPK3PXP&period=0").erro);
  assert.ok(Otp.lerOtpauth("otpauth://hotp/x?secret=JBSWY3DPEHPK3PXP").erro, "HOTP sem contador");
  assert.ok(Otp.lerOtpauth("otpauth://steam/x?secret=JBSWY3DPEHPK3PXP").erro);
});

test("Montar e ler de novo dá a mesma conta", () => {
  const c = { emissor: "Zé & Cia: Loja", conta: "zé@ex.com", segredo: SEG.SHA1, tipo: "totp", algoritmo: "SHA512", digitos: 7, periodo: 45, contador: 0 };
  assert.deepEqual(Otp.lerOtpauth(Otp.montarOtpauth(c)).conta, c, "emissor com dois-pontos e acento");
  const d = { emissor: "GitHub", conta: "rayan", segredo: SEG.SHA1, tipo: "hotp", algoritmo: "SHA1", digitos: 6, periodo: 30, contador: 12 };
  assert.deepEqual(Otp.lerOtpauth(Otp.montarOtpauth(d)).conta, d);
});

test("mesmaConta: mesma chave é a mesma conta, mesmo com outro nome", () => {
  const a = { emissor: "GitHub", conta: "Rayan", segredo: "JBSWY3DPEHPK3PXP", tipo: "totp", algoritmo: "SHA1", digitos: 6, periodo: 30 };
  assert.ok(Otp.mesmaConta(a, { ...a, emissor: "GitHub ZinidTech", conta: "rayan" }));
  assert.ok(!Otp.mesmaConta(a, { ...a, segredo: "JBSWY3DPEHPK3PXQ" }));
  assert.ok(!Otp.mesmaConta(a, { ...a, digitos: 8 }));
});
