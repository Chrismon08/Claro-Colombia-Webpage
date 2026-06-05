const express = require('express');
const { getPool, sql } = require('../db/connection');
const router = express.Router();

function err(res, m, s = 500) { res.status(s).json({ ok: false, error: String(m) }); }
function safeInt(v) { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : null; }
function trimStr(v, max = 200) { return typeof v === 'string' ? v.trim().substring(0, max) : null; }

router.get('/', async (req, res) => {
    const { search } = req.query;
    try {
        const db = await getPool(), r = db.request();
        let q = `SELECT s.id,s.nombre,s.ciudad,s.departamento,s.direccion,s.telefono,s.horario,s.estado,
                COUNT(u.id) AS total_empleados
                FROM sedes s LEFT JOIN usuarios u ON u.id_sede=s.id AND u.estado='Activo' AND u.id_rol IN (1,2)
                WHERE 1=1`;
        if (search) { q += ' AND (s.nombre LIKE @s OR s.ciudad LIKE @s OR s.direccion LIKE @s)'; r.input('s', sql.NVarChar, `%${trimStr(search, 100)}%`); }
        q += ' GROUP BY s.id,s.nombre,s.ciudad,s.departamento,s.direccion,s.telefono,s.horario,s.estado ORDER BY s.nombre';
        res.json({ ok: true, data: (await r.query(q)).recordset });
    } catch (e) { err(res, 'Error al cargar sedes'); }
});

router.get('/lista', async (req, res) => {
    try {
        const db = await getPool();
        const r = await db.request().query("SELECT id,nombre,ciudad FROM sedes WHERE estado='Activa' ORDER BY nombre");
        res.json({ ok: true, data: r.recordset });
    } catch (e) { err(res, 'Error al cargar lista de sedes'); }
});

router.get('/:id/empleados', async (req, res) => {
    const id = safeInt(req.params.id);
    if (!id) return err(res, 'ID de sede inválido', 400);
    const { search } = req.query;
    try {
        const db = await getPool(), r = db.request().input('id', sql.Int, id);
        let q = `SELECT u.id,u.nombre,u.documento,u.telefono,u.email,u.estado,r.nombre AS rol
                FROM usuarios u JOIN roles r ON r.id=u.id_rol
                WHERE u.id_sede=@id AND r.nombre IN ('vendedor','administrador')`;
        if (search) { q += ' AND (u.nombre LIKE @s OR u.email LIKE @s OR u.documento LIKE @s)'; r.input('s', sql.NVarChar, `%${trimStr(search, 100)}%`); }
        q += ' ORDER BY u.nombre';
        res.json({ ok: true, data: (await r.query(q)).recordset });
    } catch (e) { err(res, 'Error al cargar empleados'); }
});

router.post('/:id/asignar', async (req, res) => {
    const id_sede = safeInt(req.params.id);
    const id_empleado = safeInt((req.body || {}).id_empleado);
    if (!id_sede) return err(res, 'ID de sede inválido', 400);
    if (!id_empleado) return err(res, 'Falta el empleado o ID inválido', 400);
    try {
        const db = await getPool();
        // Verificar que sede existe
        const sede = await db.request().input('sid', sql.Int, id_sede).query("SELECT id FROM sedes WHERE id=@sid AND estado='Activa'");
        if (!sede.recordset[0]) return err(res, 'Sede no encontrada o inactiva', 404);
        // Verificar que empleado existe y no tiene sede
        const emp = await db.request().input('uid', sql.Int, id_empleado)
            .query("SELECT id,id_sede FROM usuarios u WHERE u.id=@uid AND u.id_rol IN (1,2)");
        if (!emp.recordset[0]) return err(res, 'Empleado no encontrado', 404);
        if (emp.recordset[0].id_sede) return err(res, 'El empleado ya tiene sede asignada', 400);
        await db.request().input('uid', sql.Int, id_empleado).input('sid', sql.Int, id_sede)
            .query('UPDATE usuarios SET id_sede=@sid,actualizado_en=GETDATE() WHERE id=@uid');
        res.json({ ok: true, mensaje: 'Empleado asignado a la sede' });
    } catch (e) { err(res, 'Error al asignar empleado'); }
});

router.post('/:id/desasignar', async (req, res) => {
    const id_sede = safeInt(req.params.id);
    const id_empleado = safeInt((req.body || {}).id_empleado);
    if (!id_sede || !id_empleado) return err(res, 'IDs inválidos', 400);
    try {
        const db = await getPool();
        // Verificar que el empleado pertenece a esa sede
        const emp = await db.request().input('uid', sql.Int, id_empleado).input('sid', sql.Int, id_sede)
            .query('SELECT id FROM usuarios WHERE id=@uid AND id_sede=@sid');
        if (!emp.recordset[0]) return err(res, 'El empleado no pertenece a esta sede', 400);
        await db.request().input('uid', sql.Int, id_empleado)
            .query('UPDATE usuarios SET id_sede=NULL,actualizado_en=GETDATE() WHERE id=@uid');
        res.json({ ok: true, mensaje: 'Empleado removido de la sede' });
    } catch (e) { err(res, 'Error al desasignar'); }
});

module.exports = router;
