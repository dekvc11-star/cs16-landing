// ===== CS 1.6 Landing Page - A2S Status =====

const SERVER_IP = '5.230.179.242';
const SERVER_PORT = 27015;
const API_URL = '/api/a2s'; // Vercel serverless function

const statusCard = document.getElementById('statusCard');
const pulseDot = document.getElementById('pulseDot');
const statusText = document.getElementById('statusText');
const mapName = document.getElementById('mapName');
const playersOnline = document.getElementById('playersOnline');
const serverPing = document.getElementById('serverPing');
const connectBtn = document.getElementById('connectBtn');
const toast = document.getElementById('toast');

let refreshInterval = null;
const REFRESH_MS = 15000; // 15 секунд

// ===== UI HELPERS =====
function showToast(message = 'IP скопирован!') {
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2500);
}

function setLoading(isLoading) {
    statusCard.classList.toggle('loading', isLoading);
    if (isLoading) {
        pulseDot.className = 'pulse-dot';
        statusText.className = 'status-text';
        statusText.textContent = 'Проверка...';
    }
}

function setStatus(online, data = {}) {
    statusCard.classList.remove('loading');

    if (online) {
        pulseDot.className = 'pulse-dot online';
        statusText.className = 'status-text online';
        statusText.textContent = 'Сервер онлайн';
        mapName.textContent = data.map || '—';
        playersOnline.textContent = `${data.players || 0} / ${data.maxplayers || 20}`;
        serverPing.textContent = typeof data.ping === 'number' ? `${data.ping} ms` : '— ms';
        connectBtn.href = `steam://connect/${SERVER_IP}:${SERVER_PORT}`;
        connectBtn.style.pointerEvents = 'auto';
        connectBtn.style.opacity = '1';
    } else {
        pulseDot.className = 'pulse-dot offline';
        statusText.className = 'status-text offline';
        statusText.textContent = 'Сервер недоступен';
        mapName.textContent = '—';
        playersOnline.textContent = '— / —';
        serverPing.textContent = '— ms';
        connectBtn.style.pointerEvents = 'none';
        connectBtn.style.opacity = '0.5';
    }
}

// ===== A2S FETCH =====
async function fetchServerStatus() {
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);

        const res = await fetch(API_URL, {
            signal: controller.signal,
            headers: { 'Accept': 'application/json' }
        });

        clearTimeout(timeout);

        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const data = await res.json();

        // Ожидаем формат: { online: true, map, players, maxplayers, ping, playersList: [...] }
        setStatus(data.online === true, data);

        // Обновим карты если есть
        if (data.map) updateMapTags(data.map);

    } catch (err) {
        console.warn('[A2S] Fetch failed:', err.message);
        setStatus(false);
    }
}

function updateMapTags(currentMap) {
    const mapList = document.getElementById('mapList');
    if (!mapList) return;

    const maps = [
        'de_dust2', 'de_dust2_2x2', 'de_mirage', 'de_inferno', 'de_inferno_2x2',
        'de_tuscan', 'de_nuke', 'de_train', 'de_vertigo', 'de_dust2002',
        'de_aztec', 'de_cbble', 'de_prodigy', 'de_dust', 'de_chateau',
        'de_survivor', 'de_piranesi', 'cs_office', 'cs_italy', 'cs_assault',
        'cs_747', 'cs_mansion', 'cs_estate', 'cs_militia'
    ];

    mapList.innerHTML = maps.map(m =>
        `<span class="map-tag ${m === currentMap ? 'active' : ''} ${m === 'de_dust2_2x2' ? 'night' : ''}">${m}</span>`
    ).join('');
}

// ===== COPY IP =====
function copyIP() {
    const ip = `${SERVER_IP}:${SERVER_PORT}`;
    navigator.clipboard.writeText(ip).then(() => {
        showToast(`Скопировано: ${ip}`);
    }).catch(() => {
        // Fallback
        const input = document.createElement('input');
        input.value = ip;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
        showToast(`Скопировано: ${ip}`);
    });
}

// ===== INIT =====
document.addEventListener('DOMContentLoaded', () => {
    // Первый запрос
    fetchServerStatus();

    // Автообновление
    refreshInterval = setInterval(fetchServerStatus, REFRESH_MS);

    // Очистка при уходе
    window.addEventListener('beforeunload', () => {
        if (refreshInterval) clearInterval(refreshInterval);
    });

    // Кнопка копирования IP
    document.querySelector('.btn-tertiary')?.addEventListener('click', copyIP);
});

// Видимость вкладки — пауза обновлений
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        if (refreshInterval) clearInterval(refreshInterval);
    } else {
        fetchServerStatus();
        refreshInterval = setInterval(fetchServerStatus, REFRESH_MS);
    }
});