// App de desktop do Autenticador (o mesmo para Linux e Windows).
// Abre a versão web (pasta web/) numa janela, com o Electron travado: sem Node na página,
// sem abrir outros sites e só com a câmera (vídeo, para ler QR code) e a área de transferência (copiar o código).
const { app, BrowserWindow, session, shell } = require("electron");
const path = require("node:path");

// Datas, horas e textos do sistema em português do Brasil.
app.commandLine.appendSwitch("lang", "pt-BR");

const PAGINA = path.join(__dirname, "..", "..", "web", "index.html");
const ICONE = path.join(__dirname, "..", "linux", "icon.png");

function criarJanela() {
  const janela = new BrowserWindow({
    width: 440,
    height: 780,
    minWidth: 360,
    minHeight: 520,
    title: "Autenticador",
    backgroundColor: "#101114",
    icon: process.platform === "linux" ? ICONE : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
    },
  });
  janela.removeMenu();
  // No Windows, a janela não aparece em prints nem em gravações de tela (os códigos ficam protegidos).
  janela.setContentProtection(true);

  // O título da janela fica "Autenticador", mesmo que a página tenha outro.
  janela.on("page-title-updated", (evento) => evento.preventDefault());

  // O app não navega para lugar nenhum: link externo abre no navegador do sistema.
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
  janela.webContents.on("will-navigate", (evento, url) => {
    if (url !== janela.webContents.getURL()) evento.preventDefault();
  });

  janela.loadFile(PAGINA);
}

app.whenReady().then(() => {
  // Só a câmera (vídeo, sem microfone) e copiar para a área de transferência são liberados,
  // e só para a página do próprio app (file://). Localização, notificações, microfone e o resto continuam negados.
  const daPagina = (url) => typeof url === "string" && url.startsWith("file://");
  const soVideo = (tipos) => Array.isArray(tipos) && tipos.length > 0 && tipos.every((t) => t === "video");
  session.defaultSession.setPermissionRequestHandler((conteudo, permissao, responder, detalhes) => {
    const camera = permissao === "media" && soVideo(detalhes && detalhes.mediaTypes);
    responder((camera || permissao === "clipboard-sanitized-write") && daPagina(conteudo.getURL()));
  });
  session.defaultSession.setPermissionCheckHandler((conteudo, permissao, origem, detalhes) =>
    ((permissao === "media" && (!detalhes || !detalhes.mediaType || detalhes.mediaType === "video")) || permissao === "clipboard-sanitized-write") &&
    daPagina((conteudo && conteudo.getURL()) || origem));

  criarJanela();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) criarJanela();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
