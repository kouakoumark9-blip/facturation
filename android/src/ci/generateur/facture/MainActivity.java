package ci.generateur.facture;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/** Enveloppe Android du Générateur de facture : ouvre le serveur en ligne (comptes, base de données) ; si le serveur est injoignable, propose l'application embarquée (assets/www, données locales). */
public class MainActivity extends Activity {
  private static final String SERVER = "https://facturation-iota.vercel.app/";
  private static final String HOST = "facturation-iota.vercel.app";
  private WebView web;
  private ValueCallback<Uri[]> chooser;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    Window w = getWindow();
    w.setStatusBarColor(Color.parseColor("#12232d"));
    w.setNavigationBarColor(Color.parseColor("#12232d"));
    web = new WebView(this);
    setContentView(web);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(true);
    s.setAllowFileAccessFromFileURLs(true);
    s.setAllowUniversalAccessFromFileURLs(true);
    s.setMediaPlaybackRequiresUserGesture(true);
    s.setSupportZoom(false);
    android.webkit.CookieManager.getInstance().setAcceptCookie(true);
    web.addJavascriptInterface(new Bridge(), "AndroidApp");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if ("file".equals(u.getScheme())) return false;
        if ("https".equals(u.getScheme()) && HOST.equals(u.getHost())) return false;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { toast("Aucune application pour ouvrir ce lien."); }
        return true;
      }
      @Override public void onReceivedError(WebView v, WebResourceRequest r, android.webkit.WebResourceError e) {
        if (r.isForMainFrame() && "https".equals(r.getUrl().getScheme())) v.loadUrl("file:///android_asset/www/offline.html");
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (chooser != null) chooser.onReceiveValue(null);
        chooser = cb;
        try { startActivityForResult(p.createIntent(), 7); } catch (Exception e) { chooser = null; return false; }
        return true;
      }
    });
    if (b != null) web.restoreState(b); else web.loadUrl(SERVER);
  }

  @Override protected void onActivityResult(int code, int res, Intent data) {
    if (code == 7 && chooser != null) { chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data)); chooser = null; }
    else super.onActivityResult(code, res, data);
  }

  @Override protected void onPause() { super.onPause(); android.webkit.CookieManager.getInstance().flush(); }
  @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
  @Override public void onBackPressed() { if (web.canGoBack()) web.goBack(); else super.onBackPressed(); }

  private void toast(final String m) { runOnUiThread(new Runnable() { public void run() { Toast.makeText(MainActivity.this, m, Toast.LENGTH_LONG).show(); } }); }

  class Bridge {
    @JavascriptInterface public void save(String name, String mime, String b64) {
      try {
        byte[] data = Base64.decode(b64, Base64.DEFAULT);
        String safe = name.replaceAll("[\\\\/:*?\"<>|]", "_");
        if (Build.VERSION.SDK_INT >= 29) {
          ContentValues v = new ContentValues();
          v.put(MediaStore.Downloads.DISPLAY_NAME, safe);
          v.put(MediaStore.Downloads.MIME_TYPE, mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
          v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
          final Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
          if (uri == null) throw new Exception("création du fichier refusée");
          OutputStream o = getContentResolver().openOutputStream(uri);
          o.write(data); o.close();
          final String m = v.getAsString(MediaStore.Downloads.MIME_TYPE);
          toast("Enregistré dans Téléchargements : " + safe);
          runOnUiThread(new Runnable() { public void run() {
            try { startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(uri, m).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)); } catch (Exception e) { }
          } });
        } else {
          File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
          if (!dir.exists()) dir.mkdirs();
          File f = new File(dir, safe);
          FileOutputStream o = new FileOutputStream(f); o.write(data); o.close();
          toast("Enregistré dans Téléchargements : " + safe);
        }
      } catch (Exception e) { toast("Enregistrement impossible : " + e.getMessage()); }
    }

    @JavascriptInterface public void print() {
      runOnUiThread(new Runnable() { public void run() {
        PrintManager pm = (PrintManager) getSystemService(PRINT_SERVICE);
        pm.print("Document", web.createPrintDocumentAdapter("Document"), new PrintAttributes.Builder().build());
      } });
    }
  }
}
