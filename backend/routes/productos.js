const express = require('express');
const { getPool, sql } = require('../db/connection');
const { requireStaff, requireAdmin } = require('../middleware/auth');
const router = express.Router();

function err(res, m, s = 500) { res.status(s).json({ ok: false, error: String(m) }); }
function safeInt(v) { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : null; }
function trimStr(v, max = 200) { return typeof v === 'string' ? v.trim().substring(0, max) : null; }

// ── PÚBLICO ─────────────────────────────────────

// GET /api/productos — catálogo para clientes (solo Activo)
router.get('/', async (req, res) => {
    const { search, marca } = req.query;
    try {
        const db = await getPool(), r = db.request();
        let q = 'SELECT * FROM v_catalogo WHERE 1=1';
        if (search) { q += ' AND (nombre LIKE @s OR marca LIKE @s OR modelo LIKE @s)'; r.input('s', sql.NVarChar, `%${trimStr(search, 100)}%`); }
        if (marca) { q += ' AND marca=@marca'; r.input('marca', sql.NVarChar, trimStr(marca, 100)); }
        q += ' ORDER BY marca,nombre';
        res.json({ ok: true, data: (await r.query(q)).recordset });
    } catch (e) { err(res, 'Error al cargar catálogo'); }
});

// GET /api/productos/marcas
router.get('/marcas', async (req, res) => {
    try {
        const db = await getPool();
        const r = await db.request().query("SELECT DISTINCT marca FROM productos WHERE estado='Activo' ORDER BY marca");
        res.json({ ok: true, data: r.recordset.map(x => x.marca) });
    } catch (e) { err(res, 'Error al cargar marcas'); }
});

// ── PROTEGIDO: STAFF (admin+vendedor) ───────────

// GET /api/productos/admin — todos (incluye suspendidos)
router.get('/admin', requireStaff, async (req, res) => {
    const { search } = req.query;
    try {
        const db = await getPool(), r = db.request();
        let q = `SELECT p.*, COALESCE(SUM(i.stock),0) AS stock_total
               FROM productos p LEFT JOIN inventario i ON i.id_producto=p.id
               WHERE p.estado != 'Inactivo'`;
        if (search) { q += ' AND (p.nombre LIKE @s OR p.marca LIKE @s OR p.referencia LIKE @s)'; r.input('s', sql.NVarChar, `%${trimStr(search, 100)}%`); }
        q += ` GROUP BY p.id,p.nombre,p.referencia,p.marca,p.modelo,p.descripcion,
             p.almacenamiento,p.ram,p.pantalla,p.camara_principal,p.bateria,
             p.procesador,p.sistema_op,p.color,p.garantia,p.precio,p.imagen_url,
             p.estado,p.creado_en,p.actualizado_en ORDER BY p.estado,p.marca,p.nombre`;
        res.json({ ok: true, data: (await r.query(q)).recordset });
    } catch (e) { err(res, 'Error al cargar productos'); }
});

// GET /api/productos/inventario
router.get('/inventario', requireStaff, async (req, res) => {
    const { sede, search, stock } = req.query;
    try {
        const db = await getPool(), r = db.request();
        let q = 'SELECT * FROM v_inventario WHERE 1=1';
        if (sede) { const sid = safeInt(sede); if (!sid) return err(res, 'Sede inválida', 400); q += ' AND id_sede=@sede'; r.input('sede', sql.Int, sid); }
        if (search) { q += ' AND (producto LIKE @s OR ref LIKE @s OR marca LIKE @s)'; r.input('s', sql.NVarChar, `%${trimStr(search, 100)}%`); }
        if (stock) { q += ' AND estado_stock=@stock'; r.input('stock', sql.NVarChar, trimStr(stock, 20)); }
        q += ' ORDER BY marca,producto';
        res.json({ ok: true, data: (await r.query(q)).recordset });
    } catch (e) { err(res, 'Error al cargar inventario'); }
});

// ── PROTEGIDO: SOLO ADMIN ───────────────────────

