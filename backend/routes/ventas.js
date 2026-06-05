const express = require('express');
const { getPool, sql } = require('../db/connection');
const router = express.Router();

function err(res, m, s = 500) { res.status(s).json({ ok: false, error: String(m) }); }
function safeInt(v) { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : null; }
function trimStr(v, max = 200) { return typeof v === 'string' ? v.trim().substring(0, max) : null; }

// GET /api/ventas?id_sede=&id_vendedor=&search=
router.get('/', async (req, res) => {
    const { id_sede, id_vendedor, search } = req.query;
    try {
        const db = await getPool(), r = db.request();
        let q = 'SELECT * FROM v_ventas WHERE 1=1';
        if (id_sede) {
            const sid = safeInt(id_sede);
            if (!sid) return err(res, 'Sede inválida', 400);
            q += ' AND id_sede_val=@id_sede'; r.input('id_sede', sql.Int, sid);
        }
        if (id_vendedor) {
            const vid = safeInt(id_vendedor);
            if (!vid) return err(res, 'Vendedor inválido', 400);
            // Vendedor solo puede filtrar sus propias ventas
            const rol = (req.user?.rol || '').toLowerCase();
            if (rol === 'vendedor' && vid !== req.user.id)
                return err(res, 'Solo puedes consultar tus propias ventas', 403);
            q += ' AND id_vendedor=@id_vendedor'; r.input('id_vendedor', sql.Int, vid);
        }
        if (search) { q += ' AND (producto LIKE @s OR cliente LIKE @s OR vendedor LIKE @s OR sede LIKE @s)'; r.input('s', sql.NVarChar, `%${trimStr(search, 100)}%`); }
        q += ' ORDER BY fecha DESC';
        res.json({ ok: true, data: (await r.query(q)).recordset });
    } catch (e) { err(res, 'Error al cargar ventas'); }
});

// GET /api/ventas/clientes — lista de clientes para nueva venta
router.get('/clientes', async (req, res) => {
    try {
        const db = await getPool();
        const r = await db.request().query("SELECT u.id,u.nombre FROM usuarios u JOIN roles r ON r.id=u.id_rol WHERE r.nombre='cliente' AND u.estado='Activo' ORDER BY u.nombre");
        res.json({ ok: true, data: r.recordset });
    } catch (e) { err(res, 'Error al cargar clientes'); }
});

// POST /api/ventas — registrar via SP
router.post('/', async (req, res) => {
    const b = req.body || {};
    const id_producto = safeInt(b.id_producto);
    const id_sede = safeInt(b.id_sede);
    const cantidad = safeInt(b.cantidad) || 1;
    const id_cliente = safeInt(b.id_cliente); // puede ser null

    if (!id_producto) return err(res, 'Producto es obligatorio', 400);
    if (!id_sede) return err(res, 'Sede es obligatoria', 400);
    if (cantidad < 1 || cantidad > 100) return err(res, 'Cantidad inválida (1-100)', 400);

    // Forzar id_vendedor desde la sesión (no del body, para evitar suplantación)
    const id_vendedor = req.user?.id;
    if (!id_vendedor) return err(res, 'No autenticado', 401);

    try {
        const db = await getPool(), r = db.request();
        r.input('p_id_producto', sql.Int, id_producto);
        r.input('p_id_vendedor', sql.Int, id_vendedor);
        r.input('p_id_sede', sql.Int, id_sede);
        r.input('p_id_cliente', sql.Int, id_cliente);
        r.input('p_cantidad', sql.Int, cantidad);
        r.output('p_resultado', sql.NVarChar(200));
        const result = await r.execute('sp_registrar_venta');
        const msg = result.output.p_resultado;
        if (msg && msg.startsWith('ERROR')) return err(res, msg, 400);
        res.json({ ok: true, mensaje: msg || 'Venta registrada' });
    } catch (e) { err(res, 'Error al registrar venta'); }
});

module.exports = router;
