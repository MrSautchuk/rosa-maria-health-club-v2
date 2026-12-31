package br.com.rosamaria.atendimento;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import java.util.Locale;

public class MainActivity extends Activity {
    private static final String PREFS_NAME = "rm_prefs";
    private static final String KEY_BASE_URL = "base_url";

    private static final int COLOR_OBSIDIAN = Color.parseColor("#09090B");
    private static final int COLOR_SURFACE = Color.parseColor("#141417");
    private static final int COLOR_LINE = Color.parseColor("#32302B");
    private static final int COLOR_TEXT = Color.parseColor("#F4F1EA");
    private static final int COLOR_MUTED = Color.parseColor("#A19B90");
    private static final int COLOR_GOLD = Color.parseColor("#D4AF62");
    private static final int COLOR_ON_GOLD = Color.parseColor("#11100C");

    private WebView webView;
    private LinearLayout loadingOverlay;
    private LinearLayout errorOverlay;
    private TextView errorDetailView;
    private boolean hasMainFrameError = false;
    private AppLock appLock;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Bloqueia captura de tela e miniatura do app (dados de saúde).
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(COLOR_OBSIDIAN);

        webView = new WebView(this);
        webView.setBackgroundColor(COLOR_OBSIDIAN);
        configureWebView(webView);
        root.addView(webView, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        loadingOverlay = buildLoadingOverlay();
        root.addView(loadingOverlay, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        errorOverlay = buildErrorOverlay();
        errorOverlay.setVisibility(View.GONE);
        root.addView(errorOverlay, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        // Tela de trava por cima de tudo (ADR-0009); o aviso fixo fica acima da área do app.
        LockOverlay lockOverlay = new LockOverlay(this, () -> appLock.startUnlock(), () -> appLock.startDeviceCredential());
        appLock = new AppLock(this, webView, lockOverlay);
        root.addView(lockOverlay.lockView(), new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.addView(lockOverlay.noticeView(), new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        ));
        column.addView(root, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            0,
            1f
        ));

        // Android 15+ (target 35) desenha de ponta a ponta: o conteúdo recebe padding das barras e do teclado.
        column.setOnApplyWindowInsetsListener((v, insets) -> {
            applySystemInsets(v, insets);
            return insets;
        });
        setContentView(column);
        column.requestApplyInsets();
        webView.clearCache(true);
        loadTargetPage();
    }

    private void configureWebView(WebView view) {
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setUserAgentString("RosaMariaMobileApp/1.0 (Android)");

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(view, false);

        view.setWebChromeClient(new WebChromeClient());
        view.setWebViewClient(new StudioWebViewClient(this));
    }

    private LinearLayout buildLoadingOverlay() {
        LinearLayout container = new LinearLayout(this);
        container.setOrientation(LinearLayout.VERTICAL);
        container.setGravity(Gravity.CENTER);
        container.setBackgroundColor(COLOR_OBSIDIAN);
        int pad = dp(24);
        container.setPadding(pad, pad, pad, pad);

        ProgressBar spinner = new ProgressBar(this);
        spinner.setIndeterminateTintList(ColorStateList.valueOf(COLOR_GOLD));
        container.addView(spinner);

        TextView label = new TextView(this);
        label.setText("Rosa Maria Health Club");
        label.setTextColor(COLOR_TEXT);
        label.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        label.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        lp.topMargin = dp(16);
        container.addView(label, lp);

        TextView sub = new TextView(this);
        sub.setText("Conectando ao serviço de atendimento…");
        sub.setTextColor(COLOR_MUTED);
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        subLp.topMargin = dp(6);
        container.addView(sub, subLp);

        return container;
    }

    private LinearLayout buildErrorOverlay() {
        LinearLayout container = new LinearLayout(this);
        container.setOrientation(LinearLayout.VERTICAL);
        container.setGravity(Gravity.CENTER);
        container.setBackgroundColor(COLOR_OBSIDIAN);
        int pad = dp(24);
        container.setPadding(pad, pad, pad, pad);

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        int cardPad = dp(22);
        card.setPadding(cardPad, cardPad, cardPad, cardPad);
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setColor(COLOR_SURFACE);
        cardBg.setCornerRadius(dp(12));
        cardBg.setStroke(dp(1), COLOR_LINE);
        card.setBackground(cardBg);

        TextView title = new TextView(this);
        title.setText("Não foi possível abrir o atendimento");
        title.setTextColor(COLOR_TEXT);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        card.addView(title);

        errorDetailView = new TextView(this);
        errorDetailView.setTextColor(COLOR_MUTED);
        errorDetailView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        LinearLayout.LayoutParams detailLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        detailLp.topMargin = dp(8);
        card.addView(errorDetailView, detailLp);

        Button retryBtn = makeButton("Tentar novamente", true);
        retryBtn.setOnClickListener(v -> loadTargetPage());
        LinearLayout.LayoutParams btnLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        btnLp.topMargin = dp(18);
        card.addView(retryBtn, btnLp);

        Button configBtn = makeButton("Configurar servidor", false);
        configBtn.setOnClickListener(v -> showServerConfigDialog());
        LinearLayout.LayoutParams cfgLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        cfgLp.topMargin = dp(10);
        card.addView(configBtn, cfgLp);

        container.addView(card, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        ));
        return container;
    }

    private Button makeButton(String text, boolean primary) {
        Button btn = new Button(this);
        btn.setText(text);
        btn.setAllCaps(false);
        btn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        btn.setMinimumHeight(dp(44));

        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(dp(8));
        if (primary) {
            bg.setColor(COLOR_GOLD);
            btn.setTextColor(COLOR_ON_GOLD);
        } else {
            bg.setColor(COLOR_OBSIDIAN);
            bg.setStroke(dp(1), COLOR_LINE);
            btn.setTextColor(COLOR_TEXT);
        }
        btn.setBackground(bg);
        return btn;
    }