// POST /api/productos
router.post('/', requireAdmin, async (req, res) => {
    const b = req.body || {};
    const nombre = trimStr(b.nombre, 200), referencia = trimStr(b.referencia, 50);
    if (!nombre || !referencia) return err(res, 'Nombre y referencia son obligatorios', 400);
    const precio = parseFloat(b.precio);
    if (!Number.isFinite(precio) || precio < 0) return err(res, 'Precio inválido (debe ser ≥ 0)', 400);
    const stock_inicial = Math.max(0, parseInt(b.stock_inicial, 10) || 0);
    const id_sede = safeInt(b.id_sede);
    try {
        const db = await getPool();
        // Insertar producto y obtener ID generado
        const result = await db.request()
            .input('nombre', sql.NVarChar(200), nombre).input('referencia', sql.NVarChar(50), referencia)
            .input('marca', sql.NVarChar(100), trimStr(b.marca, 100)).input('modelo', sql.NVarChar(100), trimStr(b.modelo, 100))
            .input('descripcion', sql.NVarChar(sql.MAX), trimStr(b.descripcion, 2000))
            .input('almacenamiento', sql.NVarChar(50), trimStr(b.almacenamiento, 50)).input('ram', sql.NVarChar(30), trimStr(b.ram, 30))
            .input('pantalla', sql.NVarChar(50), trimStr(b.pantalla, 50)).input('camara', sql.NVarChar(80), trimStr(b.camara_principal, 80))
            .input('bateria', sql.NVarChar(30), trimStr(b.bateria, 30)).input('procesador', sql.NVarChar(100), trimStr(b.procesador, 100))
            .input('sistema_op', sql.NVarChar(50), trimStr(b.sistema_op, 50)).input('color', sql.NVarChar(50), trimStr(b.color, 50))
            .input('garantia', sql.NVarChar(30), trimStr(b.garantia, 30) || '1 año')
            .input('precio', sql.Decimal(12, 2), precio)
            .query(`INSERT INTO productos (nombre,referencia,marca,modelo,descripcion,almacenamiento,ram,pantalla,camara_principal,bateria,procesador,sistema_op,color,garantia,precio)
                    OUTPUT INSERTED.id
                    VALUES (@nombre,@referencia,@marca,@modelo,@descripcion,@almacenamiento,@ram,@pantalla,@camara,@bateria,@procesador,@sistema_op,@color,@garantia,@precio)`);
        const nuevoId = result.recordset[0].id;
        // Si se indicó sede + stock, crear registro en inventario
        if (id_sede && stock_inicial > 0) {
            await db.request()
                .input('id_prod', sql.Int, nuevoId)
                .input('id_sede', sql.Int, id_sede)
                .input('stock', sql.Int, stock_inicial)
                .query('INSERT INTO inventario (id_producto, id_sede, stock) VALUES (@id_prod, @id_sede, @stock)');
        }
        res.json({ ok: true, mensaje: stock_inicial > 0 ? `Producto creado con ${stock_inicial} unidades en stock` : 'Producto creado (sin stock asignado)' });
    } catch (e) {
        if (e.message && e.message.includes('UNIQUE')) return err(res, 'Ya existe un producto con esa referencia', 409);
        err(res, 'Error al crear producto');
    }
});

// PATCH /api/productos/:id/stock — actualizar stock de un producto en una sede
router.patch('/:id/stock', requireAdmin, async (req, res) => {
    const id = safeInt(req.params.id);
    if (!id) return err(res, 'ID inválido', 400);
    const b = req.body || {};
    const id_sede = safeInt(b.id_sede);
    const cantidad = parseInt(b.cantidad, 10);
    if (!id_sede) return err(res, 'Sede es obligatoria', 400);
    if (!Number.isFinite(cantidad) || cantidad < 0) return err(res, 'Cantidad inválida (≥ 0)', 400);
    try {
        const db = await getPool();
        // Upsert: si ya existe el registro, actualizar; si no, insertar
        const existing = await db.request()
            .input('pid', sql.Int, id).input('sid', sql.Int, id_sede)
            .query('SELECT id FROM inventario WHERE id_producto=@pid AND id_sede=@sid');
        if (existing.recordset[0]) {
            await db.request()
                .input('pid', sql.Int, id).input('sid', sql.Int, id_sede).input('stock', sql.Int, cantidad)
                .query('UPDATE inventario SET stock=@stock, actualizado_en=GETDATE() WHERE id_producto=@pid AND id_sede=@sid');
        } else {
            await db.request()
                .input('pid', sql.Int, id).input('sid', sql.Int, id_sede).input('stock', sql.Int, cantidad)
                .query('INSERT INTO inventario (id_producto, id_sede, stock) VALUES (@pid, @sid, @stock)');
        }
        res.json({ ok: true, mensaje: `Stock actualizado a ${cantidad} unidades` });
    } catch (e) { err(res, 'Error al actualizar stock'); }
});

