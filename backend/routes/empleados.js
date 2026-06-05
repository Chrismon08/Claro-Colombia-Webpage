const express = require('express');
const bcrypt = require('bcrypt');
const { getPool, sql } = require('../db/connection');
const router = express.Router();

function err(res, m, s = 500) { res.status(s).json({ ok: false, error: String(m) }); }
function safeInt(v) { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : null; }
function trimStr(v, max = 200) { return typeof v === 'string' ? v.trim().substring(0, max) : null; }
function safeDate(v) { if (!v || typeof v !== 'string' || !v.trim()) return null; const d = new Date(v); return isNaN(d.getTime()) ? null : d; }
const VALID_ESTADOS = ['Activo', 'Suspendido', 'Inactivo'];
const VALID_ROLES = ['vendedor', 'administrador'];

// ── EMPLEADOS CRUD ─────────────────────────────

router.get('/', async (req, res) => {
    const { search, rol } = req.query;
    try {
        const db = await getPool(), r = db.request();
        let q = 'SELECT * FROM v_empleados WHERE 1=1';
        if (rol) { q += ' AND rol=@rol'; r.input('rol', sql.NVarChar, trimStr(rol, 50)); }
        if (search) { q += ' AND (nombre LIKE @s OR email LIKE @s OR documento LIKE @s)'; r.input('s', sql.NVarChar, `%${trimStr(search, 100)}%`); }
        q += ' ORDER BY nombre';
        res.json({ ok: true, data: (await r.query(q)).recordset });
    } catch (e) { err(res, 'Error al cargar empleados'); }
});

router.get('/sin-sede', async (req, res) => {
    try {
        const db = await getPool();
        const r = await db.request().query(`
            SELECT u.id,u.nombre,u.documento,r.nombre AS rol
            FROM usuarios u JOIN roles r ON r.id=u.id_rol
            WHERE u.id_sede IS NULL AND r.nombre IN ('vendedor','administrador') AND u.estado='Activo'
            ORDER BY u.nombre`);
        res.json({ ok: true, data: r.recordset });
    } catch (e) { err(res, 'Error al cargar empleados sin sede'); }
});

router.post('/', async (req, res) => {
    const b = req.body || {};
    const nombre = trimStr(b.nombre, 150), email = trimStr(b.email, 200), password = b.password, rol = trimStr(b.rol, 20);
    if (!nombre || !email) return err(res, 'Nombre y correo son obligatorios', 400);
    if (!password || typeof password !== 'string' || password.length < 4) return err(res, 'Contraseña mínimo 4 caracteres', 400);
    if (password.length > 100) return err(res, 'Contraseña demasiado larga', 400);
    if (!rol || !VALID_ROLES.includes(rol)) return err(res, 'Rol inválido. Use: vendedor o administrador', 400);
    try {
        const db = await getPool(), hash = await bcrypt.hash(password, 10);
        const rolRow = await db.request().input('rol', sql.NVarChar, rol).query('SELECT id FROM roles WHERE nombre=@rol');
        if (!rolRow.recordset[0]) return err(res, 'Rol no encontrado', 400);
        await db.request()
            .input('nombre', sql.NVarChar(150), nombre).input('email', sql.NVarChar(200), email.toLowerCase())
            .input('hash', sql.NVarChar(255), hash).input('id_rol', sql.TinyInt, rolRow.recordset[0].id)
            .input('documento', sql.NVarChar(20), trimStr(b.documento, 20)).input('telefono', sql.NVarChar(20), trimStr(b.telefono, 20))
            .query('INSERT INTO usuarios (nombre,email,password_hash,id_rol,documento,telefono) VALUES (@nombre,@email,@hash,@id_rol,@documento,@telefono)');
        res.json({ ok: true, mensaje: 'Empleado creado correctamente' });
    } catch (e) {
        if (e.message && e.message.includes('UNIQUE')) return err(res, 'Ese correo ya existe', 409);
        err(res, 'Error al crear empleado');
    }
});

