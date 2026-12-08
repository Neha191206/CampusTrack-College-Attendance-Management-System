'use strict';
const { query } = require('../config/db');
const { success, paginated, created } = require('../utils/response');
const { getPagination, getPaginationMeta } = require('../utils/pagination');

const listPrograms = async (req, res, next) => {
  try {
    const { page, limit } = getPagination(req.query);
    const { department_id, search } = req.query;
    const params = [];
    const conditions = [];
    let idx = 1;

    if (department_id) { conditions.push(`p.department_id = $${idx++}`); params.push(department_id); }
    if (search) { conditions.push(`(p.name ILIKE $${idx} OR p.code ILIKE $${idx})`); params.push(`%${search}%`); idx++; }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countResult = await query(`SELECT COUNT(*) FROM programs p ${where}`, params);
    const total = parseInt(countResult.rows[0].count, 10);

    const result = await query(
      `SELECT p.id, p.name, p.code, p.duration_years, p.is_active, p.department_id,
              d.name AS department_name,
              (SELECT COUNT(*) FROM classes c WHERE c.program_id = p.id) AS class_count
       FROM programs p
       LEFT JOIN departments d ON d.id = p.department_id
       ${where}
       ORDER BY p.name
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...params, limit, (page - 1) * limit]
    );
    return paginated(res, result.rows, getPaginationMeta(total, page, limit), 'Programs retrieved.');
  } catch (err) { next(err); }
};

const createProgram = async (req, res, next) => {
  try {
    const { name, code, department_id, duration_years } = req.body;
    const result = await query(
      `INSERT INTO programs (name, code, department_id, duration_years) VALUES ($1, $2, $3, $4) RETURNING *`,
      [name, code, department_id, duration_years || 3]
    );
    return created(res, result.rows[0], 'Program created.');
  } catch (err) { next(err); }
};

const getProgramById = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT p.*, d.name AS department_name FROM programs p LEFT JOIN departments d ON d.id = p.department_id WHERE p.id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Program not found.' });
    return success(res, result.rows[0], 'Program retrieved.');
  } catch (err) { next(err); }
};

const updateProgram = async (req, res, next) => {
  try {
    const { name, code, duration_years, is_active } = req.body;
    const updates = [];
    const params = [];
    let idx = 1;

    if (name !== undefined) { updates.push(`name = $${idx++}`); params.push(name); }
    if (code !== undefined) { updates.push(`code = $${idx++}`); params.push(code); }
    if (duration_years !== undefined) { updates.push(`duration_years = $${idx++}`); params.push(duration_years); }
    if (is_active !== undefined) { updates.push(`is_active = $${idx++}`); params.push(is_active); }

    if (updates.length === 0) return res.status(400).json({ success: false, message: 'No fields to update.' });
    updates.push(`updated_at = NOW()`);
    params.push(req.params.id);

    const result = await query(`UPDATE programs SET ${updates.join(', ')} WHERE id = $${idx} RETURNING *`, params);
    if (result.rows.length === 0) return res.status(404).json({ success: false, message: 'Program not found.' });
    return success(res, result.rows[0], 'Program updated.');
  } catch (err) { next(err); }
};

module.exports = { listPrograms, createProgram, getProgramById, updateProgram };
