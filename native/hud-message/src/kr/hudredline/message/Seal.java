package kr.hudredline.message;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** A message sealed with the car's key (from its QR code, or got with its digits): base64(iv 12 | AES-256-GCM | tag 16), as messages.js opens it. */
final class Seal {
    /** (1.5) What the car sealed with the same key; an exception when it was another key or changed on the way. */
    static String open(String key, String sealed) throws Exception {
        byte[] b = Base64.getDecoder().decode(sealed);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, new SecretKeySpec(Base64.getUrlDecoder().decode(key), "AES"), new GCMParameterSpec(128, b, 0, 12));
        return new String(c.doFinal(b, 12, b.length - 12), StandardCharsets.UTF_8);
    }
    static String seal(String key, String json) throws Exception {
        byte[] iv = new byte[12];
        new SecureRandom().nextBytes(iv);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(Base64.getUrlDecoder().decode(key), "AES"), new GCMParameterSpec(128, iv));
        byte[] body = c.doFinal(json.getBytes(StandardCharsets.UTF_8)), out = new byte[iv.length + body.length];
        System.arraycopy(iv, 0, out, 0, iv.length);
        System.arraycopy(body, 0, out, iv.length, body.length);
        return Base64.getEncoder().encodeToString(out);
    }
}
