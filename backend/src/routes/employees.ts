import express from 'express';
import bcrypt from 'bcryptjs';
import pool from '../config/db';
import { authenticateJWT, requireRole, AuthenticatedRequest } from '../middleware/auth';


const router = express.Router();

// Get employees list (with optional branch filter)
router.get('/', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  try {
    let queryStr = `
      SELECT e.*, u.name, u.email, u.phone, u.role, b.branch_name, s.name as current_service_name
      FROM employees e
      JOIN users u ON e.user_id = u.id
      LEFT JOIN branches b ON e.branch_id = b.id
      LEFT JOIN services s ON e.current_service_id = s.id
    `;
    const params: any[] = [];

    // Manager only gets employees of their own branch
    if (req.user?.role === 'branch_manager') {
      queryStr += ' WHERE e.branch_id = $1';
      params.push(req.user.branchId);
    } else if (req.query.branchId) {
      queryStr += ' WHERE e.branch_id = $1';
      params.push(parseInt(req.query.branchId as string));
    }

    queryStr += ' ORDER BY e.employee_id ASC';

    const employeesRes = await pool.query(queryStr, params);
    res.json(employeesRes.rows);
  } catch (err) {
    next(err);
  }
});

// Get specific employee profile
router.get('/:id', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  const employeeId = parseInt(req.params.id);

  try {
    const employeeRes = await pool.query(
      `SELECT e.*, u.name, u.email, u.phone, b.branch_name
       FROM employees e
       JOIN users u ON e.user_id = u.id
       LEFT JOIN branches b ON e.branch_id = b.id
       WHERE e.id = $1`,
      [employeeId]
    );

    if (employeeRes.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    const employee = employeeRes.rows[0];

    // RBAC check: Manager can only inspect employees in their branch
    if (req.user?.role === 'branch_manager' && req.user.branchId !== employee.branch_id) {
      return res.status(403).json({ error: 'Forbidden: You can only view employees in your branch' });
    }

    // Fetch skills
    const skillsRes = await pool.query(
      `SELECT es.*, s.name as service_name, s.category
       FROM employee_skills es
       JOIN services s ON es.service_id = s.id
       WHERE es.employee_id = $1`,
      [employeeId]
    );

    employee.skills = skillsRes.rows;

    res.json(employee);
  } catch (err) {
    next(err);
  }
});

// Update employee status (Available, Busy, Break, Unavailable)
router.put('/:id/status', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  const employeeId = parseInt(req.params.id);
  const { status, serviceId } = req.body;

  if (!status || !['available', 'busy', 'break', 'unavailable'].includes(status)) {
    return res.status(400).json({ error: 'Invalid or missing status' });
  }

  try {
    const employeeRes = await pool.query('SELECT * FROM employees WHERE id = $1', [employeeId]);
    const employee = employeeRes.rows[0];
    
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    // Employee can update their own status, Manager can update status of employees in their branch
    if (req.user?.role === 'employee' && req.user.id !== employee.user_id) {
      return res.status(403).json({ error: 'Forbidden: You can only update your own status' });
    }

    if (req.user?.role === 'branch_manager' && req.user.branchId !== employee.branch_id) {
      return res.status(403).json({ error: 'Forbidden: You can only update status of employees in your branch' });
    }

    const currentService = serviceId !== undefined ? serviceId : employee.current_service_id;

    const updateRes = await pool.query(
      `UPDATE employees 
       SET current_status = $1, current_service_id = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [status, currentService, employeeId]
    );

    res.json(updateRes.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Create Employee (Admin only)
router.post('/', authenticateJWT, requireRole(['admin']), async (req, res, next) => {
  const { name, email, phone, password, branch_id, designation, employee_id } = req.body;

  if (!name || !email || !password || !designation || !employee_id) {
    return res.status(400).json({ error: 'Missing required employee creation fields' });
  }

  try {
    await pool.query('BEGIN');

    // 1. Create entry in users table
    const hash = bcrypt.hashSync(password, 10);
    const userRes = await pool.query(
      `INSERT INTO users (name, email, phone, password_hash, role, branch_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [name, email, phone || null, hash, 'employee', branch_id || null]
    );
    const userId = userRes.rows[0].id;

    // 2. Create entry in employees table
    const empRes = await pool.query(
      `INSERT INTO employees (user_id, employee_id, branch_id, designation, current_status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [userId, employee_id, branch_id || null, designation, 'available']
    );

    await pool.query('COMMIT');
    res.status(201).json(empRes.rows[0]);
  } catch (err) {
    await pool.query('ROLLBACK');
    next(err);
  }
});

// Configure employee skills (Admin only)
router.put('/:id/skills', authenticateJWT, requireRole(['admin']), async (req, res, next) => {
  const employeeId = parseInt(req.params.id);
  const { skills } = req.body; // Array of { serviceId: number, proficiency: string, certified: boolean }

  if (!Array.isArray(skills)) {
    return res.status(400).json({ error: 'Skills array required' });
  }

  try {
    const employeeRes = await pool.query('SELECT id FROM employees WHERE id = $1', [employeeId]);
    if (employeeRes.rows.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    await pool.query('BEGIN');
    
    // Delete existing skills
    await pool.query('DELETE FROM employee_skills WHERE employee_id = $1', [employeeId]);

    // Insert new skills
    for (const skill of skills) {
      await pool.query(
        `INSERT INTO employee_skills (employee_id, service_id, proficiency, certified)
         VALUES ($1, $2, $3, $4)`,
        [employeeId, skill.serviceId, skill.proficiency, skill.certified]
      );
    }

    await pool.query('COMMIT');
    res.json({ message: 'Skills configured successfully' });
  } catch (err) {
    await pool.query('ROLLBACK');
    next(err);
  }
});

export default router;
