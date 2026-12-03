package br.com.minhaoficina.dev;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.webkit.CookieManager;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class ServicePdfShare {
    public static class Provider extends FileProvider {}

    private static final String MIME = "application/pdf";
    private static final int MAX_BYTES = 12 * 1024 * 1024;
    private static final Pattern ROUTE = Pattern.compile("^/api/services/[A-Za-z0-9-]{1,80}/pdf$");
    private static final Pattern NAME = Pattern.compile("filename=\"(ordem-[A-Za-z0-9-]+\\.pdf)\"");
    private final Activity activity;
    private boolean sharing;

    ServicePdfShare(Activity activity) {
        this.activity = activity;
    }

    static boolean isPdfRoute(Uri url) {
        return url.getEncodedPath() != null && ROUTE.matcher(url.getEncodedPath()).matches();
    }

    void open(Uri url) {
        activity.runOnUiThread(() -> {
            if (sharing || activity.isFinishing() || activity.isDestroyed()) return;
            sharing = true;
            String cookie = CookieManager.getInstance().getCookie(url.toString());
            new Thread(() -> download(url, cookie), "service-pdf").start();
        });
    }

    private void download(Uri url, String cookie) {
        HttpURLConnection connection = null;
        File file = null;
        try {
            connection = (HttpURLConnection) new URL(url.toString()).openConnection();
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(15000);
            connection.setReadTimeout(25000);
            connection.setRequestProperty("Accept", MIME);
            if (cookie != null) connection.setRequestProperty("Cookie", cookie);
            if (connection.getResponseCode() != HttpURLConnection.HTTP_OK || !MIME.equals(connection.getContentType())) {
                throw new IOException("Resposta inválida para o PDF.");
            }
            File folder = new File(activity.getCacheDir(), "service-pdfs");
            if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("Cache indisponível.");
            File[] cached = folder.listFiles();
            if (cached != null) {
                long expiresBefore = System.currentTimeMillis() - 24L * 60 * 60 * 1000;
                for (File previous : cached) {
                    if (previous.lastModified() < expiresBefore) previous.delete();
                }
            }
            file = File.createTempFile("ordem-", ".pdf", folder);
            try (InputStream input = connection.getInputStream(); FileOutputStream output = new FileOutputStream(file)) {
                byte[] buffer = new byte[8192];
                int total = 0;
                for (int count; (count = input.read(buffer)) != -1;) {
                    total += count;
                    if (total > MAX_BYTES) throw new IOException("PDF muito grande.");
                    output.write(buffer, 0, count);
                }
            }
            String disposition = connection.getHeaderField("Content-Disposition");
            Matcher name = NAME.matcher(disposition == null ? "" : disposition);
            String filename = name.find() ? name.group(1) : "ordem-de-servico.pdf";
            Uri content = FileProvider.getUriForFile(activity, activity.getPackageName() + ".pdf", file, filename);
            activity.runOnUiThread(() -> share(content));
        } catch (IOException | IllegalArgumentException error) {
            if (file != null) file.delete();
            activity.runOnUiThread(() -> {
                sharing = false;
                if (!activity.isFinishing() && !activity.isDestroyed()) showError();
            });
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private void share(Uri content) {
        sharing = false;
        if (activity.isFinishing() || activity.isDestroyed()) return;
        Intent intent = new Intent(Intent.ACTION_SEND);
        intent.setType(MIME);
        intent.putExtra(Intent.EXTRA_STREAM, content);
        intent.setClipData(ClipData.newUri(activity.getContentResolver(), "Ordem de serviço", content));
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            activity.startActivity(Intent.createChooser(intent, "Compartilhar ordem de serviço"));
        } catch (ActivityNotFoundException error) {
            showError();
        }
    }

    private void showError() {
        Toast.makeText(activity, "Não foi possível compartilhar o PDF. Tente novamente.", Toast.LENGTH_LONG).show();
    }
}
