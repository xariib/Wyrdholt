package com.emberbound.spike;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.Proxy;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocketFactory;
import javax.net.ssl.TrustManagerFactory;

/** Present only as a configured source in an explicitly paired, local APK.
 * The server cannot supply a host, redirect, token, or replacement trust root. */
final class LocalUpdateSource {
    private static final Pattern ORIGIN = Pattern.compile(
        "https://(0|[1-9][0-9]{0,2})\\.(0|[1-9][0-9]{0,2})\\.(0|[1-9][0-9]{0,2})\\.(0|[1-9][0-9]{0,2}):9444");
    private final String base;
    private final String token;
    private final X509Certificate cert;
    private SSLSocketFactory sockets;

    static void validateOrigin(String value) {
        Matcher m = ORIGIN.matcher(value);
        if (m.matches()) {
            int a = Integer.parseInt(m.group(1)), b = Integer.parseInt(m.group(2));
            if ((a == 10 || a == 172 && b >= 16 && b <= 31 || a == 192 && b == 168)
                && b <= 255 && Integer.parseInt(m.group(3)) <= 255 && Integer.parseInt(m.group(4)) <= 255) return;
        }
        throw new IllegalArgumentException("Invalid paired PC address.");
    }

    LocalUpdateSource(String origin, String token, String pem) throws Exception {
        validateOrigin(origin);
        if (!token.matches("[a-f0-9]{64}")) throw new IllegalArgumentException("Invalid PC pairing.");
        this.token = token;
        base = origin + "/android/";
        cert = (X509Certificate) CertificateFactory.getInstance("X.509")
            .generateCertificate(new ByteArrayInputStream(pem.getBytes(StandardCharsets.US_ASCII)));
    }

    // Called on the plugin's single worker, only after an explicit check.
    private SSLSocketFactory createSockets() throws Exception {
        KeyStore trust = KeyStore.getInstance(KeyStore.getDefaultType());
        trust.load(null, null);
        trust.setCertificateEntry("paired-pc", cert);
        TrustManagerFactory managers = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        managers.init(trust);
        SSLContext ssl = SSLContext.getInstance("TLS");
        ssl.init(null, managers.getTrustManagers(), null);
        return ssl.getSocketFactory();
    }

    String manifest() { return base + "latest.json"; }

    String apkUrl(String tag) {
        UpdatePolicy.releaseTag(tag);
        return base + tag + "/" + UpdatePolicy.APK;
    }

    String apkTag(String address) {
        String suffix = "/" + UpdatePolicy.APK;
        if (!address.startsWith(base) || !address.endsWith(suffix) || address.length() <= base.length() + suffix.length())
            throw new IllegalArgumentException("Unexpected local APK address.");
        String tag = address.substring(base.length(), address.length() - suffix.length());
        UpdatePolicy.releaseTag(tag);
        return tag;
    }

    HttpsURLConnection request(String url) throws IOException {
        if (!manifest().equals(url)) apkTag(url);
        try {
            cert.checkValidity();
            if (sockets == null) sockets = createSockets();
        } catch (Exception invalid) {
            throw new IOException("Check the date and paired PC certificate.");
        }
        HttpsURLConnection connection = (HttpsURLConnection) new URL(url).openConnection(Proxy.NO_PROXY);
        connection.setSSLSocketFactory(sockets);
        // Keep the platform's hostname check against the paired IP SAN.
        connection.setInstanceFollowRedirects(false);
        connection.setUseCaches(false);
        connection.setRequestProperty("Authorization", "Bearer " + token);
        return connection;
    }
}
