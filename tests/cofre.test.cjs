// Testes do cofre: cifrar e decifrar, chave errada, dados alterados e backup com senha.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Cofre = require("../web/js/cofre.js");

const contas = [{ emissor: "GitHub", conta: "rayan", segredo: "JBSWY3DPEHPK3PXP", tipo: "totp", algoritmo: "SHA1", digitos: 6, periodo: 30, contador: 0 }];

test("cifra e decifra com a chave aleatória do aparelho", async () => {
  const chave = await Cofre.novaChaveAleatoria();
  const caixa = await Cofre.cifrar(chave, { contas }, "cofre");
  assert.ok(!caixa.dados.includes("JBSWY3DPEHPK3PXP") && !Buffer.from(caixa.dados, "base64").toString().includes("JBSW"));
  assert.deepEqual(await Cofre.decifrar(chave, caixa, "cofre"), { contas });
  await assert.rejects(Cofre.decifrar(chave, caixa, "backup"), "outro uso não abre");
  await assert.rejects(Cofre.decifrar(await Cofre.novaChaveAleatoria(), caixa, "cofre"), "outra chave não abre");
});

test("a chave do aparelho não pode ser exportada", async () => {
  const chave = await Cofre.novaChaveAleatoria();
  assert.equal(chave.extractable, false);
  await assert.rejects(crypto.subtle.exportKey("raw", chave));
});

test("PIN: mesma senha e sal abrem, senha errada não", async () => {
  const sal = Cofre.aleatorio(16);
  const c1 = await Cofre.derivarChave("123456", sal, 1000);
  const caixa = await Cofre.cifrar(c1, { contas }, "cofre");
  assert.deepEqual(await Cofre.decifrar(await Cofre.derivarChave("123456", sal, 1000), caixa, "cofre"), { contas });
  await assert.rejects(Cofre.decifrar(await Cofre.derivarChave("123457", sal, 1000), caixa, "cofre"));
});

test("dado alterado é recusado (AES-GCM confere a integridade)", async () => {
  const chave = await Cofre.novaChaveAleatoria();
  const caixa = await Cofre.cifrar(chave, { contas }, "cofre");
  const b = Cofre.deBase64(caixa.dados);
  b[0] ^= 1;
  await assert.rejects(Cofre.decifrar(chave, { iv: caixa.iv, dados: Cofre.paraBase64(b) }, "cofre"));
});

test("backup: abre com a senha certa e não com a errada", async () => {
  const backup = await Cofre.criarBackup(contas, "senha boa 123", Date.UTC(2026, 11, 21));
  assert.equal(backup.formato, "zinidtech-autenticador-backup");
  assert.equal(backup.kdf.iteracoes, 600000);
  assert.equal(backup.quantidade, 1);
  assert.ok(!JSON.stringify(backup).includes("JBSWY3DPEHPK3PXP"), "a chave não aparece no arquivo");
  const json = JSON.parse(JSON.stringify(backup));
  assert.deepEqual(await Cofre.abrirBackup(json, "senha boa 123"), contas);
  await assert.rejects(Cofre.abrirBackup(json, "senha errada"), /senha/);
  await assert.rejects(Cofre.abrirBackup({ ...json, versao: 2 }, "senha boa 123"), /formato/);
  await assert.rejects(Cofre.abrirBackup({ ...json, kdf: { ...json.kdf, iteracoes: 10 } }, "senha boa 123"), /formato/);
  assert.ok(Cofre.ehBackup(json) && !Cofre.ehBackup({ contas }));
});
