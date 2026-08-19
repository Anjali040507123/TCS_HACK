import express from 'express';
import pool from '../config/db';
import { authenticateJWT, requireRole } from '../middleware/auth';

const router = express.Router();

// Get all services
router.get('/', async (req, res, next) => {
  try {
    const servicesRes = await pool.query('SELECT * FROM services ORDER BY category, name ASC');
    res.json(servicesRes.rows);
  } catch (err) {
    next(err);
  }
});

// Get service details
router.get('/:id', async (req, res, next) => {
  const serviceId = parseInt(req.params.id);
  try {
    const serviceRes = await pool.query('SELECT * FROM services WHERE id = $1', [serviceId]);
    if (serviceRes.rows.length === 0) {
      return res.status(404).json({ error: 'Service not found' });
    }
    res.json(serviceRes.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Create new service (Admin only)
router.post('/', authenticateJWT, requireRole(['admin']), async (req, res, next) => {
  const { name, category, description, digital_eligible, appointment_required, walk_in_allowed, average_service_duration, priority, required_skills } = req.body;

  if (!name || !category || average_service_duration === undefined) {
    return res.status(400).json({ error: 'Name, category and average duration are required' });
  }

  try {
    const insertRes = await pool.query(
      `INSERT INTO services 
        (name, category, description, digital_eligible, appointment_required, walk_in_allowed, average_service_duration, priority, required_skills)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        name, category, description || '', digital_eligible || false,
        appointment_required || false, walk_in_allowed || true,
        average_service_duration, priority || 1, required_skills || []
      ]
    );

    // Map service to all existing branches in branch_services
    const branchesRes = await pool.query('SELECT id FROM branches');
    const newServiceId = insertRes.rows[0].id;
    for (const b of branchesRes.rows) {
      await pool.query(
        `INSERT INTO branch_services (branch_id, service_id, availability, capacity)
         VALUES ($1, $2, true, 5)`,
        [b.id, newServiceId]
      );
    }

    res.status(201).json(insertRes.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Update service config (Admin only)
router.put('/:id', authenticateJWT, requireRole(['admin']), async (req, res, next) => {
  const serviceId = parseInt(req.params.id);
  const { name, category, description, digital_eligible, appointment_required, walk_in_allowed, average_service_duration, priority, required_skills } = req.body;

  try {
    const checkService = await pool.query('SELECT id FROM services WHERE id = $1', [serviceId]);
    if (checkService.rows.length === 0) {
      return res.status(404).json({ error: 'Service not found' });
    }

    const updateRes = await pool.query(
      `UPDATE services 
       SET name = $1, category = $2, description = $3, digital_eligible = $4,
           appointment_required = $5, walk_in_allowed = $6, average_service_duration = $7,
           priority = $8, required_skills = $9, updated_at = NOW()
       WHERE id = $10
       RETURNING *`,
      [
        name, category, description, digital_eligible,
        appointment_required, walk_in_allowed, average_service_duration,
        priority, required_skills || [], serviceId
      ]
    );

    res.json(updateRes.rows[0]);
  } catch (err) {
    next(err);
  }
});

export default router;