router.put('/:id', async (req, res) => {
    const id = safeInt(req.params.id);
    if (!id) return err(res, 'ID inválido', 400);
    const b = req.body || {};
    const nombre = trimStr(b.nombre, 150), email = trimStr(b.email, 200), rol = trimStr(b.rol, 20);
    const estado = trimStr(b.estado, 15);
    if (!nombre || !email) return err(res, 'Nombre y correo son obligatorios', 400);
    if (!rol || !VALID_ROLES.includes(rol)) return err(res, 'Rol inválido', 400);
    if (estado && !VALID_ESTADOS.includes(estado)) return err(res, 'Estado inválido', 400);
    try {
        const db = await getPool();
        const check = await db.request().input('id', sql.Int, id).query('SELECT id FROM usuarios WHERE id=@id');
        if (!check.recordset[0]) return err(res, 'Empleado no encontrado', 404);
        const rolRow = await db.request().input('rol', sql.NVarChar, rol).query('SELECT id FROM roles WHERE nombre=@rol');
        if (!rolRow.recordset[0]) return err(res, 'Rol no encontrado', 400);
        let q = 'UPDATE usuarios SET nombre=@nombre,email=@email,id_rol=@id_rol,estado=@estado,documento=@doc,telefono=@tel,actualizado_en=GETDATE()';
        const r = db.request().input('id', sql.Int, id).input('nombre', sql.NVarChar(150), nombre)
            .input('email', sql.NVarChar(200), email.toLowerCase())
            .input('id_rol', sql.TinyInt, rolRow.recordset[0].id)
            .input('estado', sql.NVarChar(15), estado || 'Activo')
            .input('doc', sql.NVarChar(20), trimStr(b.documento, 20)).input('tel', sql.NVarChar(20), trimStr(b.telefono, 20));
        if (b.password && typeof b.password === 'string' && b.password.length >= 4) {
            const hash = await bcrypt.hash(b.password.substring(0, 100), 10);
            q += ',password_hash=@hash'; r.input('hash', sql.NVarChar(255), hash);
        }
        q += ' WHERE id=@id';
        await r.query(q);
        res.json({ ok: true, mensaje: 'Empleado actualizado' });
    } catch (e) {
        if (e.message && e.message.includes('UNIQUE')) return err(res, 'Correo duplicado', 409);
        err(res, 'Error al actualizar');
    }
});

router.patch('/:id/suspender', async (req, res) => {
    const id = safeInt(req.params.id);
    if (!id) return err(res, 'ID inválido', 400);
    try {
        const db = await getPool();
        const r = await db.request().input('id', sql.Int, id).query('SELECT estado FROM usuarios WHERE id=@id');
        if (!r.recordset[0]) return err(res, 'No encontrado', 404);
        const ne = r.recordset[0].estado === 'Activo' ? 'Suspendido' : 'Activo';
        await db.request().input('id', sql.Int, id).input('e', sql.NVarChar, ne)
            .query('UPDATE usuarios SET estado=@e,actualizado_en=GETDATE() WHERE id=@id');
        res.json({ ok: true, mensaje: `Empleado ${ne.toLowerCase()}`, estado: ne });
    } catch (e) { err(res, 'Error al cambiar estado'); }
});

router.delete('/:id', async (req, res) => {
    const id = safeInt(req.params.id);
    if (!id) return err(res, 'ID inválido', 400);
    // No permitir que un admin se elimine a sí mismo
    if (req.user && req.user.id === id) return err(res, 'No puedes eliminarte a ti mismo', 400);
    try {
        const db = await getPool();
        const check = await db.request().input('id', sql.Int, id).query('SELECT id FROM usuarios WHERE id=@id');
        if (!check.recordset[0]) return err(res, 'Empleado no encontrado', 404);
        await db.request().input('id', sql.Int, id).query('DELETE FROM usuarios WHERE id=@id');
        res.json({ ok: true, mensaje: 'Empleado eliminado' });
    } catch (e) { err(res, 'Error al eliminar. Puede tener ventas asociadas.'); }
});

