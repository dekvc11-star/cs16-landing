// ===== Vercel Serverless Function: A2S Query =====
// GET /api/a2s → { online, map, players, maxplayers, ping, playersList }

// Node.js 18+ fetch is built-in
// Uses a2s-query via dynamic import (ESM)

export default async function handler(req, res) {
    // CORS headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    // Конфиг из env или дефолт
    const host = process.env.SERVER_IP || '5.230.179.242';
    const port = parseInt(process.env.SERVER_PORT) || 27015;
    const timeout = 5000;

    const start = Date.now();

    try {
        // Динамический импорт a2s-query (ESM)
        const { query } = await import('a2s-query');

        const data = await Promise.race([
            query({ host, port, timeout }),
            new Promise((_, reject) =>
                setTimeout(() => reject(new Error('Query timeout')), timeout)
            )
        ]);

        const ping = Date.now() - start;
        const serverName = data.name || 'CS 1.6 Server';
        // Hostname "CS 1.6 Public | Classic [3/20] map" reports human-only online count;
        // A2S players field includes bots, so prefer the hostname count when present.
        const humans = /\[(\d+)\/(\d+)\]/.exec(serverName);

        // Формируем ответ
        const response = {
            online: true,
            host,
            port,
            map: data.map || 'unknown',
            players: humans ? parseInt(humans[1], 10) : (data.players || 0),
            maxplayers: humans ? parseInt(humans[2], 10) : (data.maxPlayers || 20),
            ping,
            serverName,
            playersList: (data.playersList || []).map(p => ({
                name: p.name,
                score: p.score,
                duration: p.duration
            })),
            updatedAt: new Date().toISOString()
        };

        res.setHeader('Cache-Control', 'no-store, max-age=0');
        return res.status(200).json(response);

    } catch (err) {
        console.error('[A2S] Query error:', err.message);

        // Офлайн-ответ
        return res.status(200).json({
            online: false,
            host,
            port,
            error: err.message,
            ping: null,
            updatedAt: new Date().toISOString()
        });
    }
}