// PUT /api/productos/:id
router.put('/:id', requireAdmin, async (req, res) => {
    const id = safeInt(req.params.id);
    if (!id) return err(res, 'ID inválido', 400);
    const b = req.body || {};
    const nombre = trimStr(b.nombre, 200), referencia = trimStr(b.referencia, 50);
    if (!nombre || !referencia) return err(res, 'Nombre y referencia son obligatorios', 400);
    const precio = parseFloat(b.precio);
    if (!Number.isFinite(precio) || precio < 0) return err(res, 'Precio inválido', 400);
    try {
        const db = await getPool();
        const check = await db.request().input('id', sql.Int, id).query('SELECT id FROM productos WHERE id=@id');
        if (!check.recordset[0]) return err(res, 'Producto no encontrado', 404);
        await db.request().input('id', sql.Int, id)
            .input('nombre', sql.NVarChar(200), nombre).input('referencia', sql.NVarChar(50), referencia)
            .input('marca', sql.NVarChar(100), trimStr(b.marca, 100)).input('modelo', sql.NVarChar(100), trimStr(b.modelo, 100))
            .input('descripcion', sql.NVarChar(sql.MAX), trimStr(b.descripcion, 2000))
            .input('almacenamiento', sql.NVarChar(50), trimStr(b.almacenamiento, 50)).input('ram', sql.NVarChar(30), trimStr(b.ram, 30))
            .input('pantalla', sql.NVarChar(50), trimStr(b.pantalla, 50)).input('camara', sql.NVarChar(80), trimStr(b.camara_principal, 80))
            .input('bateria', sql.NVarChar(30), trimStr(b.bateria, 30)).input('procesador', sql.NVarChar(100), trimStr(b.procesador, 100))
            .input('sistema_op', sql.NVarChar(50), trimStr(b.sistema_op, 50)).input('color', sql.NVarChar(50), trimStr(b.color, 50))
            .input('garantia', sql.NVarChar(30), trimStr(b.garantia, 30) || '1 año')
            .input('precio', sql.Decimal(12, 2), precio)
            .query(`UPDATE productos SET nombre=@nombre,referencia=@referencia,marca=@marca,modelo=@modelo,
                    descripcion=@descripcion,almacenamiento=@almacenamiento,ram=@ram,pantalla=@pantalla,
                    camara_principal=@camara,bateria=@bateria,procesador=@procesador,sistema_op=@sistema_op,
                    color=@color,garantia=@garantia,precio=@precio,actualizado_en=GETDATE() WHERE id=@id`);
        res.json({ ok: true, mensaje: 'Producto actualizado' });
    } catch (e) {
        if (e.message && e.message.includes('UNIQUE')) return err(res, 'Referencia duplicada', 409);
        err(res, 'Error al actualizar producto');
    }
});

// PATCH /api/productos/:id/suspender
router.patch('/:id/suspender', requireAdmin, async (req, res) => {
    const id = safeInt(req.params.id);
    if (!id) return err(res, 'ID inválido', 400);
    try {
        const db = await getPool();
        const r = await db.request().input('id', sql.Int, id).query('SELECT estado FROM productos WHERE id=@id AND estado!=\'Inactivo\'');
        if (!r.recordset[0]) return err(res, 'Producto no encontrado', 404);
        const nuevoEstado = r.recordset[0].estado === 'Activo' ? 'Suspendido' : 'Activo';
        await db.request().input('id', sql.Int, id).input('e', sql.NVarChar, nuevoEstado)
            .query('UPDATE productos SET estado=@e,actualizado_en=GETDATE() WHERE id=@id');
        res.json({ ok: true, mensaje: `Producto ${nuevoEstado.toLowerCase()}`, estado: nuevoEstado });
    } catch (e) { err(res, 'Error al cambiar estado'); }
});

// DELETE /api/productos/:id (soft delete)
router.delete('/:id', requireAdmin, async (req, res) => {
    const id = safeInt(req.params.id);
    if (!id) return err(res, 'ID inválido', 400);
    try {
        const db = await getPool();
        await db.request().input('id', sql.Int, id)
            .query("UPDATE productos SET estado='Inactivo',actualizado_en=GETDATE() WHERE id=@id");
        res.json({ ok: true, mensaje: 'Producto eliminado' });
    } catch (e) { err(res, 'Error al eliminar'); }
});

module.exports = router;
