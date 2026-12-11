package io.github.dor2500.burgersil;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;

/** Every few hours: read the site's tiny data/latest.json and notify once per new reel. */
public class NewReelWorker extends Worker {
    static final String EXTRA_VIDEO = "video";
    private static final String CHANNEL = "new_reels";

    public NewReelWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    static void schedule(Context context) {
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(NewReelWorker.class, 6, TimeUnit.HOURS)
                .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setInitialDelay(1, TimeUnit.HOURS)
                .build();
        WorkManager.getInstance(context).enqueueUniquePeriodicWork("new-reels", ExistingPeriodicWorkPolicy.KEEP, req);
    }

    @NonNull
    @Override
    public Result doWork() {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(MainActivity.SITE + "data/latest.json?t=" + System.currentTimeMillis()).openConnection();
            c.setConnectTimeout(15000);
            c.setReadTimeout(15000);
            if (c.getResponseCode() != 200) return Result.retry();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = c.getInputStream()) {
                byte[] buf = new byte[4096];
                for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            }
            JSONObject latest = new JSONObject(out.toString(StandardCharsets.UTF_8.name()));
            String id = latest.optString("id");
            SharedPreferences prefs = getApplicationContext().getSharedPreferences("app", Context.MODE_PRIVATE);
            String seen = prefs.getString("latest_id", null);
            prefs.edit().putString("latest_id", id).apply();
            // The first run only remembers where we are; later runs notify when the newest reel changed.
            if (seen != null && !id.isEmpty() && !id.equals(seen)) notify(latest);
            return Result.success();
        } catch (Exception e) {
            return Result.retry();
        }
    }

    private void notify(JSONObject latest) {
        Context ctx = getApplicationContext();
        if (Build.VERSION.SDK_INT >= 33 && ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        NotificationChannel ch = new NotificationChannel(CHANNEL, ctx.getString(R.string.channel_new), NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription(ctx.getString(R.string.channel_new_desc));
        nm.createNotificationChannel(ch);

        String name = latest.optString("name");
        String city = latest.optString("city");
        Intent open = new Intent(ctx, MainActivity.class).putExtra(EXTRA_VIDEO, latest.optString("id"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(ctx, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_burger)
                .setColor(0xFFF97316)
                .setContentTitle("🔥 ביקורת חדשה עלתה!")
                .setContentText(city.isEmpty() ? name : name + " · " + city)
                .setContentIntent(pi)
                .setAutoCancel(true)
                .build();
        nm.notify(1, n);
    }
}
