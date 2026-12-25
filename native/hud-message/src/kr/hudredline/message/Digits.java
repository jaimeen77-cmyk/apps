package kr.hudredline.message;

import java.io.ByteArrayOutputStream;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** (1.12) The phone's side of the exchange with the car's six digits: SPEKE in RFC 3526's group 14, as native/redline-lead/pair.js
 *  describes it. The digits are never sent, and what is sent does not let anyone try them out. */
final class Digits {
    private static final String NAME = "redline-pair-1|";
    private static final int LEN = 256;
    static final BigInteger P = new BigInteger(
        "FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD129024E088A67CC74020BBEA63B139B22514A08798E3404DDEF9519B3CD3A431B302B0A6DF25F1437"
        + "4FE1356D6D51C245E485B576625E7EC6F44C42E9A637ED6B0BFF5CB6F406B7EDEE386BFB5A899FA5AE9F24117C4B1FE649286651ECE45B3DC2007CB8A163BF05"
        + "98DA48361C55D39A69163FA8FD24CF5F83655D23DCA3AD961C62F356208552BB9ED529077096966D670C354E4ABC9804F1746C08CA18217C32905E462E36CE3B"
        + "E39E772C180E86039B2783A2EC07A28FB5C55DF06F4C52C9DE2BCBF6955817183995497CEA956AE515D2261898FA051015728E5A8AACAA68FFFFFFFFFFFFFFFF", 16);
    private final BigInteger x;
    private final byte[] a;
    private byte[] t;

    Digits(String code) throws Exception { this(code, new BigInteger(512, new SecureRandom()).setBit(511).clearBit(0)); }
    /** x: even, so that what is sent is a square and tells nothing of the digits. */
    Digits(String code, BigInteger x) throws Exception { this.x = x; a = full(base(code).modPow(x, P)); }

    private static BigInteger base(String code) throws Exception {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        for (int i = 0; i < 4; i++) o.write(MessageDigest.getInstance("SHA-512").digest((NAME + i + "|" + code).getBytes(StandardCharsets.US_ASCII)));
        byte[] b = o.toByteArray();
        b[0] &= 0x7f;
        return new BigInteger(1, b);
    }
    private static byte[] full(BigInteger v) {
        byte[] b = v.toByteArray(), o = new byte[LEN];
        int n = Math.min(LEN, b.length);
        System.arraycopy(b, b.length - n, o, LEN - n, n);
        return o;
    }
    private byte[] mac(String what) throws Exception { Mac m = Mac.getInstance("HmacSHA256"); m.init(new SecretKeySpec(t, "HmacSHA256")); return m.doFinal(what.getBytes(StandardCharsets.US_ASCII)); }

    /** What the car gets first. */
    String mine() { return Base64.getEncoder().encodeToString(a); }
    /** The car's number taken; what shows the car that the digits were the same. */
    String proof(String theirs) throws Exception {
        byte[] b = Base64.getDecoder().decode(theirs);
        BigInteger v = new BigInteger(1, b);
        if (b.length != LEN || v.compareTo(BigInteger.ONE) <= 0 || v.compareTo(P.subtract(BigInteger.ONE)) >= 0 || Arrays.equals(a, b)) throw new java.security.GeneralSecurityException("number");
        MessageDigest d = MessageDigest.getInstance("SHA-256");
        d.update(NAME.getBytes(StandardCharsets.US_ASCII)); d.update(a); d.update(b);
        t = d.digest(full(v.modPow(x, P)));
        return Base64.getEncoder().encodeToString(mac("phone"));
    }
    /** What the car's key comes sealed with, as Seal wants it. */
    String key() throws Exception { return Base64.getUrlEncoder().withoutPadding().encodeToString(mac("key")); }
}
