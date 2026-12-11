# The page calls these through window.BurgersApp.
-keepclassmembers class io.github.dor2500.burgersil.MainActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
