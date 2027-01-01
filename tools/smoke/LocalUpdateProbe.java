package com.emberbound.spike;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.HexFormat;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLHandshakeException;

/** JDK-only probe of the same Java transport used by the Capacitor plugin. */
public class LocalUpdateProbe {
    public static void main(String[] args) throws Exception {
        String token = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.US_ASCII)).readLine();
        String pem = Files.readString(Path.of(args[1]));
        var pc = new LocalUpdateSource(args[0], token, pem);
        String tag = "android-v0.17.110-149";
        String address = pc.apkUrl(tag);
        if (!tag.equals(pc.apkTag(address))) throw new AssertionError();
        for (String invalid : new String[] {address + "?other", address + "/../test", UpdatePolicy.LATEST_APK,
                address.replace("/android/", "/other/"), address.replace(":9444", ":9443")}) {
            try {
                pc.request(invalid);
                throw new AssertionError("Unexpected update address was accepted");
            } catch (IllegalArgumentException expected) { }
        }
        var wrong = new LocalUpdateSource(args[0], token, Files.readString(Path.of(args[2])));
        try {
            get(wrong.request(wrong.manifest()), 200);
            throw new AssertionError("Unpaired TLS server was accepted");
        } catch (SSLHandshakeException expected) { }
        var other = new LocalUpdateSource(args[0], "0".repeat(64), pem);
        get(other.request(other.manifest()), 403);
        String manifest = new String(get(pc.request(pc.manifest()), 200), StandardCharsets.UTF_8);
        get(pc.request(pc.apkUrl("android-v0.17.111-150")), 404);
        byte[] fixture = get(pc.request(address), 200);
        String sha = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(fixture));
        if (!manifest.contains("\"tag\":\"" + tag + "\"") || !manifest.contains("\"sha256\":\"" + sha + "\"")
            || !manifest.contains("\"size\":" + fixture.length + "}")) throw new AssertionError("Unexpected local fixture");
        System.out.println("PASS paired TLS, origin and path isolation, wrong certificate and token, size and digest");
    }

    private static byte[] get(HttpsURLConnection connection, int status) throws Exception {
        try {
            connection.setConnectTimeout(5000);
            connection.setReadTimeout(5000);
            if (connection.getInstanceFollowRedirects() || connection.getResponseCode() != status)
                throw new AssertionError("Unexpected redirect policy or status");
            return status == 200 ? connection.getInputStream().readAllBytes() : new byte[0];
        } finally { connection.disconnect(); }
    }
}
