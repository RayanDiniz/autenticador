package com.rayandiniz.autenticador;

import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Plugin do próprio app: salva o arquivo de backup em Download.
        registerPlugin(ArquivoPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Os códigos não aparecem em prints, gravações de tela nem na lista de apps recentes.
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
    }
}
