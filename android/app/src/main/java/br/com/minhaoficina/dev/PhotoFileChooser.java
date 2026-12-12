package br.com.minhaoficina.dev;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Intent;
import android.net.Uri;
import android.provider.MediaStore;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient.FileChooserParams;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.IOException;
import java.util.Locale;

final class PhotoFileChooser {
    static final int PICK_FILE = 1;
    static final int TAKE_PHOTO = 3;
    private static final int URI_FLAGS = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private static final long PHOTO_CACHE_LIFETIME = 24L * 60 * 60 * 1000;

    private final Activity activity;
    private AlertDialog sourceDialog;
    private ValueCallback<Uri[]> callback;
    private File cameraFile;
    private Uri cameraUri;

    PhotoFileChooser(Activity activity) {
        this.activity = activity;
    }

    void open(ValueCallback<Uri[]> selection, FileChooserParams params) {
        cancel();
        callback = selection;
        Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        if (!acceptsJpeg(params) || camera.resolveActivity(activity.getPackageManager()) == null) {
            openPicker(params);
            return;
        }
        if (params.isCaptureEnabled()) {
            openCamera(camera, params);
            return;
        }
        sourceDialog = new AlertDialog.Builder(activity)
            .setTitle("Adicionar foto")
            .setItems(new String[]{"Tirar foto", "Escolher da galeria"}, (dialog, choice) -> {
                sourceDialog = null;
                if (choice == 0) openCamera(camera, params);
                else openPicker(params);
            })
            .setNegativeButton("Cancelar", (dialog, choice) -> cancel())
            .setOnCancelListener(dialog -> cancel())
            .show();
    }

    private static boolean acceptsJpeg(FileChooserParams params) {
        if (params.getMode() != FileChooserParams.MODE_OPEN && params.getMode() != FileChooserParams.MODE_OPEN_MULTIPLE) return false;
        for (String accepted : params.getAcceptTypes()) {
            for (String type : accepted.toLowerCase(Locale.ROOT).split(",")) {
                String mime = type.trim();
                if (mime.equals("image/*") || mime.equals("image/jpeg") || mime.equals("image/jpg")
                    || mime.equals(".jpg") || mime.equals(".jpeg")) return true;
            }
        }
        return false;
    }

    private void openPicker(FileChooserParams params) {
        try {
            activity.startActivityForResult(params.createIntent(), PICK_FILE);
        } catch (ActivityNotFoundException | SecurityException error) {
            Toast.makeText(activity, "Não foi possível abrir a galeria.", Toast.LENGTH_SHORT).show();
            complete(null);
        }
    }

    private void openCamera(Intent intent, FileChooserParams params) {
        try {
            File folder = new File(activity.getCacheDir(), "captured-photos");
            if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("Cache indisponível");
            File[] previousPhotos = folder.listFiles();
            if (previousPhotos != null) {
                long cutoff = System.currentTimeMillis() - PHOTO_CACHE_LIFETIME;
                for (File previous : previousPhotos) {
                    if (previous.isFile() && previous.lastModified() < cutoff) previous.delete();
                }
            }
            cameraFile = File.createTempFile("foto-", ".jpg", folder);
            cameraUri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".camera", cameraFile);
            intent.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
            intent.setClipData(ClipData.newRawUri("Foto da oficina", cameraUri));
            intent.addFlags(URI_FLAGS);
            activity.startActivityForResult(intent, TAKE_PHOTO);
        } catch (IOException | IllegalArgumentException | ActivityNotFoundException | SecurityException error) {
            releaseCamera(false);
            Toast.makeText(activity, "Não foi possível abrir a câmera. Você pode escolher uma foto da galeria.", Toast.LENGTH_LONG).show();
            openPicker(params);
        }
    }

    void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (callback == null) return;
        if (requestCode == TAKE_PHOTO) {
            boolean captured = resultCode == Activity.RESULT_OK && cameraUri != null && cameraFile != null && cameraFile.length() > 0;
            Uri[] selection = captured ? new Uri[]{cameraUri} : null;
            releaseCamera(captured);
            if (!captured && resultCode == Activity.RESULT_OK) {
                Toast.makeText(activity, "A câmera não devolveu a foto. Tente novamente.", Toast.LENGTH_SHORT).show();
            }
            complete(selection);
        } else if (requestCode == PICK_FILE) {
            Uri[] selection = FileChooserParams.parseResult(resultCode, data);
            complete(validPickerSelection(selection));
        }
    }

    private Uri[] validPickerSelection(Uri[] selection) {
        if (selection == null) return null;
        for (Uri uri : selection) {
            String authority = uri == null ? null : uri.getAuthority();
            if (authority == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())
                || authority.startsWith(activity.getPackageName() + ".")) return null;
        }
        return selection;
    }

    void cancel() {
        if (sourceDialog != null) {
            sourceDialog.dismiss();
            sourceDialog = null;
        }
        releaseCamera(false);
        complete(null);
    }

    private void releaseCamera(boolean keepPhoto) {
        if (cameraUri != null) activity.revokeUriPermission(cameraUri, URI_FLAGS);
        if (!keepPhoto && cameraFile != null) cameraFile.delete();
        cameraUri = null;
        cameraFile = null;
    }

    private void complete(Uri[] selection) {
        ValueCallback<Uri[]> current = callback;
        callback = null;
        if (current != null) current.onReceiveValue(selection);
    }
}
