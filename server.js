require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { getPool } = require('./backend/db/connection');
const { extractUser, requireAuth, requireAdmin, requireStaff } = require('./backend/middleware/auth');

const app = express();

// ── Middlewares globales ─────────────────────────
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Manejo de JSON malformado
app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ ok: false, error: 'JSON malformado en el cuerpo de la petición' });
    }
    next(err);
});

// Extraer usuario de sesión en TODAS las peticiones API
app.use('/api', extractUser);

// ── Rutas públicas (login, registro, catálogo) ──
app.use('/api', require('./backend/routes/auth'));

// Catálogo público: GET /api/productos, GET /api/productos/marcas
// Las rutas internas (admin, POST, PUT, DELETE) se protegen dentro del router
app.use('/api/productos', require('./backend/routes/productos'));

// ── Rutas protegidas (staff: admin+vendedor) ────
app.use('/api/ventas', requireStaff, require('./backend/routes/ventas'));

// Sedes lista: accesible por staff (para filtros de ventas y nueva venta)
app.get('/api/sedes/lista', requireStaff, async (req, res) => {
    try {
        const { sql } = require('./backend/db/connection');
        const db = await getPool();
        const r = await db.request().query("SELECT id,nombre,ciudad FROM sedes WHERE estado='Activa' ORDER BY nombre");
        res.json({ ok: true, data: r.recordset });
    } catch (e) { res.status(500).json({ ok: false, error: 'Error al cargar sedes' }); }
});

// ── Rutas protegidas (solo admin) ───────────────
app.use('/api/empleados', requireAdmin, require('./backend/routes/empleados'));
app.use('/api/sedes', requireAdmin, require('./backend/routes/sedes'));
app.use('/api/informes', requireAdmin, require('./backend/routes/informes'));

app.get('/api/roles', requireAdmin, async (req, res) => {
    try {
        const { sql } = require('./backend/db/connection');
        const db = await getPool();
        const r = await db.request().query("SELECT id,nombre FROM roles WHERE nombre!='cliente' ORDER BY nombre");
        res.json({ ok: true, data: r.recordset });
    } catch (e) { res.status(500).json({ ok: false, error: 'Error interno' }); }
});

// ── SPA fallback ────────────────────────────────
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// ── Global error handler ────────────────────────
app.use((err, req, res, _next) => {
    console.error('[SERVER ERROR]', err.message || err);
    if (!res.headersSent) {
        res.status(500).json({ ok: false, error: 'Error interno del servidor' });
    }
});

// ── Iniciar ─────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
    console.log(`\n🚀 http://localhost:${PORT}`);
    console.log('Cuentas: admin@claro.com / vendedor@claro.com / cliente@claro.com — contraseña: password\n');
    try { await getPool(); } catch (e) { console.error('❌ SQL Server:', e.message); }
});

// Evitar crash por errores no capturados
process.on('uncaughtException', (err) => { console.error('[UNCAUGHT]', err.message); });
process.on('unhandledRejection', (err) => { console.error('[UNHANDLED]', err); });
