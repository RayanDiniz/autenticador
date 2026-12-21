package com.rayandiniz.autenticador;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

/**
 * Salva o arquivo de backup (já cifrado pela página) em Download/Autenticador ZinidTech.
 * Recebe só texto JSON, com nome simples, e nunca lê nada do aparelho.
 */
@CapacitorPlugin(
    name = "Arquivo",
    permissions = { @Permission(alias = "armazenamento", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE }) }
)
public class ArquivoPlugin extends Plugin {

    private static final String PASTA = "Autenticador ZinidTech";
    private static final Pattern NOME_VALIDO = Pattern.compile("^[A-Za-z0-9_-]{1,80}\\.json$");
    private static final int MAX_CARACTERES = 5 * 1024 * 1024;

    @PluginMethod
    public void salvar(PluginCall call) {
        String nome = call.getString("nome", "");
        String texto = call.getString("texto", "");
        if (!NOME_VALIDO.matcher(nome).matches()) {
            call.reject("Nome de arquivo inválido.");
            return;
        }
        if (texto.isEmpty() || texto.length() > MAX_CARACTERES) {
            call.reject("Arquivo vazio ou grande demais.");
            return;
        }
        // Até o Android 9, gravar em Download pede permissão de armazenamento.
        if (Build.VERSION.SDK_INT < 29 && getPermissionState("armazenamento") != PermissionState.GRANTED) {
            requestPermissionForAlias("armazenamento", call, "depoisDaPermissao");
            return;
        }
        gravar(call);
    }

    @PermissionCallback
    private void depoisDaPermissao(PluginCall call) {
        if (getPermissionState("armazenamento") == PermissionState.GRANTED) gravar(call);
        else call.reject("Sem permissão para salvar no aparelho.");
    }

    private void gravar(PluginCall call) {
        String nome = call.getString("nome", "");
        byte[] bytes = call.getString("texto", "").getBytes(StandardCharsets.UTF_8);
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentResolver resolver = getContext().getContentResolver();
                ContentValues valores = new ContentValues();
                valores.put(MediaStore.MediaColumns.DISPLAY_NAME, nome);
                valores.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                valores.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + PASTA);
                valores.put(MediaStore.MediaColumns.IS_PENDING, 1);
                Uri uri = resolver.insert(MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), valores);
                if (uri == null) throw new IllegalStateException("sem uri");
                try (OutputStream saida = resolver.openOutputStream(uri)) {
                    if (saida == null) throw new IllegalStateException("sem saída");
                    saida.write(bytes);
                }
                valores.clear();
                valores.put(MediaStore.MediaColumns.IS_PENDING, 0);
                resolver.update(uri, valores, null, null);
            } else {
                File pasta = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), PASTA);
                if (!pasta.exists() && !pasta.mkdirs()) throw new IllegalStateException("sem pasta");
                File arquivo = new File(pasta, nome);
                try (FileOutputStream saida = new FileOutputStream(arquivo)) {
                    saida.write(bytes);
                }
                MediaScannerConnection.scanFile(getContext(), new String[] { arquivo.getAbsolutePath() }, new String[] { "application/json" }, null);
            }
            JSObject resposta = new JSObject();
            resposta.put("local", "Download/" + PASTA);
            call.resolve(resposta);
        } catch (Exception e) {
            call.reject("Não deu para salvar no aparelho.");
        }
    }
}
