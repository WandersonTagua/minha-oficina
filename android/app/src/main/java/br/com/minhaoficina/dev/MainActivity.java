package br.com.minhaoficina.dev;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.WindowInsets;
import android.widget.Toast;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.core.content.FileProvider;

public class MainActivity extends ComponentActivity {
    public static final class CameraProvider extends FileProvider {}

    private static final String HOST = "minha-oficina-dev.onrender.com";
    private static final String HOME = "https://" + HOST + "/";
    private static final String LOCAL_PREVIEW = "http://127.0.0.1:3218/";
    private static final int LOCATION = 2;
    private boolean localPreview;
    private WebView webView;
    private PhotoFileChooser fileChooser;
    private WorkshopNotifications workshopNotifications;
    private GeolocationPermissions.Callback locationCallback;
    private String locationOrigin;
    private final OnBackPressedCallback webBack = new OnBackPressedCallback(false) {
        @Override
        public void handleOnBackPressed() {
            if (webView.canGoBack()) {
                webView.goBack();
            } else {
                setEnabled(false);
                getOnBackPressedDispatcher().onBackPressed();
            }
        }
    };

    @Override
    public void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        localPreview = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0
                && getIntent().getBooleanExtra("local_preview", false);
        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(14, 19, 29));
        if (Build.VERSION.SDK_INT >= 30) {
            webView.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets padding = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(padding.left, padding.top, padding.right, padding.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(webView);
        getOnBackPressedDispatcher().addCallback(this, webBack);
        fileChooser = new PhotoFileChooser(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setAllowFileAccess(false);
        // The Android photo picker provides content:// URIs for selected photos.
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        workshopNotifications = new WorkshopNotifications(this, webView, "https://" + HOST);
        ServicePdfShare pdfShare = new ServicePdfShare(this);
        webView.setDownloadListener((address, userAgent, contentDisposition, mimeType, contentLength) -> {
            Uri url = Uri.parse(address);
            if (isAppUrl(url) && ServicePdfShare.isPdfRoute(url)) pdfShare.open(url);
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                webBack.setEnabled(view.canGoBack());
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                webBack.setEnabled(view.canGoBack());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                Uri url = request.getUrl();
                if (isAppUrl(url)) {
                    if (request.hasGesture() && ServicePdfShare.isPdfRoute(url)) {
                        pdfShare.open(url);
                        return true;
                    }
                    return false;
                }
                if ("https".equalsIgnoreCase(url.getScheme()) || "whatsapp".equalsIgnoreCase(url.getScheme())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, url));
                    } catch (ActivityNotFoundException error) {
                        Toast.makeText(MainActivity.this, "Nenhum aplicativo pode abrir este link.", Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                String address = view.getUrl();
                if (address == null || !isAppUrl(Uri.parse(address))) return false;
                fileChooser.open(callback, params);
                return true;
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (!isAppUrl(Uri.parse(origin)) || locationCallback != null) {
                    callback.invoke(origin, false, false);
                    return;
                }
                if (hasLocation()) {
                    callback.invoke(origin, true, false);
                    return;
                }
                locationOrigin = origin;
                locationCallback = callback;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION}, LOCATION);
            }
        });
        if (savedState == null || webView.restoreState(savedState) == null) {
            webView.loadUrl(localPreview ? LOCAL_PREVIEW : HOME);
        }
        webBack.setEnabled(webView.canGoBack());
    }

    private boolean isAppUrl(Uri url) {
        if (localPreview) {
            return "http".equalsIgnoreCase(url.getScheme())
                    && "127.0.0.1".equals(url.getHost()) && url.getPort() == 3218;
        }
        return "https".equalsIgnoreCase(url.getScheme()) && HOST.equalsIgnoreCase(url.getHost())
            && (url.getPort() == -1 || url.getPort() == 443);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if ("br.com.minhaoficina.dev.OPEN_SERVICE_NOTIFICATION".equals(intent.getAction())) {
            webView.evaluateJavascript("window.dispatchEvent(new Event('focus'));", null);
        }
    }

    private boolean hasLocation() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == WorkshopNotifications.PERMISSION_REQUEST) {
            workshopNotifications.onPermissionResult(results);
            return;
        }
        if (requestCode == LOCATION && locationCallback != null) {
            locationCallback.invoke(locationOrigin, hasLocation(), false);
            locationCallback = null;
            locationOrigin = null;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        fileChooser.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onDestroy() {
        fileChooser.cancel();
        super.onDestroy();
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        webView.saveState(state);
        super.onSaveInstanceState(state);
    }

}
