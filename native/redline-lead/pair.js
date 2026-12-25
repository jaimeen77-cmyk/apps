'use strict';
// redline-lead 0.15.14 (app 1.6.91, phone app 1.12; the user: "a way without the QR too"): the phone gets this car's key with six
// digits read off the Phone link screen. Everyone in the car's Wi-Fi can ask, so the digits never travel and nothing that does lets
// them be tried out later: a password-authenticated key exchange (SPEKE, ISO/IEC 11770-4) in the 2048-bit group 14 of RFC 3526.
//   h = the digits hashed into the group (baseOf); both powers are even, so that every number sent is a square and tells nothing of h
//   phone -> car  {a: h^x}            car -> phone  {id, b: h^y}
//   both          t = SHA-256(NAME | a | b | h^xy): who sent which number is part of it
//   phone -> car  {id, m: HMAC(t, "phone")}: the phone first, so whoever guesses learns nothing without the car counting it
//   car -> phone  {r: the car's key sealed with HMAC(t, "key")}: only the car that shows the digits can make it
// The digits hold while the car's Phone link screen is open, for one phone and TRIES wrong ones; then the screen is opened anew.
const crypto = require('crypto');
const NAME = 'redline-pair-1|', TRIES = 5, HOLD_MS = 60000, GAP_MS = 300, LEN = 256;
const P = crypto.getDiffieHellman('modp14').getPrime();
const sha = (n, v) => crypto.createHash(n).update(v).digest(), mac = (t, what) => crypto.createHmac('sha256', t).update(what).digest();
/** The digits as a number below 2^2047, so below P. */
function baseOf(code) { const b = Buffer.concat([0, 1, 2, 3].map((i) => sha('sha512', NAME + i + '|' + code))); b[0] &= 0x7f; return b; }
const full = (b) => (b.length < LEN ? Buffer.concat([Buffer.alloc(LEN - b.length), b]) : b);
function minus(p, v) { const o = Buffer.alloc(LEN); let c = 0; for (let i = LEN - 1; i >= 0; i--) { let d = p[i] - v[i] - c; c = d < 0 ? 1 : 0; if (c) d += 256; o[i] = d; } return o; }
/** A power of our own, even: {pow(v)}. */
function secret() { for (;;) { const d = crypto.getDiffieHellman('modp14'); d.generateKeys(); const k = d.getPrivateKey(); if (!(k[k.length - 1] & 1)) return { pow: (v) => full(d.computeSecret(v)) }; } }
/** h to an even power; a newer OpenSSL takes only squares, and of h and P - h exactly one is (the same result). */
function first(s, h) { try { return s.pow(h); } catch (e) { return s.pow(minus(P, h)); } }
/** A number that may come from the other side: 2 .. P - 2. */
function fits(v) { if (v.length !== LEN) return false; const one = Buffer.alloc(LEN); one[LEN - 1] = 1; return Buffer.compare(v, one) > 0 && Buffer.compare(v, minus(P, one)) < 0; }
const sessionKey = (a, b, k) => sha('sha256', Buffer.concat([Buffer.from(NAME), a, b, k]));
const b64 = (v) => { const s = typeof v === 'string' && v.length <= 400 && /^[A-Za-z0-9+/]+=*$/.test(v) ? v : ''; return Buffer.from(s, 'base64'); };

class Pairing {
    // seal(key, obj): messages.js's; now(): ms
    constructor(seal, opts) { const o = opts || {}; this.seal = seal; this.now = o.now || Date.now; this.close(); }
    /** The screen opened: new digits, and all tries again. */
    open() { this.on = true; this.left = TRIES; this.at = null; this.fresh(); }
    close() { this.on = false; this.left = 0; this.at = null; this.code = null; this.wait = null; this.lastAt = -Infinity; }
    fresh() { let n; do { n = crypto.randomBytes(4).readUInt32BE(0); } while (n >= 4294000000); this.code = String(n % 1000000).padStart(6, '0'); this.wait = null; }
    /** For the app's screen: the digits; paired: when a phone took the key while it is open; none left: {code: undefined}. */
    status() { return this.on ? { code: this.code || undefined, paired: this.at || undefined } : undefined; }
    /** One request {a} or {id, m}; key: the car's. The answer, with error: 'closed', 'tries', 'busy', 'code' or 'bad'. */
    take(body, key) {
        let v = null; try { v = JSON.parse(body); } catch (e) {} if (!v || typeof v !== 'object') return { error: 'bad' };
        if (!this.on || !key) return { error: 'closed' }; if (!this.code) return { error: 'tries' };
        const now = this.now();
        if (v.a !== undefined) {
            const a = b64(v.a); if (!fits(a)) return { error: 'bad' };
            if (now - this.lastAt < GAP_MS) return { error: 'busy' }; this.lastAt = now;   // the numbers cost the head unit some ms
            let b, k; try { const s = secret(); b = first(s, baseOf(this.code)); k = s.pow(a); } catch (e) { return { error: 'bad' }; }
            this.wait = { id: crypto.randomBytes(12).toString('hex'), t: sessionKey(a, b, k), at: now };
            return { ok: true, id: this.wait.id, b: b.toString('base64') };
        }
        const w = this.wait; if (!w || v.id !== w.id || now - w.at > HOLD_MS) return { error: 'busy' };
        this.wait = null;   // one answer to each exchange
        const m = b64(v.m), want = mac(w.t, 'phone');
        if (m.length !== want.length || !crypto.timingSafeEqual(m, want)) { if (--this.left <= 0) this.code = null; return { error: this.code ? 'code' : 'tries', left: this.left }; }
        const r = this.seal(mac(w.t, 'key'), { key: key.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') });
        this.at = now; this.left = TRIES; this.fresh();
        return { ok: true, r };
    }
}
module.exports = { Pairing, baseOf, sessionKey, mac, fits, P, NAME, TRIES, GAP_MS, HOLD_MS };