// ── HELPER: sub-data CRUD factory ───────────────
function subCRUD(tabla, campos) {
    // GET /:id/tipo
    router.get(`/:id/${tabla}`, async (req, res) => {
        const uid = safeInt(req.params.id);
        if (!uid) return err(res, 'ID inválido', 400);
        try {
            const db = await getPool();
            const r = await db.request().input('id', sql.Int, uid)
                .query(`SELECT * FROM datos_${tabla}_emp WHERE id_usuario=@id ORDER BY id`);
            res.json({ ok: true, data: r.recordset });
        } catch (e) { err(res, 'Error al cargar datos'); }
    });

    // POST /:id/tipo
    router.post(`/:id/${tabla}`, async (req, res) => {
        const uid = safeInt(req.params.id);
        if (!uid) return err(res, 'ID inválido', 400);
        try {
            const db = await getPool(), b = req.body || {};
            // Verificar que el usuario existe
            const check = await db.request().input('uid', sql.Int, uid).query('SELECT id FROM usuarios WHERE id=@uid');
            if (!check.recordset[0]) return err(res, 'Empleado no encontrado', 404);
            const r = db.request().input('uid', sql.Int, uid);
            const cols = ['id_usuario'], vals = ['@uid'];
            for (const c of campos) {
                const val = c.type === 'date' ? safeDate(b[c.name]) : trimStr(b[c.name], c.max || 200);
                r.input(c.name, c.type === 'date' ? sql.Date : sql.NVarChar(c.max || 200), val);
                cols.push(c.name); vals.push('@' + c.name);
            }
            await r.query(`INSERT INTO datos_${tabla}_emp (${cols.join(',')}) VALUES (${vals.join(',')})`);
            res.json({ ok: true, mensaje: 'Registro agregado' });
        } catch (e) { err(res, 'Error al agregar registro'); }
    });

    // PUT /tipo/:rid
    router.put(`/${tabla}/:rid`, async (req, res) => {
        const rid = safeInt(req.params.rid);
        if (!rid) return err(res, 'ID inválido', 400);
        try {
            const db = await getPool(), b = req.body || {};
            const r = db.request().input('id', sql.Int, rid);
            const sets = [];
            for (const c of campos) {
                const val = c.type === 'date' ? safeDate(b[c.name]) : trimStr(b[c.name], c.max || 200);
                r.input(c.name, c.type === 'date' ? sql.Date : sql.NVarChar(c.max || 200), val);
                sets.push(`${c.name}=@${c.name}`);
            }
            await r.query(`UPDATE datos_${tabla}_emp SET ${sets.join(',')} WHERE id=@id`);
            res.json({ ok: true, mensaje: 'Actualizado' });
        } catch (e) { err(res, 'Error al actualizar'); }
    });

    // DELETE /tipo/:rid
    router.delete(`/${tabla}/:rid`, async (req, res) => {
        const rid = safeInt(req.params.rid);
        if (!rid) return err(res, 'ID inválido', 400);
        try {
            const db = await getPool();
            await db.request().input('id', sql.Int, rid).query(`DELETE FROM datos_${tabla}_emp WHERE id=@id`);
            res.json({ ok: true, mensaje: 'Eliminado' });
        } catch (e) { err(res, 'Error al eliminar'); }
    });
}

// Registrar sub-tablas con sus campos tipados
subCRUD('personales', [
    { name: 'sexo', max: 15 }, { name: 'estado_civil', max: 20 },
    { name: 'f_nacimiento', type: 'date' }, { name: 'tipo_rh', max: 5 }
]);
subCRUD('academicos', [
    { name: 'institucion', max: 150 }, { name: 'nivel', max: 50 },
    { name: 'f_inicio', type: 'date' }, { name: 'f_fin', type: 'date' }, { name: 'estado', max: 20 }
]);
subCRUD('laborales', [
    { name: 'empresa_anterior', max: 100 }, { name: 'cargo', max: 50 },
    { name: 'funciones', max: 300 }, { name: 'f_inicio', type: 'date' },
    { name: 'f_fin', type: 'date' }, { name: 'referencia', max: 200 }
]);
subCRUD('contacto', [
    { name: 'tel1', max: 20 }, { name: 'tel2', max: 20 },
    { name: 'correo', max: 100 }, { name: 'direccion', max: 200 }, { name: 'ciudad', max: 50 }
]);
subCRUD('familiares', [
    { name: 'nombre', max: 100 }, { name: 'parentesco', max: 30 }, { name: 'telefono', max: 20 }
]);

module.exports = router;
