// Adapted from the Lumenfall Android updater. See assets/licenses/lumenfall-updater.txt.
package com.emberbound.spike;

import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean(false);
    private volatile HttpURLConnection connection;

    private SharedPreferences prefs() { return getContext().getSharedPreferences("app-updates", 0); }
    private long version(PackageInfo info) { return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode; }
    private int signingFlags() {
        return Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
    }

    private PackageInfo installed() throws PackageManager.NameNotFoundException {
        return getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), signingFlags());
    }

    private String fingerprint(PackageInfo info) throws Exception {
        if (info == null) return "";
        Signature[] signers = Build.VERSION.SDK_INT >= 28
            ? (info.signingInfo == null ? null : info.signingInfo.getApkContentsSigners())
            : info.signatures;
        if (signers == null || signers.length != 1) return "";
        return hex(MessageDigest.getInstance("SHA-256").digest(signers[0].toByteArray()));
    }

    private boolean supported(PackageInfo info) throws Exception {
        return UpdatePolicy.PACKAGE.equals(info.packageName) && UpdatePolicy.CERT.equals(fingerprint(info));
    }

    private PackageInfo requireSupported() throws Exception {
        PackageInfo info = installed();
        if (!supported(info)) throw new IOException("In-game updates require a Wyrdholt release-signed installation.");
        return info;
    }
    private JSONObject pending() throws Exception {
        String data = prefs().getString("release", null);
        if (data == null) return null;
        try {
            JSONObject release = new JSONObject(data);
            String url = release.getString("url");
            String tag = UpdatePolicy.apkTag(url);
            Matcher version = UpdatePolicy.releaseTag(tag);
            UpdatePolicy.validateSize(release.getLong("size"));
            if (release.getLong("code") != Long.parseLong(version.group(2))
                || !version.group(1).equals(release.getString("version"))
                || !release.getString("sha256").matches("[a-f0-9]{64}")) {
                throw new IllegalArgumentException("Invalid cached update details.");
            }
            return release;
        } catch (JSONException | IllegalArgumentException invalid) {
            prefs().edit().remove("release").apply();
            return null;
        }
    }
    private JSObject state() throws Exception {
        PackageInfo current = installed();
        JSONObject release = pending();
        if (release != null && release.getLong("code") <= version(current)) {
            prefs().edit().remove("release").apply();
            release = null;
        }
        JSObject result = new JSObject();
        result.put("currentVersion", current.versionName);
        result.put("supported", supported(current));
        result.put("published", !prefs().getBoolean("noRelease", false));
        result.put("available", release != null);
        if (release != null) {
            result.put("version", release.getString("version"));
            result.put("bytes", release.getLong("size"));
        }
        return result;
    }
    private interface Work { Runnable run() throws Exception; }
    private void run(PluginCall call, Work work) {
        if (!busy.compareAndSet(false, true)) { call.reject("An update operation is already running."); return; }
        worker.execute(() -> {
            Runnable completion;
            try { completion = work.run(); }
            catch (Exception e) {
                String error = message(e);
                completion = () -> call.reject(error);
            }
            finally {
                busy.set(false);
            }
            // Release the operation only after cleanup, before JS can request
            // installation/retry from the resolved or rejected promise.
            completion.run();
        });
    }
    private Runnable resolveState(PluginCall call) throws Exception {
        JSObject result = state();
        return () -> call.resolve(result);
    }
    private static class NoRelease extends IOException {}

    private String message(Exception e) {
        return e instanceof IllegalArgumentException || e instanceof IOException ? e.getMessage() :
            "The update could not be verified. Please try again.";
    }

    private HttpURLConnection request(String address, boolean api, String method) throws Exception {
        UpdatePolicy.trustedUrl(address, api);
        HttpURLConnection c = (HttpURLConnection) new URL(address).openConnection();
        connection = c;
        c.setRequestMethod(method);
        c.setInstanceFollowRedirects(false);
        c.setConnectTimeout(5000);
        c.setReadTimeout(7000);
        c.setRequestProperty("User-Agent", "Wyrdholt-Android-Updater");
        c.setRequestProperty("Accept", api ? "application/vnd.github+json" : "application/octet-stream");
        c.setRequestProperty("Accept-Encoding", "identity");
        if (api || UpdatePolicy.LATEST_APK.equals(address)) c.setRequestProperty("Cache-Control", "no-cache");
        return c;
    }

    // Redirects are followed explicitly, keeping every hop HTTPS and on GitHub's asset hosts.
    private HttpURLConnection open(String address, boolean api, String method) throws Exception {
        for (int redirects = 0; redirects < 6; redirects++) {
            HttpURLConnection c = request(address, api, method);
            int status;
            try {
                status = c.getResponseCode();
            } catch (IOException e) {
                c.disconnect();
                connection = null;
                throw e;
            }
            if (status >= 300 && status <= 399) {
                String location = c.getHeaderField("Location");
                c.disconnect();
                if (location == null) throw new IOException("Invalid update redirect.");
                address = new URL(new URL(address), location).toString();
                continue;
            }
            if (status != 200) {
                c.disconnect();
                if (api && status == 404) throw new NoRelease();
                throw new IOException(status == 403 || status == 429 ? "Update service is busy. Try again later." :
                    "Cannot reach the update service. Check your connection and try again.");
            }
            return c;
        }
        throw new IOException("Too many update redirects.");
    }
    private String text(String url, boolean api, int limit) throws Exception {
        long started = android.os.SystemClock.elapsedRealtime();
        HttpURLConnection c = open(url, api, "GET");
        try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] bytes = new byte[8192]; int n;
            while ((n = in.read(bytes)) != -1) {
                if (android.os.SystemClock.elapsedRealtime() - started > 60000) throw new IOException("Update check timed out. Try again.");
                if (out.size() + n > limit) throw new IOException("Update information is too large.");
                out.write(bytes, 0, n);
            }
            return out.toString(StandardCharsets.UTF_8.name());
        } finally { c.disconnect(); connection = null; }
    }

    @PluginMethod public void getState(PluginCall call) { run(call, () -> resolveState(call)); }

    private JSONObject releaseData(String tag, long size, String url, String sumUrl) throws Exception {
        Matcher version = UpdatePolicy.releaseTag(tag);
        UpdatePolicy.validateSize(size);
        UpdatePolicy.assetUrl(url, tag, UpdatePolicy.APK);
        UpdatePolicy.assetUrl(sumUrl, tag, UpdatePolicy.CHECKSUM);
        String hash = UpdatePolicy.checksum(text(sumUrl, false, 1024));
        JSONObject data = new JSONObject();
        data.put("code", Long.parseLong(version.group(2)));
        data.put("version", version.group(1));
        data.put("size", size);
        data.put("sha256", hash);
        data.put("url", url);
        return data;
    }

    private JSONObject apiRelease(long installedCode) throws Exception {
        JSONObject release = new JSONObject(text(UpdatePolicy.RELEASES, true, 1024 * 1024));
        if (release.getBoolean("draft") || release.getBoolean("prerelease")) throw new IOException("No stable update is available.");
        String tag = release.getString("tag_name");
        if (Long.parseLong(UpdatePolicy.releaseTag(tag).group(2)) <= installedCode) return null;
        JSONObject binary = null;
        JSONObject checksum = null;
        JSONArray assets = release.getJSONArray("assets");
        for (int i = 0; i < assets.length(); i++) {
            JSONObject asset = assets.getJSONObject(i);
            if (UpdatePolicy.APK.equals(asset.getString("name"))) binary = asset;
            if (UpdatePolicy.CHECKSUM.equals(asset.getString("name"))) checksum = asset;
        }
        if (binary == null || checksum == null) throw new IOException("This release is missing verified update files.");
        return releaseData(tag, binary.getLong("size"), binary.getString("browser_download_url"),
            checksum.getString("browser_download_url"));
    }

    private JSONObject downloadRelease(long installedCode) throws Exception {
        String url;
        HttpURLConnection latest = request(UpdatePolicy.LATEST_APK, false, "HEAD");
        try {
            int status = latest.getResponseCode();
            if (status == 404) throw new NoRelease();
            String location = latest.getHeaderField("Location");
            if (status < 300 || status > 399 || location == null)
                throw new IOException("Cannot reach the update service. Check your connection and try again.");
            url = new URL(latest.getURL(), location).toString();
        } finally { latest.disconnect(); connection = null; }

        // Pin the tag from the first redirect before following any asset URLs.
        String tag = UpdatePolicy.apkTag(url);
        if (Long.parseLong(UpdatePolicy.releaseTag(tag).group(2)) <= installedCode) return null;
        long size;
        HttpURLConnection apk = open(url, false, "HEAD");
        try { size = apk.getContentLength(); }
        finally { apk.disconnect(); connection = null; }
        return releaseData(tag, size, url, UpdatePolicy.assetUrl(tag, UpdatePolicy.CHECKSUM));
    }

    private JSONObject latestRelease(long installedCode) throws Exception {
        try {
            return apiRelease(installedCode);
        } catch (NoRelease e) {
            return downloadRelease(installedCode);
        } catch (IOException apiFailure) {
            // Try the official pinned download when API traffic is blocked or
            // temporarily unavailable. An inconclusive fallback keeps the
            // last verified download instead of clearing it.
            try {
                return downloadRelease(installedCode);
            } catch (NoRelease unavailable) {
                throw apiFailure;
            }
        }
    }

    @PluginMethod public void check(PluginCall call) {
        run(call, () -> {
            long installedCode = version(requireSupported());
            JSONObject data;
            try {
                data = latestRelease(installedCode);
            } catch (NoRelease e) {
                prefs().edit().remove("release").putBoolean("noRelease", true).apply();
                return resolveState(call);
            }
            if (data == null) {
                prefs().edit().remove("release").remove("noRelease").apply();
                return resolveState(call);
            }
            prefs().edit().putString("release", data.toString()).remove("noRelease").apply();
            return resolveState(call);
        });
    }

    private static String hex(byte[] value) {
        StringBuilder out = new StringBuilder();
        for (byte b : value) out.append(String.format(Locale.ROOT, "%02x", b & 255));
        return out.toString();
    }
    @PluginMethod public void openDownload(PluginCall call) {
        run(call, () -> {
            PackageInfo current = requireSupported();
            JSONObject release = pending();
            if (release == null || release.getLong("code") <= version(current)) {
                throw new IOException("Check for a newer update first.");
            }
            String url = release.getString("url");
            UpdatePolicy.apkTag(url);
            return () -> getActivity().runOnUiThread(() -> {
                try {
                    Intent browser = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    browser.addCategory(Intent.CATEGORY_BROWSABLE);
                    getActivity().startActivity(browser);
                    call.resolve();
                } catch (Exception e) {
                    call.reject("Could not open the official download in a browser.");
                }
            });
        });
    }

    @Override protected void handleOnDestroy() {
        HttpURLConnection c = connection; if (c != null) c.disconnect();
        worker.shutdownNow();
    }
}
