const express = require('express');
const { getPool, sql } = require('../db/connection');
const router = express.Router();

function err(res, m, s = 500) { res.status(s).json({ ok: false, error: String(m) }); }
function safeInt(v) { const n = parseInt(v, 10); return Number.isFinite(n) && n > 0 ? n : null; }

const AGRUPACIONES = ['diaria', 'semanal', 'mensual', 'anual'];

router.get('/ventas', async (req, res) => {
    const { agrupacion, id_vendedor } = req.query;
    const ag = AGRUPACIONES.includes((agrupacion || '').toLowerCase()) ? agrupacion.toLowerCase() : 'mensual';
    try {
        const db = await getPool(), r = db.request();
        let selectLabel, groupBy, orderBy;
        switch (ag) {
            case 'diaria':
                selectLabel = `CONVERT(VARCHAR(10),v.fecha,120) AS label`;
                groupBy = `CONVERT(VARCHAR(10),v.fecha,120)`;
                orderBy = `CONVERT(VARCHAR(10),v.fecha,120)`;
                break;
            case 'semanal':
                selectLabel = `CONCAT('Sem ',DATEPART(ISO_WEEK,v.fecha),' - ',YEAR(v.fecha)) AS label`;
                groupBy = `YEAR(v.fecha),DATEPART(ISO_WEEK,v.fecha)`;
                orderBy = `YEAR(v.fecha),DATEPART(ISO_WEEK,v.fecha)`;
                break;
            case 'anual':
                selectLabel = `CAST(YEAR(v.fecha) AS VARCHAR) AS label`;
                groupBy = `YEAR(v.fecha)`;
                orderBy = `YEAR(v.fecha)`;
                break;
            default:
                selectLabel = `CONCAT(YEAR(v.fecha),'-',RIGHT('0'+CAST(MONTH(v.fecha) AS VARCHAR),2)) AS label`;
                groupBy = `YEAR(v.fecha),MONTH(v.fecha)`;
                orderBy = `YEAR(v.fecha),MONTH(v.fecha)`;
        }
        let where = "WHERE v.estado='Completada'";
        if (id_vendedor) {
            const vid = safeInt(id_vendedor);
            if (!vid) return err(res, 'Vendedor inválido', 400);
            where += ' AND v.id_vendedor=@vid'; r.input('vid', sql.Int, vid);
        }
        const q = `SELECT ${selectLabel}, COUNT(*) AS total_ventas, ISNULL(SUM(v.cantidad*v.precio_unitario),0) AS total_dinero
                  FROM ventas v ${where} GROUP BY ${groupBy} ORDER BY ${orderBy}`;
        res.json({ ok: true, data: (await r.query(q)).recordset, agrupacion: ag });
    } catch (e) { err(res, 'Error al generar informe'); }
});

router.get('/vendedores', async (req, res) => {
    try {
        const db = await getPool();
        const r = await db.request().query(`
            SELECT DISTINCT u.id,u.nombre FROM usuarios u
            JOIN ventas v ON v.id_vendedor=u.id
            ORDER BY u.nombre`);
        res.json({ ok: true, data: r.recordset });
    } catch (e) { err(res, 'Error al cargar vendedores'); }
});

module.exports = router;
