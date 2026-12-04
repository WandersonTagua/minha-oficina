package br.com.minhaoficina.dev;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.webkit.WebView;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import org.json.JSONObject;

import java.util.Collections;
import java.util.Map;

final class WorkshopNotifications {
    static final int PERMISSION_REQUEST = 3;
    private final Activity activity;
    private JavaScriptReplyProxy permissionReply;

    private enum Alert {
        DISPATCHED("service-dispatched", "Novos serviços", "Novo serviço recebido",
            "Abra o Minha Oficina para ver o serviço.", "service_dispatched"),
        APPROVED("service-approved", "Serviços aprovados", "Serviço aprovado pelo cliente",
            "Abra o Minha Oficina para retomar o serviço.", "service_approved");

        final String channel;
        final String label;
        final String title;
        final String message;
        final String soundName;
        Alert(String channel, String label, String title, String message, String soundName) {
            this.channel = channel;
            this.label = label;
            this.title = title;
            this.message = message;
            this.soundName = soundName;
        }

        Uri sound(Context context) {
            return new Uri.Builder().scheme(ContentResolver.SCHEME_ANDROID_RESOURCE)
                .authority(context.getPackageName()).appendPath("raw").appendPath(soundName).build();
        }
    }

    WorkshopNotifications(Activity activity, WebView webView, String origin) {
        this.activity = activity;
        if (FirebaseApp.getApps(activity).isEmpty() || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return;
        ensureChannels(activity);
        WebViewCompat.addWebMessageListener(webView, "MinhaOficinaAndroidPush", Collections.singleton(origin),
            (view, message, sourceOrigin, isMainFrame, reply) -> {
                if (!isMainFrame) return;
                String action = message.getData();
                if (!"status".equals(action) && !"enable".equals(action)) return;
                if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(activity,
                    Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    if ("enable".equals(action) && permissionReply == null) {
                        permissionReply = reply;
                        activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, PERMISSION_REQUEST);
                    } else if ("status".equals(action)) {
                        send(reply, "permission", null);
                    }
                    return;
                }
                registration(activity, reply);
            });
    }

    void onPermissionResult(int[] results) {
        JavaScriptReplyProxy reply = permissionReply;
        permissionReply = null;
        if (reply == null) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) registration(activity, reply);
        else send(reply, "denied", null);
    }

    private static void registration(Context context, JavaScriptReplyProxy reply) {
        if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) {
            send(reply, "denied", null);
            return;
        }
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
            if (task.isSuccessful()) send(reply, "ready", task.getResult());
            else send(reply, "unavailable", null);
        });
    }

    private static void send(JavaScriptReplyProxy reply, String status, String token) {
        String result = "{\"status\":" + JSONObject.quote(status) + ",\"token\":" + JSONObject.quote(token) + "}";
        reply.postMessage(result);
    }

    private static void ensureChannels(Context context) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        AudioAttributes attributes = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        for (Alert alert : Alert.values()) {
            NotificationChannel channel = new NotificationChannel(alert.channel, alert.label, NotificationManager.IMPORTANCE_HIGH);
            channel.setSound(alert.sound(context), attributes);
            channel.enableVibration(true);
            manager.createNotificationChannel(channel);
        }
    }

    public static final class Receiver extends FirebaseMessagingService {
        @Override
        public void onMessageReceived(@NonNull RemoteMessage message) {
            Map<String, String> data = message.getData();
            String kind = data.get("sound");
            String serviceId = data.get("serviceId");
            if (serviceId == null || serviceId.isEmpty()) return;
            Alert alert;
            if ("dispatched".equals(kind)) alert = Alert.DISPATCHED;
            else if ("approved".equals(kind)) alert = Alert.APPROVED;
            else return;

            NotificationManager manager = getSystemService(NotificationManager.class);
            if (!NotificationManagerCompat.from(this).areNotificationsEnabled()) return;
            ensureChannels(this);
            Intent intent = new Intent(this, MainActivity.class)
                .setAction("br.com.minhaoficina.dev.OPEN_SERVICE_NOTIFICATION")
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent openApp = PendingIntent.getActivity(this, 0, intent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            NotificationCompat.Builder notification = new NotificationCompat.Builder(this, alert.channel)
                .setSmallIcon(R.drawable.ic_service_notification)
                .setContentTitle(alert.title)
                .setContentText(alert.message)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_EVENT)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setContentIntent(openApp)
                .setAutoCancel(true);
            if (Build.VERSION.SDK_INT < 26) {
                notification.setSound(alert.sound(this)).setDefaults(NotificationCompat.DEFAULT_VIBRATE);
            }
            manager.notify(serviceId + ":" + alert.channel, 1, notification.build());
        }
    }
}
