import express from 'express';
import pool from '../config/db';
import { authenticateJWT, AuthenticatedRequest } from '../middleware/auth';
import { PredictionService } from '../services/prediction.service';

const router = express.Router();

// Generate walk-in token
router.post('/', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  const { branch_id, service_id } = req.body;
  const customerId = req.user?.id;

  if (!branch_id || !service_id) {
    return res.status(400).json({ error: 'Branch and service are required' });
  }

  try {
    const serviceRes = await pool.query('SELECT * FROM services WHERE id = $1', [service_id]);
    const service = serviceRes.rows[0];
    if (!service) return res.status(404).json({ error: 'Service not found' });

    await pool.query('BEGIN');

    // Calculate queue position
    const countRes = await pool.query(
      `SELECT COUNT(*) FROM walk_in_tokens 
       WHERE branch_id = $1 AND service_id = $2 AND status = 'waiting'`,
      [branch_id, service_id]
    );
    const queuePos = parseInt(countRes.rows[0].count || '0') + 1;

    // Staff count supporting this service at this branch
    const staffRes = await pool.query(
      `SELECT COUNT(*) FROM employees 
       WHERE branch_id = $1 AND current_service_id = $2 AND current_status = 'available'`,
      [branch_id, service_id]
    );
    const staffCount = Math.max(1, parseInt(staffRes.rows[0].count || '1'));
    const waitTime = PredictionService.estimateWaitTime(queuePos, service.average_service_duration, staffCount);

    // Generate Token Number (e.g. L104)
    const categoryChar = service.category.charAt(0).toUpperCase();
    const tokenNum = `${categoryChar}${100 + Math.floor(Math.random() * 900)}`;

    const tokenRes = await pool.query(
      `INSERT INTO walk_in_tokens 
        (token_number, customer_id, branch_id, service_id, queue_position, estimated_wait_time, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [tokenNum, customerId || null, branch_id, service_id, queuePos, waitTime, 'waiting']
    );

    // Log action
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id)
       VALUES ($1, $2, $3, $4)`,
      [customerId || null, 'Issue Token', 'walk_in_tokens', tokenRes.rows[0].id]
    );

    await pool.query('COMMIT');
    res.status(201).json(tokenRes.rows[0]);
  } catch (err) {
    await pool.query('ROLLBACK');
    next(err);
  }
});

// Get customer's active token details (if waiting, called or serving)
router.get('/active', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  const customerId = req.user?.id;
  try {
    const tokenRes = await pool.query(
      `SELECT t.*, b.branch_name, s.name as service_name, s.average_service_duration
       FROM walk_in_tokens t
       JOIN branches b ON t.branch_id = b.id
       JOIN services s ON t.service_id = s.id
       WHERE t.customer_id = $1 AND t.status IN ('waiting', 'called', 'serving')
       ORDER BY t.issued_at DESC 
       LIMIT 1`,
      [customerId]
    );

    if (tokenRes.rows.length === 0) {
      return res.json(null);
    }

    const token = tokenRes.rows[0];

    // If waiting, recalculate live queue position
    if (token.status === 'waiting') {
      const posRes = await pool.query(
        `SELECT COUNT(*) FROM walk_in_tokens 
         WHERE branch_id = $1 AND service_id = $2 AND status = 'waiting' AND id < $3`,
        [token.branch_id, token.service_id, token.id]
      );
      token.queue_position = parseInt(posRes.rows[0].count || '0') + 1;
    }

    res.json(token);
  } catch (err) {
    next(err);
  }
});

// Leave queue
router.put('/:id/leave', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  const tokenId = parseInt(req.params.id);

  try {
    const tokenRes = await pool.query('SELECT * FROM walk_in_tokens WHERE id = $1', [tokenId]);
    const token = tokenRes.rows[0];

    if (!token) return res.status(404).json({ error: 'Token not found' });

    // RBAC: Customer can cancel their own token. Employee/Manager can cancel in branch.
    if (req.user?.role === 'customer' && req.user.id !== token.customer_id) {
      return res.status(403).json({ error: 'Forbidden: You cannot cancel another user\'s token' });
    }

    const cancelRes = await pool.query(
      `UPDATE walk_in_tokens 
       SET status = 'left_queue', completed_at = NOW() 
       WHERE id = $1 
       RETURNING *`,
      [tokenId]
    );

    // Log action
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id)
       VALUES ($1, $2, $3, $4)`,
      [req.user?.id, 'Leave Queue', 'walk_in_tokens', tokenId]
    );

    res.json(cancelRes.rows[0]);
  } catch (err) {
    next(err);
  }
});

export default router;
