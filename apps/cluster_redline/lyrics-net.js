'use strict';
// (1.6.45) The way to lrclib.net for the lyrics (lyrics.js): HTTPS through the MGU Store's uplink (the car on the phone's
// hotspot; the package says "mguInternet": true, tools/store-build.js). The Store writes this app's lease (uplink.json) in
// its data folder; the head unit's own resolver does not know public names, so the name is asked of the lease's servers.
// Only that host, port 443, public addresses, the certificate checked.
// (1.7.38, the user: "the car is connected, yet: waiting for the internet") without that hotspot, or when it does not get
// through, the paired phone app (HUD Message 1.44) asks the site over the phone's own internet (PhoneWay; the helper 0.15.50,
// lyrics-way.js): so Android Auto's or the car's own Wi-Fi to the phone is enough.
const fs = require('fs'), path = require('path'), net = require('net');
const HOST = 'lrclib.net', TIMEOUT_MS = 12000, MAX_BODY = 1024 * 1024, DNS_MS = 300000, SYSTEM_LEASE = '/run/mgu-uplink/lease.json';
// the public roots of the site's certificate (Google Trust Services, Let's Encrypt), for a head unit whose Node is older than them
const ROOTS = [
    // GTS_Root_R4
    '-----BEGIN CERTIFICATE-----\nMIICCTCCAY6gAwIBAgINAgPlwGjvYxqccpBQUjAKBggqhkjOPQQDAzBHMQswCQYD\nVQQGEwJVUzEiMCAGA1UEChMZR29vZ2xlIFRydXN0IFNlcnZpY2VzIExMQzEUMBIG\nA1UEAxMLR1RTIFJvb3QgUjQwHhcNMTYwNjIyMDAwMDAwWhcNMzYwNjIyMDAwMDAw\nWjBHMQswCQYDVQQGEwJVUzEiMCAGA1UEChMZR29vZ2xlIFRydXN0IFNlcnZpY2Vz\nIExMQzEUMBIGA1UEAxMLR1RTIFJvb3QgUjQwdjAQBgcqhkjOPQIBBgUrgQQAIgNi\nAATzdHOnaItgrkO4NcWBMHtLSZ37wWHO5t5GvWvVYRg1rkDdc/eJkTBa6zzuhXyi\nQHY7qca4R9gq55KRanPpsXI5nymfopjTX15YhmUPoYRlBtHci8nHc8iMai/lxKvR\nHYqjQjBAMA4GA1UdDwEB/wQEAwIBhjAPBgNVHRMBAf8EBTADAQH/MB0GA1UdDgQW\nBBSATNbrdP9JNqPV2Py1PsVq8JQdjDAKBggqhkjOPQQDAwNpADBmAjEA6ED/g94D\n9J+uHXqnLrmvT/aDHQ4thQEd0dlq7A/Cr8deVl5c1RxYIigL9zC2L7F8AjEA8GE8\np/SgguMh1YQdc4acLa/KNJvxn7kjNuK8YAOdgLOaVsjh4rsUecrNIdSUtUlD\n-----END CERTIFICATE-----',
    // GTS_Root_R1
    '-----BEGIN CERTIFICATE-----\nMIIFVzCCAz+gAwIBAgINAgPlk28xsBNJiGuiFzANBgkqhkiG9w0BAQwFADBHMQsw\nCQYDVQQGEwJVUzEiMCAGA1UEChMZR29vZ2xlIFRydXN0IFNlcnZpY2VzIExMQzEU\nMBIGA1UEAxMLR1RTIFJvb3QgUjEwHhcNMTYwNjIyMDAwMDAwWhcNMzYwNjIyMDAw\nMDAwWjBHMQswCQYDVQQGEwJVUzEiMCAGA1UEChMZR29vZ2xlIFRydXN0IFNlcnZp\nY2VzIExMQzEUMBIGA1UEAxMLR1RTIFJvb3QgUjEwggIiMA0GCSqGSIb3DQEBAQUA\nA4ICDwAwggIKAoICAQC2EQKLHuOhd5s73L+UPreVp0A8of2C+X0yBoJx9vaMf/vo\n27xqLpeXo4xL+Sv2sfnOhB2x+cWX3u+58qPpvBKJXqeqUqv4IyfLpLGcY9vXmX7w\nCl7raKb0xlpHDU0QM+NOsROjyBhsS+z8CZDfnWQpJSMHobTSPS5g4M/SCYe7zUjw\nTcLCeoiKu7rPWRnWr4+wB7CeMfGCwcDfLqZtbBkOtdh+JhpFAz2weaSUKK0Pfybl\nqAj+lug8aJRT7oM6iCsVlgmy4HqMLnXWnOunVmSPlk9orj2XwoSPwLxAwAtcvfaH\nszVsrBhQf4TgTM2S0yDpM7xSma8ytSmzJSq0SPly4cpk9+aCEI3oncKKiPo4Zor8\nY/kB+Xj9e1x3+naH+uzfsQ55lVe0vSbv1gHR6xYKu44LtcXFilWr06zqkUspzBmk\nMiVOKvFlRNACzqrOSbTqn3yDsEB750Orp2yjj32JgfpMpf/VjsPOS+C12LOORc92\nwO1AK/1TD7Cn1TsNsYqiA94xrcx36m97PtbfkSIS5r762DL8EGMUUXLeXdYWk70p\naDPvOmbsB4om3xPXV2V4J95eSRQAogB/mqghtqmxlbCluQ0WEdrHbEg8QOB+DVrN\nVjzRlwW5y0vtOUucxD/SVRNuJLDWcfr0wbrM7Rv1/oFB2ACYPTrIrnqYNxgFlQID\nAQABo0IwQDAOBgNVHQ8BAf8EBAMCAYYwDwYDVR0TAQH/BAUwAwEB/zAdBgNVHQ4E\nFgQU5K8rJnEaK0gnhS9SZizv8IkTcT4wDQYJKoZIhvcNAQEMBQADggIBAJ+qQibb\nC5u+/x6Wki4+omVKapi6Ist9wTrYggoGxval3sBOh2Z5ofmmWJyq+bXmYOfg6LEe\nQkEzCzc9zolwFcq1JKjPa7XSQCGYzyI0zzvFIoTgxQ6KfF2I5DUkzps+GlQebtuy\nh6f88/qBVRRiClmpIgUxPoLW7ttXNLwzldMXG+gnoot7TiYaelpkttGsN/H9oPM4\n7HLwEXWdyzRSjeZ2axfG34arJ45JK3VmgRAhpuo+9K4l/3wV3s6MJT/KYnAK9y8J\nZgfIPxz88NtFMN9iiMG1D53Dn0reWVlHxYciNuaCp+0KueIHoI17eko8cdLiA6Ef\nMgfdG+RCzgwARWGAtQsgWSl4vflVy2PFPEz0tv/bal8xa5meLMFrUKTX5hgUvYU/\nZ6tGn6D/Qqc6f1zLXbBwHSs09dR2CQzreExZBfMzQsNhFRAbd03OIozUhfJFfbdT\n6u9AWpQKXCBfTkBdYiJ23//OYb2MI3jSNwLgjt7RETeJ9r/tSQdirpLsQBqvFAnZ\n0E6yove+7u7Y/9waLd64NnHi/Hm3lCXRSHNboTXns5lndcEZOitHTtNCjv0xyBZm\n2tIMPNuzjsmhDYAPexZ3FL//2wmUspO8IFgV6dtxQ/PeEMMA3KgqlbbC1j+Qa3bb\nbP6MvPJwNQzcmRk13NfIRmPVNnGuV/u3gm3c\n-----END CERTIFICATE-----',
    // ISRG_Root_X1
    '-----BEGIN CERTIFICATE-----\nMIIFazCCA1OgAwIBAgIRAIIQz7DSQONZRGPgu2OCiwAwDQYJKoZIhvcNAQELBQAw\nTzELMAkGA1UEBhMCVVMxKTAnBgNVBAoTIEludGVybmV0IFNlY3VyaXR5IFJlc2Vh\ncmNoIEdyb3VwMRUwEwYDVQQDEwxJU1JHIFJvb3QgWDEwHhcNMTUwNjA0MTEwNDM4\nWhcNMzUwNjA0MTEwNDM4WjBPMQswCQYDVQQGEwJVUzEpMCcGA1UEChMgSW50ZXJu\nZXQgU2VjdXJpdHkgUmVzZWFyY2ggR3JvdXAxFTATBgNVBAMTDElTUkcgUm9vdCBY\nMTCCAiIwDQYJKoZIhvcNAQEBBQADggIPADCCAgoCggIBAK3oJHP0FDfzm54rVygc\nh77ct984kIxuPOZXoHj3dcKi/vVqbvYATyjb3miGbESTtrFj/RQSa78f0uoxmyF+\n0TM8ukj13Xnfs7j/EvEhmkvBioZxaUpmZmyPfjxwv60pIgbz5MDmgK7iS4+3mX6U\nA5/TR5d8mUgjU+g4rk8Kb4Mu0UlXjIB0ttov0DiNewNwIRt18jA8+o+u3dpjq+sW\nT8KOEUt+zwvo/7V3LvSye0rgTBIlDHCNAymg4VMk7BPZ7hm/ELNKjD+Jo2FR3qyH\nB5T0Y3HsLuJvW5iB4YlcNHlsdu87kGJ55tukmi8mxdAQ4Q7e2RCOFvu396j3x+UC\nB5iPNgiV5+I3lg02dZ77DnKxHZu8A/lJBdiB3QW0KtZB6awBdpUKD9jf1b0SHzUv\nKBds0pjBqAlkd25HN7rOrFleaJ1/ctaJxQZBKT5ZPt0m9STJEadao0xAH0ahmbWn\nOlFuhjuefXKnEgV4We0+UXgVCwOPjdAvBbI+e0ocS3MFEvzG6uBQE3xDk3SzynTn\njh8BCNAw1FtxNrQHusEwMFxIt4I7mKZ9YIqioymCzLq9gwQbooMDQaHWBfEbwrbw\nqHyGO0aoSCqI3Haadr8faqU9GY/rOPNk3sgrDQoo//fb4hVC1CLQJ13hef4Y53CI\nrU7m2Ys6xt0nUW7/vGT1M0NPAgMBAAGjQjBAMA4GA1UdDwEB/wQEAwIBBjAPBgNV\nHRMBAf8EBTADAQH/MB0GA1UdDgQWBBR5tFnme7bl5AFzgAiIyBpY9umbbjANBgkq\nhkiG9w0BAQsFAAOCAgEAVR9YqbyyqFDQDLHYGmkgJykIrGF1XIpu+ILlaS/V9lZL\nubhzEFnTIZd+50xx+7LSYK05qAvqFyFWhfFQDlnrzuBZ6brJFe+GnY+EgPbk6ZGQ\n3BebYhtF8GaV0nxvwuo77x/Py9auJ/GpsMiu/X1+mvoiBOv/2X/qkSsisRcOj/KK\nNFtY2PwByVS5uCbMiogziUwthDyC3+6WVwW6LLv3xLfHTjuCvjHIInNzktHCgKQ5\nORAzI4JMPJ+GslWYHb4phowim57iaztXOoJwTdwJx4nLCgdNbOhdjsnvzqvHu7Ur\nTkXWStAmzOVyyghqpZXjFaH3pO3JLF+l+/+sKAIuvtd7u+Nxe5AW0wdeRlN8NwdC\njNPElpzVmbUq4JUagEiuTDkHzsxHpFKVK7q4+63SM1N95R1NbdWhscdCb+ZAJzVc\noyi3B43njTOQ5yOf+1CceWxG1bQVs5ZufpsMljq4Ui0/1lvh+wjChP4kqKOJ2qxq\n4RgqsahDYVvTH9w7jXbyLeiNdd8XM2w9U/t7y0Ff/9yi0GE44Za4rF2LN9d11TPA\nmRGunUHBcnWEvgJBQl9nJEiU0Zsnvgc/ubhPgXRR4Xq37Z0j4r7g1SgEEzwxA57d\nemyPxgcYxn/eR44/KJ4EBs+lVDR3veyJm+kXQ99b21/+jh5Xos1AnX5iItreGCc=\n-----END CERTIFICATE-----'
];
const json = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const servers = (l) => l && Array.isArray(l.dns) ? l.dns.filter((x) => typeof x === 'string' && net.isIP(x)).slice(0, 4) : [];
/** Not the car's own networks, private or reserved ones (BMW's 160.46 / 48 / 50 too). */
function publicIp(ip) {
    if (net.isIP(ip) !== 4) return false; const p = ip.split('.').map(Number), a = p[0], b = p[1];
    return !(a === 0 || a === 10 || a === 127 || a >= 224 || a === 100 && b >= 64 && b <= 127 || a === 169 && b === 254 || a === 172 && b >= 16 && b <= 31 || a === 192 && (b === 168 || b === 0) || a === 198 && (b === 18 || b === 19) || a === 160 && (b === 46 || b === 48 || b === 50));
}
function resolve(host, list) {
    return new Promise((ok, no) => { const dns = require('dns'), r = new dns.Resolver(), t = setTimeout(() => { try { r.cancel(); } catch (e) { /* done */ } no(Object.assign(new Error('DNS'), { code: 'DNS timeout' })); }, 8000);
        r.setServers(list); r.resolve4(host, (e, a) => { clearTimeout(t); const ip = !e && a && a.find(publicIp); if (ip) ok(ip); else no(Object.assign(new Error('DNS'), { code: 'DNS' })); }); });
}
function request(ip, p, ca) {
    return new Promise((ok, no) => { let size = 0, done = false; const parts = [], end = (e, v) => { if (done) return; done = true; clearTimeout(t); if (e) no(e); else ok(v); };
        const o = { host: ip, port: 443, servername: HOST, agent: false, method: 'GET', path: p, rejectUnauthorized: true, headers: { Host: HOST, 'User-Agent': 'car-lyrics/1.0', Accept: 'application/json', Connection: 'close' } }; if (ca) o.ca = ca;
        const req = require('https').request(o, (res) => { res.on('data', (d) => { size += d.length; if (size > MAX_BODY) { req.abort(); end(Object.assign(new Error('large'), { code: 'too large' })); } else parts.push(d); });
            res.on('end', () => end(null, { status: res.statusCode, body: Buffer.concat(parts).toString('utf8') })); res.on('error', end); });
        const t = setTimeout(() => { req.abort(); end(Object.assign(new Error('timeout'), { code: 'timeout' })); }, TIMEOUT_MS);
        req.on('error', (e) => end(e)); req.end(); });
}
const PHONE_MS = 25000, FRESH_MS = 5000, FAILED_MS = 600000;
class PhoneWay {
    // send(object): a line to the helper, false: it is not there
    constructor(send, clock, wait) { this.send = send; this.clock = clock || Date.now; this.wait = wait || PHONE_MS; this.n = Date.now() % 1e9; this.open = null; this.seen = -Infinity; }
    /** The helper's word, each frame: {on}: a phone waits for a request; age: how old it is (ms). */
    there(status, age) { if (status && status.on === true && age < FRESH_MS) this.seen = this.clock(); }
    ready() { const d = this.clock() - this.seen; return d >= 0 && d < FRESH_MS; }
    get(p) {
        this.end({ error: 'phone' }); const n = ++this.n;
        return new Promise((ok, no) => {
            const o = this.open = { n, ok, no, timer: setTimeout(() => { if (this.open === o) this.end({ error: 'phone timeout' }); }, this.wait) };
            if (this.send({ t: 'lyricsGet', n, path: p }) === false) this.end({ error: 'phone' });
        });
    }
    end(m) { const o = this.open; if (!o) return; this.open = null; clearTimeout(o.timer); if (typeof m.body === 'string') o.ok({ status: m.status, body: m.body }); else o.no(Object.assign(new Error('phone'), { code: String(m.error || 'phone').slice(0, 40) })); }
    /** The phone's answer: {n, status, body} or {n, error}. */
    event(m) { if (this.open && m.n === this.open.n) this.end(m); }
}
const UNKNOWN_CA = /^(UNABLE_TO_|SELF_SIGNED|CERT_UNTRUSTED|DEPTH_ZERO)/;
class LyricsNet {
    constructor(dataDir, opts) { const o = opts || {}; this.own = path.join(dataDir, 'uplink.json'); this.system = o.system || SYSTEM_LEASE; this.resolve = o.resolve || resolve; this.request = o.request || request; this.addr = null; this.roots = false; this.phone = o.phone || null; this.failedAt = null; }
    lease() { const l = json(this.own); return l && typeof l.ip === 'string' && net.isIP(l.ip) && servers(l).length ? l : null; }
    /** Whether the phone's way is wanted: no way of the car's own, or it did not get through in the last ten minutes. */
    needPhone() { const d = Date.now() - this.failedAt; return !this.lease() || this.failedAt !== null && d >= 0 && d < FAILED_MS; }
    /** 'ok'; 'phone': over the phone app; 'unrouted': the car is online but the Store has not given this app its way out; 'offline'. */
    ready() { if (this.lease()) return 'ok'; if (this.phone && this.phone.ready()) return 'phone'; const s = json(this.system); return s && s.ip ? 'unrouted' : 'offline'; }
    get(p) {
        const l = this.lease(), over = () => this.phone && this.phone.ready();
        if (typeof p !== 'string' || !/^\/api\/[\x21-\x7e]*$/.test(p)) return Promise.reject(Object.assign(new Error('path'), { code: 'path' }));
        if (!l) return over() ? this.phone.get(p) : Promise.reject(Object.assign(new Error('offline'), { code: 'offline' }));
        if (over() && this.needPhone()) return this.phone.get(p);
        return this.direct(p, l).then((r) => { this.failedAt = null; return r; }, (e) => { this.failedAt = Date.now(); if (over()) return this.phone.get(p); throw e; });
    }
    direct(p, l) {
        const now = Date.now();
        const a = this.addr && now - this.addr.at < DNS_MS && now >= this.addr.at ? Promise.resolve(this.addr.ip) : Promise.resolve(this.resolve(HOST, servers(l))).then((ip) => { this.addr = { ip, at: now }; return ip; });
        return a.then((ip) => this.request(ip, p, this.roots ? ROOTS : null).catch((e) => { if (this.roots || !UNKNOWN_CA.test(e.code || '')) throw e; return this.request(ip, p, ROOTS).then((r) => { this.roots = true; return r; }); })).catch((e) => { this.addr = null; throw e; });
    }
}
module.exports = { LyricsNet, PhoneWay, publicIp, ROOTS, HOST };
