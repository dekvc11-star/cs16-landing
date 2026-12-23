#!/usr/bin/env node
// Lightweight A2S_INFO query for CS 1.6 / Source servers (no external dependencies).
// Usage: node scripts/query-a2s.mjs > status.json
// Environment overrides: SERVER_IP, SERVER_PORT, A2S_TIMEOUT_MS

import dgram from 'node:dgram';
import process from 'node:process';

const HOST = process.env.SERVER_IP || '5.230.179.242';
const PORT = Number(process.env.SERVER_PORT || 27015);
const TIMEOUT_MS = Number(process.env.A2S_TIMEOUT_MS || 5000);

function readCString(buf, offset) {
    const end = buf.indexOf(0, offset);
    if (end === -1) return [buf.toString('utf8', offset), buf.length];
    return [buf.toString('utf8', offset, end), end + 1];
}

function parseInfo(buf) {
    if (buf.length < 5 || buf.readUInt32LE(0) !== 0xffffffff) return null;

    const type = String.fromCharCode(buf[4]);
    let off = 5;

    if (type === 'I') {
        // Source A2S_INFO response
        off += 1; // protocol
        let name, map, folder, game;
        [name, off] = readCString(buf, off);
        [map, off] = readCString(buf, off);
        [folder, off] = readCString(buf, off);
        [game, off] = readCString(buf, off);
        off += 2; // app id
        return {
            map,
            players: buf[off],
            maxplayers: buf[off + 1],
            serverName: name,
            game
        };
    }

    if (type === 'm') {
        // GoldSrc A2S_INFO response
        off += 1; // protocol
        let name, map, folder, game;
        [name, off] = readCString(buf, off);
        [map, off] = readCString(buf, off);
        [folder, off] = readCString(buf, off);
        [game, off] = readCString(buf, off);
        return {
            map,
            players: buf[off],
            maxplayers: buf[off + 1],
            serverName: name,
            game
        };
    }

    return null;
}

function query() {
    return new Promise((resolve, reject) => {
        const socket = dgram.createSocket('udp4');
        const started = Date.now();
        let settled = false;

        const done = (err, result) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            socket.close();
            if (err) reject(err);
            else resolve(result);
        };

        const timer = setTimeout(() => done(new Error('A2S query timeout')), TIMEOUT_MS);

        socket.on('error', (err) => done(err));

        socket.on('message', (msg) => {
            if (msg.length < 5) return;

            // Challenge response: 0x41 + 4-byte challenge -> repeat with challenge appended.
            if (msg[4] === 0x41 && msg.length >= 9) {
                const payload = Buffer.concat([
                    Buffer.from([0xff, 0xff, 0xff, 0xff, 0x54]),
                    Buffer.from('Source Engine Query\0', 'ascii'),
                    msg.subarray(5, 9)
                ]);
                socket.send(payload, PORT, HOST, (err) => {
                    if (err) done(err);
                });
                return;
            }

            const info = parseInfo(msg);
            if (info) {
                done(null, { ...info, ping: Date.now() - started });
            }
        });

        const payload = Buffer.concat([
            Buffer.from([0xff, 0xff, 0xff, 0xff, 0x54]),
            Buffer.from('Source Engine Query\0', 'ascii')
        ]);
        socket.send(payload, PORT, HOST, (err) => {
            if (err) done(err);
        });
    });
}

try {
    const info = await query();
    const serverName = info.serverName || 'CS 1.6 Server';
    // Dynamic hostname contains the human-only online count, e.g. "CS 1.6 Public | Classic [3/20] de_dust2_2x2".
    // A2S players field includes bots, so prefer the hostname count when present.
    const humans = /\[(\d+)\/(\d+)\]/.exec(serverName);
    const players = humans ? Number(humans[1]) : (info.players ?? 0);
    const maxplayers = humans ? Number(humans[2]) : (info.maxplayers ?? 20);

    console.log(JSON.stringify({
        online: true,
        host: HOST,
        port: PORT,
        map: info.map || 'unknown',
        players,
        maxplayers,
        ping: info.ping,
        serverName,
        playersList: [],
        updatedAt: new Date().toISOString()
    }));
} catch (err) {
    console.log(JSON.stringify({
        online: false,
        host: HOST,
        port: PORT,
        error: err.message,
        ping: null,
        updatedAt: new Date().toISOString()
    }));
}