    void showErrorState(String detail) {
        hasMainFrameError = true;
        loadingOverlay.setVisibility(View.GONE);
        String msg = "Servidor atual: " + getBaseUrl();
        if (detail != null && !detail.trim().isEmpty()) {
            msg += "\nDetalhe: " + detail.trim();
        }
        errorDetailView.setText(msg);
        errorOverlay.setVisibility(View.VISIBLE);
    }

    void onWebPageFinished() {
        loadingOverlay.setVisibility(View.GONE);
        if (!hasMainFrameError) {
            errorOverlay.setVisibility(View.GONE);
        }
    }

    private void showServerConfigDialog() {
        final EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        input.setText(getBaseUrl());
        input.setHint("https://seu-endereco");
        input.setSelection(input.getText().length());

        FrameLayout wrapper = new FrameLayout(this);
        int pad = dp(20);
        wrapper.setPadding(pad, dp(8), pad, 0);
        wrapper.addView(input);

        new AlertDialog.Builder(this)
            .setTitle("Endereço do servidor")
            .setMessage("Informe a URL do servidor do estúdio (sem /atendimento no final):")
            .setView(wrapper)
            .setPositiveButton("Salvar e conectar", (dialog, which) -> {
                String typed = input.getText().toString().trim();
                if (typed.regionMatches(true, 0, "http://", 0, 7) && !isLocalDevHost(extractHost(typed))) {
                    Toast.makeText(this, "Endereço trocado para https:// (http só vale para o próprio aparelho).", Toast.LENGTH_LONG).show();
                }
                String normalized = normalizeBaseUrl(typed);
                if (!normalized.isEmpty()) {
                    SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                    prefs.edit().putString(KEY_BASE_URL, normalized).apply();
                    loadTargetPage();
                }
            })
            .setNeutralButton("Usar padrão", (dialog, which) -> {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                prefs.edit().remove(KEY_BASE_URL).apply();
                loadTargetPage();
            })
            .setNegativeButton("Cancelar", null)
            .show();
    }

    private void loadTargetPage() {
        hasMainFrameError = false;
        errorOverlay.setVisibility(View.GONE);
        loadingOverlay.setVisibility(View.VISIBLE);

        webView.loadUrl(getBaseUrl() + "/atendimento");
    }

    private String getBaseUrl() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        String saved = prefs.getString(KEY_BASE_URL, null);
        String raw = (saved == null || saved.trim().isEmpty()) ? ServerConfig.DEFAULT_BASE_URL : saved;
        String normalized = normalizeBaseUrl(raw);
        return normalized.isEmpty() ? ServerConfig.DEFAULT_BASE_URL : normalized;
    }

    String getConfiguredHost() {
        Uri u = Uri.parse(getBaseUrl());
        return u.getHost() == null ? "" : u.getHost().toLowerCase(Locale.US);
    }

    private static String normalizeBaseUrl(String raw) {
        if (raw == null) return "";
        String url = raw.trim();
        if (url.isEmpty()) return "";
        if (url.regionMatches(true, 0, "http://", 0, 7) && !isLocalDevHost(extractHost(url))) {
            url = "https://" + url.substring(7);
        } else if (!url.regionMatches(true, 0, "http://", 0, 7) && !url.regionMatches(true, 0, "https://", 0, 8)) {
            url = "https://" + url;
        }
        while (url.endsWith("/")) {
            url = url.substring(0, url.length() - 1);
        }
        if (url.endsWith("/atendimento")) {
            url = url.substring(0, url.length() - "/atendimento".length());
        }
        while (url.endsWith("/")) {
            url = url.substring(0, url.length() - 1);
        }
        return url;
    }

    void openExternal(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException ignored) {
            // Nenhum app disponível para abrir o link externo.
        }
    }

    static String extractHost(String rawUrl) {
        if (rawUrl == null || rawUrl.isEmpty()) return "";
        Uri parsed = Uri.parse(rawUrl);
        return parsed.getHost() == null ? "" : parsed.getHost().toLowerCase(Locale.US);
    }

    // Único endereço em texto claro (http) permitido: o próprio aparelho e o emulador Android.
    static boolean isLocalDevHost(String host) {
        return "localhost".equals(host) || "127.0.0.1".equals(host) || "10.0.2.2".equals(host);
    }

    private static void applySystemInsets(View v, WindowInsets insets) {
        int left;
        int top;
        int right;
        int bottom;
        if (Build.VERSION.SDK_INT >= 30) {
            Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
            Insets ime = insets.getInsets(WindowInsets.Type.ime());
            left = bars.left;
            top = bars.top;
            right = bars.right;
            bottom = Math.max(bars.bottom, ime.bottom);
        } else {
            left = insets.getSystemWindowInsetLeft();
            top = insets.getSystemWindowInsetTop();
            right = insets.getSystemWindowInsetRight();
            bottom = insets.getSystemWindowInsetBottom();
        }
        v.setPadding(left, top, right, bottom);
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value,
            getResources().getDisplayMetrics()
        ));
    }

    @Override
    protected void onStart() {
        super.onStart();
        appLock.onStart();
    }

    @Override
    protected void onResume() {
        super.onResume();
        appLock.onResume();
    }

    @Override
    protected void onStop() {
        super.onStop();
        appLock.onStop();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        appLock.onActivityResult(requestCode, resultCode);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    @Override
    public void onBackPressed() {
        if (appLock.isLocked()) {
            // Trancado: o botão voltar não navega na página escondida; só manda o app para segundo plano.
            moveTaskToBack(true);
            return;
        }
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
