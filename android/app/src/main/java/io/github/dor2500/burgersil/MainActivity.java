package io.github.dor2500.burgersil;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.core.splashscreen.SplashScreen;

/**
 * BURGERS.IL as an app: the live site (so new reels show up without an app update) in a WebView,
 * plus what a browser tab cannot do well — native share, location for "near me", fullscreen video,
 * Instagram / Waze / Maps links opening in their own apps, the back button closing the site's
 * overlays, an offline screen, and a notification when a new reel goes up (NewReelWorker).
 */
public class MainActivity extends Activity {
    static final String SITE = "https://dor2500.github.io/burgers-il/";
    private static final int REQ_LOCATION = 1;
    private static final int REQ_NOTIFY = 2;

    private FrameLayout root;
    private WebView web;
    private View fullscreenView;
    private WebChromeClient.CustomViewCallback fullscreenCallback;
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;
    private boolean ready;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        super.onCreate(savedInstanceState);
        splash.setKeepOnScreenCondition(() -> !ready);

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#0B0F19"));
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        // Android 15 draws apps edge to edge: keep the page clear of the status and navigation bars.
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int top, bottom, left, right;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                top = i.top; bottom = i.bottom; left = i.left; right = i.right;
            } else {
                top = insets.getSystemWindowInsetTop(); bottom = insets.getSystemWindowInsetBottom();
                left = insets.getSystemWindowInsetLeft(); right = insets.getSystemWindowInsetRight();
            }
            if (fullscreenView == null) v.setPadding(left, top, right, bottom);
            return insets;
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setGeolocationEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); // the teasers autoplay muted, as on the site
        s.setUserAgentString(s.getUserAgentString() + " BurgersILApp/" + BuildConfig.VERSION_NAME);
        s.setCacheMode(isOnline() ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK);
        web.setBackgroundColor(Color.parseColor("#0B0F19"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "BurgersApp");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());

        NewReelWorker.schedule(this);
        // Debug builds only: `adb shell am start ... --ez check_now true` runs the new-reel check at once.
        if (BuildConfig.DEBUG && getIntent().getBooleanExtra("check_now", false)) {
            androidx.work.WorkManager.getInstance(this).enqueue(androidx.work.OneTimeWorkRequest.from(NewReelWorker.class));
        }
        askForNotifications();

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(urlFrom(getIntent()));
        // Never keep the splash up for long, even on a slow first load.
        root.postDelayed(() -> ready = true, 2500);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        web.loadUrl(urlFrom(intent));
    }

    /** A shared site link, a tap on the "new reel" notification (opens that reel), or the home page. */
    private String urlFrom(Intent intent) {
        Uri data = intent == null ? null : intent.getData();
        if (data != null && isOurs(data)) return data.toString();
        String video = intent == null ? null : intent.getStringExtra(NewReelWorker.EXTRA_VIDEO);
        if (video != null) return SITE + "?new=true#" + Uri.encode(video);
        return SITE;
    }

    static boolean isOurs(Uri uri) {
        return "dor2500.github.io".equals(uri.getHost()) && uri.getPath() != null && uri.getPath().startsWith("/burgers-il");
    }

    private boolean isOnline() {
        ConnectivityManager cm = getSystemService(ConnectivityManager.class);
        NetworkCapabilities caps = cm == null ? null : cm.getNetworkCapabilities(cm.getActiveNetwork());
        return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    private void askForNotifications() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                && !getSharedPreferences("app", MODE_PRIVATE).getBoolean("asked_notify", false)) {
            getSharedPreferences("app", MODE_PRIVATE).edit().putBoolean("asked_notify", true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIFY);
        }
    }

    private void openOutside(Uri uri) {
        try {
            Intent i = "intent".equals(uri.getScheme())
                    ? Intent.parseUri(uri.toString(), Intent.URI_INTENT_SCHEME)
                    : new Intent(Intent.ACTION_VIEW, uri);
            i.addCategory(Intent.CATEGORY_BROWSABLE);
            i.setComponent(null);
            i.setSelector(null);
            startActivity(i);
        } catch (ActivityNotFoundException | java.net.URISyntaxException e) {
            // e.g. a waze:// link without Waze installed: fall back to the browser URL if the intent carries one.
            if ("intent".equals(uri.getScheme())) {
                String fallback = uri.toString().replaceAll(".*S\\.browser_fallback_url=([^;]+).*", "$1");
                if (!fallback.equals(uri.toString())) openOutside(Uri.parse(Uri.decode(fallback)));
            }
        }
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (isOurs(uri)) return false;
            openOutside(uri);
            return true;
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            ready = true;
            // Web Share is missing in WebView: route navigator.share to the Android share sheet.
            view.evaluateJavascript(
                    "if(!navigator.share){navigator.share=function(d){d=d||{};BurgersApp.share(d.title||'',d.text||'',d.url||'');return Promise.resolve();};}",
                    null);
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) view.loadUrl("file:///android_asset/offline.html");
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
            if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                    || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                callback.invoke(origin, true, false);
                return;
            }
            geoOrigin = origin;
            geoCallback = callback;
            requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_LOCATION);
        }

        @Override
        public void onShowCustomView(View view, CustomViewCallback callback) {
            if (fullscreenView != null) {
                callback.onCustomViewHidden();
                return;
            }
            fullscreenView = view;
            fullscreenCallback = callback;
            root.setPadding(0, 0, 0, 0);
            root.addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            if (Build.VERSION.SDK_INT >= 30) getWindow().getInsetsController().hide(WindowInsets.Type.systemBars());
        }

        @Override
        public void onHideCustomView() {
            if (fullscreenView == null) return;
            root.removeView(fullscreenView);
            fullscreenView = null;
            if (fullscreenCallback != null) fullscreenCallback.onCustomViewHidden();
            fullscreenCallback = null;
            if (Build.VERSION.SDK_INT >= 30) getWindow().getInsetsController().show(WindowInsets.Type.systemBars());
            root.requestApplyInsets();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode == REQ_LOCATION && geoCallback != null) {
            boolean ok = false;
            for (int r : grantResults) ok |= r == PackageManager.PERMISSION_GRANTED;
            geoCallback.invoke(geoOrigin, ok, false);
            geoCallback = null;
        }
    }

    /** Back: leave fullscreen → close the site's open overlay (window.__appBack) → page history → exit. */
    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (fullscreenView != null) {
            new Chrome().onHideCustomView();
            return;
        }
        web.evaluateJavascript("(window.__appBack && window.__appBack()) ? 1 : 0", closed -> {
            if ("1".equals(closed)) return;
            if (web.canGoBack()) web.goBack();
            else finish();
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    /** window.BurgersApp in the page. */
    class Bridge {
        @JavascriptInterface
        public void share(String title, String text, String url) {
            String body = text.isEmpty() ? url : (url.isEmpty() || text.contains(url) ? text : text + "\n" + url);
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain")
                    .putExtra(Intent.EXTRA_SUBJECT, title)
                    .putExtra(Intent.EXTRA_TEXT, body);
            runOnUiThread(() -> startActivity(Intent.createChooser(send, getString(R.string.share_via))));
        }

        @JavascriptInterface
        public void retry() {
            runOnUiThread(() -> {
                web.getSettings().setCacheMode(isOnline() ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK);
                web.loadUrl(SITE);
            });
        }
    }
}
