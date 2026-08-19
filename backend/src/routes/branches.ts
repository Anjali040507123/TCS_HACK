import express from 'express';
import pool from '../config/db';
import { authenticateJWT, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { PredictionService } from '../services/prediction.service';
import { BottleneckService } from '../services/bottleneck.service';

const router = express.Router();

// Get all branches
router.get('/', async (req, res, next) => {
  try {
    const branchesRes = await pool.query('SELECT * FROM branches ORDER BY branch_name ASC');
    res.json(branchesRes.rows);
  } catch (err) {
    next(err);
  }
});

// Get specific branch detail
router.get('/:id', async (req, res, next) => {
  const branchId = parseInt(req.params.id);
  try {
    const branchRes = await pool.query('SELECT * FROM branches WHERE id = $1', [branchId]);
    if (branchRes.rows.length === 0) {
      return res.status(404).json({ error: 'Branch not found' });
    }
    res.json(branchRes.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Get branch hourly load forecast for a specific date
router.get('/:id/load-forecast', async (req, res, next) => {
  const branchId = parseInt(req.params.id);
  const dateStr = (req.query.date as string) || new Date().toISOString().split('T')[0];

  const timeSlots = [
    '09:00 - 10:00',
    '10:00 - 11:00',
    '11:00 - 12:00',
    '12:00 - 13:00',
    '13:00 - 14:00',
    '14:00 - 15:00',
    '15:00 - 16:00'
  ];

  try {
    const forecasts = [];
    for (const slot of timeSlots) {
      const forecast = await PredictionService.predictBranchLoad(branchId, dateStr, slot);
      forecasts.push(forecast);
    }
    res.json(forecasts);
  } catch (err) {
    next(err);
  }
});

// Get current queue bottlenecks
router.get('/:id/bottlenecks', authenticateJWT, requireRole(['branch_manager', 'admin']), async (req: AuthenticatedRequest, res, next) => {
  const branchId = parseInt(req.params.id);

  // RBAC: Manager can only access their own branch
  if (req.user?.role === 'branch_manager' && req.user?.branchId !== branchId) {
    return res.status(403).json({ error: 'Forbidden: You can only inspect your own branch queues' });
  }

  try {
    const bottlenecks = await BottleneckService.detectBottlenecks(branchId);
    res.json(bottlenecks);
  } catch (err) {
    next(err);
  }
});

// Create new branch (Admin only)
router.post('/', authenticateJWT, requireRole(['admin']), async (req, res, next) => {
  const { branch_name, branch_code, address, city, state, pincode, latitude, longitude, contact_number, working_hours, max_customer_capacity, max_employee_capacity, status } = req.body;

  if (!branch_name || !branch_code || !address || !city || !state || !pincode) {
    return res.status(400).json({ error: 'Missing required branch fields' });
  }

  try {
    const checkCode = await pool.query('SELECT id FROM branches WHERE branch_code = $1', [branch_code]);
    if (checkCode.rows.length > 0) {
      return res.status(400).json({ error: 'Branch code already exists' });
    }

    const insertRes = await pool.query(
      `INSERT INTO branches 
        (branch_name, branch_code, address, city, state, pincode, latitude, longitude, contact_number, working_hours, max_customer_capacity, max_employee_capacity, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING *`,
      [
        branch_name, branch_code, address, city, state, pincode,
        latitude || null, longitude || null, contact_number || null,
        working_hours || '09:00 - 16:00', max_customer_capacity || 100,
        max_employee_capacity || 20, status || 'active'
      ]
    );

    // Map all existing services to this new branch in branch_services
    const servicesRes = await pool.query('SELECT id FROM services');
    const newBranchId = insertRes.rows[0].id;
    for (const svc of servicesRes.rows) {
      await pool.query(
        `INSERT INTO branch_services (branch_id, service_id, availability, capacity)
         VALUES ($1, $2, true, 5)`,
        [newBranchId, svc.id]
      );
    }

    res.status(201).json(insertRes.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Update branch config (Admin only)
router.put('/:id', authenticateJWT, requireRole(['admin']), async (req, res, next) => {
  const branchId = parseInt(req.params.id);
  const { branch_name, address, city, state, pincode, latitude, longitude, contact_number, working_hours, max_customer_capacity, max_employee_capacity, status } = req.body;

  try {
    const checkBranch = await pool.query('SELECT id FROM branches WHERE id = $1', [branchId]);
    if (checkBranch.rows.length === 0) {
      return res.status(404).json({ error: 'Branch not found' });
    }

    const updateRes = await pool.query(
      `UPDATE branches 
       SET branch_name = $1, address = $2, city = $3, state = $4, pincode = $5,
           latitude = $6, longitude = $7, contact_number = $8, working_hours = $9,
           max_customer_capacity = $10, max_employee_capacity = $11, status = $12, updated_at = NOW()
       WHERE id = $13
       RETURNING *`,
      [
        branch_name, address, city, state, pincode,
        latitude, longitude, contact_number, working_hours,
        max_customer_capacity, max_employee_capacity, status,
        branchId
      ]
    );

    res.json(updateRes.rows[0]);
  } catch (err) {
    next(err);
  }
});

export default router;
