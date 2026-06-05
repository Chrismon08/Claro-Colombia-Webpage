const express = require('express');
const bcrypt  = require('bcrypt');
const { getPool, sql } = require('../db/connection');
const { createSession, destroySession, requireAuth } = require('../middleware/auth');
const router  = express.Router();

function err(res, msg, status = 500) {
    res.status(status).json({ ok: false, error: String(msg) });
}

// POST /api/login
router.post('/login', async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || typeof email !== 'string' || !password || typeof password !== 'string')
        return err(res, 'Correo y contraseña son obligatorios', 400);
    if (email.length > 200) return err(res, 'Correo demasiado largo', 400);

    try {
        const db = await getPool();
        const result = await db.request()
            .input('email', sql.NVarChar(200), email.trim().toLowerCase().substring(0, 200))
            .query(`
                SELECT u.id, u.nombre, u.email, u.password_hash,
                       u.id_sede, u.documento, u.telefono,
                       r.nombre AS rol,
                       s.nombre AS sede, s.ciudad
                FROM   usuarios u
                JOIN   roles   r ON r.id = u.id_rol
                LEFT JOIN sedes s ON s.id = u.id_sede
                WHERE  LOWER(u.email) = @email
                  AND  u.estado = 'Activo'
            `);

        const user = result.recordset[0];
        if (!user) return err(res, 'Correo o contraseña incorrectos', 401);

        const match = await bcrypt.compare(password, user.password_hash);
        if (!match) return err(res, 'Correo o contraseña incorrectos', 401);

        delete user.password_hash;
        const token = createSession(user);
        res.json({ ok: true, user, token });
    } catch (e) { err(res, 'Error interno del servidor'); }
});

// POST /api/logout
router.post('/logout', requireAuth, (req, res) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (token) destroySession(token);
    res.json({ ok: true, mensaje: 'Sesión cerrada' });
});

// POST /api/registro  (solo clientes)
router.post('/registro', async (req, res) => {
    const { nombre, email, password } = req.body || {};
    if (!nombre || typeof nombre !== 'string' || !email || typeof email !== 'string' ||
        !password || typeof password !== 'string')
        return err(res, 'Todos los campos son obligatorios', 400);
    if (nombre.length > 150) return err(res, 'Nombre demasiado largo', 400);
    if (email.length > 200) return err(res, 'Correo demasiado largo', 400);
    if (password.length < 4) return err(res, 'Contraseña debe tener mínimo 4 caracteres', 400);
    if (password.length > 100) return err(res, 'Contraseña demasiado larga', 400);

    try {
        const db   = await getPool();
        const hash = await bcrypt.hash(password, 10);

        await db.request()
            .input('nombre', sql.NVarChar(150), nombre.trim().substring(0, 150))
            .input('email',  sql.NVarChar(200), email.trim().toLowerCase().substring(0, 200))
            .input('hash',   sql.NVarChar(255), hash)
            .query(`INSERT INTO usuarios (nombre, email, password_hash, id_rol)
                    VALUES (@nombre, @email, @hash, 3)`);

        res.json({ ok: true, mensaje: 'Cuenta creada correctamente' });
    } catch (e) {
        if (e.message && (e.message.includes('UNIQUE') || e.message.includes('unique')))
            return err(res, 'Ese correo ya está registrado', 409);
        console.error('LOGIN ERROR:', e); err(res, e.message); 
    }
});

module.exports = router;
