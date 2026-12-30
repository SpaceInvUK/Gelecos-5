package com.geleco5.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/** O jogo é o site: esta tela só o mostra inteiro, guarda o que não pode se perder e cuida do que é do Android. */
public class MainActivity extends Activity {
    private static final long RETRY = 4000, SLEEPY = 7000;
    private static final String SCHEME = Uri.parse(BuildConfig.SITE).getScheme(); // https, menos nos testes
    private final Handler clock = new Handler(Looper.getMainLooper());
    /** Endereços em que o app confia: o do jogo e, se ele mudar de casa, aquele para onde o próprio jogo mandar. */
    private final Set<String> homes = new HashSet<>();
    private FrameLayout root;
    private WebView web;
    private LinearLayout cover;
    private TextView say;
    private Button again;
    private boolean broken;
    private Videos videos;
    /** Resultado de um vídeo que a página ainda não recebeu. */
    private String news;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        homes.add(Uri.parse(BuildConfig.SITE).getHost());
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.ceu));
        videos = new Videos(this, how -> { news = how; tell(); });
        web = new WebView(this);
        setUp(web);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        root.addView(cover(), new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        fitBars();
        if (Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        load(address(getIntent()));
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.getData() != null) load(address(intent));
    }

    /** O jogo, com o código da sala quando o app foi aberto por um convite. */
    private static String address(Intent intent) {
        Uri link = intent.getData();
        String room = link != null && link.isHierarchical() ? link.getQueryParameter("sala") : null;
        room = room == null ? "" : room.toUpperCase(Locale.ROOT).replaceAll("[^A-Z]", "");
        return BuildConfig.SITE + "/" + (room.length() == 4 ? "?sala=" + room : "");
    }

    @SuppressLint("SetJavaScriptEnabled") // só abre o próprio jogo
    private void setUp(WebView view) {
        WebSettings s = view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100); // o tabuleiro tem medidas próprias: letras maiores do sistema quebrariam as fileiras
        s.setUserAgentString(s.getUserAgentString() + " GelecosApp/" + BuildConfig.VERSION_NAME);
        view.setBackgroundColor(Color.TRANSPARENT);
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        view.addJavascriptInterface(new Bridge(), "GelecosApp");
        view.setWebViewClient(new Guide());
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
    }

    /** Capa com o geleco: fica na frente até o jogo aparecer, em vez de uma página de erro. */
    private View cover() {
        cover = new LinearLayout(this);
        cover.setOrientation(LinearLayout.VERTICAL);
        cover.setGravity(Gravity.CENTER);
        cover.setBackgroundColor(getColor(R.color.ceu));
        cover.setClickable(true);
        int unit = Math.round(getResources().getDisplayMetrics().density * 8);
        ImageView face = new ImageView(this);
        face.setImageResource(R.drawable.icone_frente);
        cover.addView(face, new LinearLayout.LayoutParams(unit * 24, unit * 24));
        say = new TextView(this);
        say.setTextColor(getColor(R.color.tinta));
        say.setTextSize(18);
        say.setGravity(Gravity.CENTER);
        say.setPadding(unit * 4, 0, unit * 4, unit * 2);
        cover.addView(say, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        again = new Button(this);
        again.setText(R.string.de_novo);
        again.setOnClickListener(v -> reload());
        cover.addView(again, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return cover;
    }

    private void load(String url) {
        clock.removeCallbacksAndMessages(null);
        broken = false;
        say.setText(R.string.abrindo);
        again.setVisibility(View.INVISIBLE);
        cover.setVisibility(View.VISIBLE);
        web.loadUrl(url);
        clock.postDelayed(this::look, 250);
    }
    private void reload() {
        String now = web.getUrl();
        load(now != null && trusted(Uri.parse(now)) ? now : address(getIntent()));
    }
    /** O jogo já desenhou a primeira tela? A partir daí, ele mesmo avisa o que estiver acontecendo. */
    private void look() {
        if (broken) return;
        web.evaluateJavascript("!!document.querySelector('#app')", yes -> {
            if (broken || isDestroyed()) return;
            if ("true".equals(yes)) { clock.removeCallbacksAndMessages(null); cover.setVisibility(View.GONE); tell(); }
            else clock.postDelayed(this::look, 250);
        });
    }
    private void failed() {
        broken = true;
        clock.removeCallbacksAndMessages(null);
        cover.setVisibility(View.VISIBLE);
        say.setText(R.string.sem_rede);
        again.setVisibility(View.VISIBLE);
        clock.postDelayed(this::reload, RETRY);
    }

    /** Conta ao jogo como terminou o vídeo. Se a página estiver recarregando, espera por ela: a moeda não se perde. */
    private void tell() {
        if (news == null || isDestroyed()) return;
        web.evaluateJavascript("!!(window.gelecosVideo && gelecosVideo('" + news + "'))", heard -> { if ("true".equals(heard)) news = null; });
    }

    private boolean trusted(Uri uri) { return SCHEME.equals(uri.getScheme()) && homes.contains(uri.getHost()); }

    private class Guide extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri uri = req.getUrl();
            if (!req.isForMainFrame()) return true;
            if (req.isRedirect() && SCHEME.equals(uri.getScheme())) homes.add(uri.getHost()); // só o próprio jogo redireciona: mudou de casa
            if (trusted(uri) && !"/privacidade.html".equals(uri.getPath())) return false;
            open(uri);
            return true;
        }
        @Override public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
            if (req.isForMainFrame()) failed();
        }
        @Override public void onReceivedHttpError(WebView view, WebResourceRequest req, WebResourceResponse res) {
            if (req.isForMainFrame() && res.getStatusCode() >= 500) wait(view);
        }
        /** Página que não é o jogo: a hospedagem está ligando. Tenta de novo daqui a pouco. */
        @Override public void onPageFinished(WebView view, String url) { if (!broken && cover.getVisibility() == View.VISIBLE) wait(view); }
        private void wait(WebView view) { clock.postDelayed(MainActivity.this::reload, SLEEPY); }
        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            clock.removeCallbacksAndMessages(null);
            root.removeView(web);
            web.destroy();
            recreate(); // faltou memória: o jogo volta para a mesma sala sozinho
            return true;
        }
    }

    private void open(Uri uri) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE)); }
        catch (ActivityNotFoundException e) { /* aparelho sem navegador */ }
    }

    /** O que o jogo pode pedir ao Android. */
    private class Bridge {
        private final SharedPreferences box = getSharedPreferences("jogo", MODE_PRIVATE);
        @JavascriptInterface public void keep(String key, String value) {
            if (key != null && key.matches("[a-z]{1,20}") && value != null && value.length() < 20_000) box.edit().putString(key, value).apply();
        }
        @JavascriptInterface public String kept(String key) { return box.getString(key, null); }
        @JavascriptInterface public void video() { runOnUiThread(videos::watch); }
        @JavascriptInterface public boolean hasChoices() { return videos.hasChoices(); }
        @JavascriptInterface public void choices() { runOnUiThread(videos::choices); }
        @JavascriptInterface public void share(String text) {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> startActivity(Intent.createChooser(send, null)));
        }
    }

    /** Barras do sistema, recorte da câmera e teclado não cobrem o jogo. */
    private void fitBars() {
        if (Build.VERSION.SDK_INT < 30) return; // nos antigos, o Android já faz isso
        getWindow().setDecorFitsSystemWindows(false);
        root.setOnApplyWindowInsetsListener((v, all) -> {
            Insets edge = all.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(edge.left, edge.top, edge.right, edge.bottom);
            return WindowInsets.CONSUMED;
        });
    }

    private void goBack() {
        if (cover.getVisibility() == View.VISIBLE) { moveTaskToBack(true); return; }
        web.evaluateJavascript("!!(window.gelecosBack && gelecosBack())", did -> { if (!"true".equals(did)) moveTaskToBack(true); });
    }
    /** Só até o Android 12; do 13 em diante vale o aviso registrado em onCreate. */
    @SuppressLint("GestureBackNavigation") @SuppressWarnings("deprecation") @Override public void onBackPressed() { goBack(); }

    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() {
        clock.removeCallbacksAndMessages(null);
        web.destroy();
        super.onDestroy();
    }
}
