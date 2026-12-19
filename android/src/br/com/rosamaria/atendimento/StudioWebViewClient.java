package br.com.rosamaria.atendimento;

import android.net.Uri;
import android.net.http.SslError;
import android.webkit.SslErrorHandler;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.util.Locale;

final class StudioWebViewClient extends WebViewClient {
    private final MainActivity activity;

    StudioWebViewClient(MainActivity activity) {
        this.activity = activity;
    }

    @Override
    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (uri == null) return false;
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.US);
        if (!"http".equals(scheme) && !"https".equals(scheme)) {
            activity.openExternal(uri);
            return true;
        }
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.US);
        String currentHost = activity.getConfiguredHost();
        if (!host.isEmpty() && !host.equals(currentHost)) {
            activity.openExternal(uri);
            return true;
        }
        return false;
    }

    @Override
    public void onReceivedSslError(WebView v, SslErrorHandler handler, SslError error) {
        String host = MainActivity.extractHost(error != null ? error.getUrl() : null);
        if (MainActivity.isPrivateLanHost(host)) {
            handler.proceed();
        } else {
            handler.cancel();
        }
    }

    @Override
    public void onReceivedError(WebView v, WebResourceRequest request, WebResourceError error) {
        if (request != null && request.isForMainFrame()) {
            CharSequence desc = error != null ? error.getDescription() : "";
            activity.showErrorState(desc != null ? desc.toString() : "Erro de conexão");
        }
    }

    @Override
    public void onReceivedHttpError(WebView v, WebResourceRequest request, WebResourceResponse errorResponse) {
        if (request != null && request.isForMainFrame() && errorResponse != null && errorResponse.getStatusCode() >= 502) {
            activity.showErrorState("Servidor indisponível (HTTP " + errorResponse.getStatusCode() + ")");
        }
    }

    @Override
    public void onPageFinished(WebView v, String url) {
        activity.onWebPageFinished();
    }
}
