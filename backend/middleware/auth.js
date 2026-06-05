// backend/middleware/auth.js
// Sesiones en memoria + middleware de autenticación y autorización
const crypto = require('crypto');

// ── Almacén de sesiones ──────────────────────────
const sessions = new Map();
const SESSION_TTL = 8 * 60 * 60 * 1000; // 8 horas

function createSession(user) {
    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, {
        user,
        createdAt: Date.now()
    });
    return token;
}

function destroySession(token) {
    sessions.delete(token);
}

function getSession(token) {
    const s = sessions.get(token);
    if (!s) return null;
    if (Date.now() - s.createdAt > SESSION_TTL) {
        sessions.delete(token);
        return null;
    }
    return s;
}

// Limpiar sesiones expiradas cada 30 min
setInterval(() => {
    const now = Date.now();
    for (const [token, s] of sessions) {
        if (now - s.createdAt > SESSION_TTL) sessions.delete(token);
    }
}, 30 * 60 * 1000);

// ── Middlewares ──────────────────────────────────

// Extrae usuario de la sesión y lo pone en req.user
// NO bloquea si no hay sesión (para rutas públicas)
function extractUser(req, res, next) {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (token) {
        const s = getSession(token);
        if (s) req.user = s.user;
    }
    next();
}

// Requiere estar autenticado
function requireAuth(req, res, next) {
    if (!req.user) {
        return res.status(401).json({ ok: false, error: 'No autenticado. Inicia sesión.' });
    }
    next();
}

// Requiere rol administrador
function requireAdmin(req, res, next) {
    if (!req.user) {
        return res.status(401).json({ ok: false, error: 'No autenticado.' });
    }
    if ((req.user.rol || '').toLowerCase() !== 'administrador') {
        return res.status(403).json({ ok: false, error: 'Acceso denegado. Se requiere rol administrador.' });
    }
    next();
}

// Requiere rol admin O vendedor (personal interno)
function requireStaff(req, res, next) {
    if (!req.user) {
        return res.status(401).json({ ok: false, error: 'No autenticado.' });
    }
    const rol = (req.user.rol || '').toLowerCase();
    if (rol !== 'administrador' && rol !== 'vendedor') {
        return res.status(403).json({ ok: false, error: 'Acceso denegado.' });
    }
    next();
}

module.exports = {
    createSession,
    destroySession,
    getSession,
    extractUser,
    requireAuth,
    requireAdmin,
    requireStaff
};
