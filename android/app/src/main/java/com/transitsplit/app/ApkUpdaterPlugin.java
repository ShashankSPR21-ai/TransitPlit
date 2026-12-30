package com.transitsplit.app;

import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;

@CapacitorPlugin(name = "ApkUpdater")
public class ApkUpdaterPlugin extends Plugin {
    private final Handler handler = new Handler(Looper.getMainLooper());
    private long activeDownloadId = -1;
    private PluginCall activeCall;

    @PluginMethod
    public void getAppVersion(PluginCall call) {
        try {
            android.content.pm.PackageInfo info = getContext().getPackageManager()
                .getPackageInfo(getContext().getPackageName(), 0);
            long code = android.os.Build.VERSION.SDK_INT >= 28
                ? info.getLongVersionCode() : info.versionCode;
            call.resolve(new com.getcapacitor.JSObject().put("versionCode", code));
        } catch (Exception e) {
            call.reject("Unable to read installed app version", e);
        }
    }

    @PluginMethod
    public void canInstallPackages(PluginCall call) {
        boolean allowed = android.os.Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls();
        call.resolve(new com.getcapacitor.JSObject().put("allowed", allowed));
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Unable to open Android install permission settings", e);
        }
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String url = call.getString("url");
        if (url == null || !(url.startsWith("https://"))) {
            call.reject("A valid HTTPS APK URL is required");
            return;
        }
        if (android.os.Build.VERSION.SDK_INT >= 26 && !getContext().getPackageManager().canRequestPackageInstalls()) {
            call.reject("Allow TransitSplit to install unknown apps in Android settings, then try again.");
            return;
        }
        try {
            DownloadManager manager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
            request.setTitle("TransitSplit update");
            request.setDescription("Downloading the latest TransitSplit APK");
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setDestinationInExternalFilesDir(getContext(), Environment.DIRECTORY_DOWNLOADS, "TransitSplit-update.apk");
            request.setMimeType("application/vnd.android.package-archive");
            activeDownloadId = manager.enqueue(request);
            activeCall = call;
            call.setKeepAlive(true);
            pollDownload(manager, activeDownloadId);
        } catch (Exception e) {
            call.reject("Could not start APK download", e);
        }
    }

    private void pollDownload(DownloadManager manager, long id) {
        handler.postDelayed(() -> {
            if (activeCall == null || activeDownloadId != id) return;
            DownloadManager.Query query = new DownloadManager.Query().setFilterById(id);
            try (Cursor cursor = manager.query(query)) {
                if (cursor == null || !cursor.moveToFirst()) {
                    failDownload("Download could not be found");
                    return;
                }
                int status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                if (status == DownloadManager.STATUS_FAILED) {
                    int reason = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
                    failDownload("APK download failed (" + reason + ")");
                } else if (status == DownloadManager.STATUS_SUCCESSFUL) {
                    installDownloadedApk();
                } else {
                    int total = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                    int soFar = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                    int percent = total > 0 ? (int) ((soFar * 100L) / total) : 0;
                    com.getcapacitor.JSObject data = new com.getcapacitor.JSObject().put("percent", percent);
                    notifyListeners("downloadProgress", data);
                    pollDownload(manager, id);
                }
            } catch (Exception e) {
                failDownload("Unable to check APK download status");
            }
        }, 650);
    }

    private void installDownloadedApk() {
        try {
            File file = new File(getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "TransitSplit-update.apk");
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getContext().startActivity(intent);
            if (activeCall != null) activeCall.resolve(new com.getcapacitor.JSObject().put("status", "installer_opened"));
        } catch (Exception e) {
            if (activeCall != null) activeCall.reject("Downloaded APK could not be opened by Android installer", e);
        } finally {
            activeCall = null;
            activeDownloadId = -1;
        }
    }

    private void failDownload(String message) {
        if (activeCall != null) activeCall.reject(message);
        activeCall = null;
        activeDownloadId = -1;
    }
}
