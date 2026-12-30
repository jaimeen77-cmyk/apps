// SPDX-License-Identifier: MPL-2.0
// Copyright (C) 2026 Robert Nisipeanu
'use strict';
/* The phone's map as Maps on cluster decodes it (its cluster_map_pictures.js,
 * waze-on-cluster README "The map's pictures"). Locally modified for HUD
 * Redline (zoom-map.js): a picture's pixels are read only when asked for, and
 * only the rows asked for; otherwise just its size and time are kept.
 *
 *   const feed = open();
 *   feed.state     'connecting', 'missing' (no such socket) or 'open'
 *   feed.shown     whether there is a map to show
 *   feed.last      the last picture's { seq, w, h, stride, part, at } or null
 *   feed.rows(y0, y1)   its rows y0..y1 (both even): { y, uv, stride } or null
 *   feed.close()
 *
 * Full-range BT.601 4:2:0: uv's rows hold u in the first half and v in the
 * second. Node 8, no dependencies. */
const fs = require('fs');
const net = require('net');

const SOCK = '/run/waze-on-cluster/pictures.sock';
const RETRY_MS = 5000;

function open(opts) {
    const o = opts || {}, now = o.now || (() => Date.now());
    let sock = null, timer = null, closed = false, file = -1, hello = null, yBuf = null, uvBuf = null;
    const word = Buffer.alloc(8);
    const feed = { state: 'connecting', shown: false, last: null, count: 0 };
    const seqAt = (at) => { fs.readSync(file, word, 0, 8, at); return word.readUInt32LE(0) + word.readUInt32LE(4) * 0x100000000; };

    feed.rows = (y0, y1) => {
        const p = feed.last;
        if (!p || !feed.shown || !hello || file < 0 || y0 < 0 || y1 > p.h || y1 <= y0) return null;
        const at = p.slot * hello.slot_bytes, px = at + hello.pixels_at, ny = (y1 - y0) * p.stride, nuv = ((y1 - y0) >> 1) * p.stride;
        if (!yBuf || yBuf.length < ny) { yBuf = Buffer.alloc(ny); uvBuf = Buffer.alloc(nuv); }
        try {
            if (fs.readSync(file, yBuf, 0, ny, px + y0 * p.stride) !== ny) return null;
            if (fs.readSync(file, uvBuf, 0, nuv, px + p.stride * p.h + (y0 >> 1) * p.stride) !== nuv) return null;
            /* its number still there after the pixels were read: they were its own */
            if (seqAt(at) !== p.seq) return null;
        } catch (e) { return null; }
        return { y: yBuf, uv: uvBuf, stride: p.stride };
    };

    function connect() {
        timer = null;
        const s = sock = net.connect(o.sock || SOCK);
        let buf = '';
        s.setEncoding('utf8');
        s.on('error', (e) => { feed.state = e && (e.code === 'ENOENT' || e.code === 'ECONNREFUSED') ? 'missing' : 'connecting'; });   /* its close follows */
        s.on('close', () => {
            if (file >= 0) fs.closeSync(file);
            file = -1;
            hello = null;
            feed.shown = false;
            feed.last = null;
            if (feed.state === 'open') feed.state = 'connecting';
            if (closed) return;
            timer = setTimeout(connect, o.retryMs || RETRY_MS);
        });
        s.on('data', (d) => {
            const lines = (buf + d).split('\n');
            buf = lines.pop();
            for (const line of lines) {
                let ev;
                try { ev = JSON.parse(line); } catch (e) { continue; }
                if (ev === null || typeof ev !== 'object') continue;
                if (ev.ev === 'hello') {
                    if (ev.version !== 1) return s.destroy();
                    try { file = fs.openSync(ev.path, 'r'); } catch (e) { return s.destroy(); }
                    hello = ev;
                    feed.state = 'open';
                } else if (ev.ev === 'map') {
                    feed.shown = ev.shown === 1;
                    if (!feed.shown) feed.last = null;
                } else if (ev.ev === 'picture' && ev.format === 'yuv420') {
                    feed.count++;
                    feed.last = { seq: ev.seq, slot: ev.slot, w: ev.w, h: ev.h, stride: ev.stride, at: now(),
                        part: ev.part_w ? { x: ev.part_x, y: ev.part_y, w: ev.part_w, h: ev.part_h } : null };
                }
            }
        });
    }

    connect();
    feed.close = () => {
        closed = true;
        clearTimeout(timer);
        if (sock) sock.destroy();
    };
    return feed;
}

module.exports = { open: open, SOCK: SOCK };
