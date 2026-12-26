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
    static String seal(String key, String json) throws Exception { return Base64.getEncoder().encodeToString(seal(key, json.getBytes(StandardCharsets.UTF_8))); }
    /** (1.24) The same as bytes: iv 12 | AES-256-GCM | tag 16. */
    static byte[] seal(String key, byte[] plain) throws Exception {
        byte[] iv = new byte[12];
        new SecureRandom().nextBytes(iv);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(Base64.getUrlDecoder().decode(key), "AES"), new GCMParameterSpec(128, iv));
        byte[] out = new byte[12 + c.getOutputSize(plain.length)];
        System.arraycopy(iv, 0, out, 0, 12);
        c.doFinal(plain, 0, plain.length, out, 12);
        return out;
    }
}
