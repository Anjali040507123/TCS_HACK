import express from 'express';
import pool from '../config/db';
import { authenticateJWT, requireRole, AuthenticatedRequest } from '../middleware/auth';

const router = express.Router();

// Get queue for the current logged-in employee
router.get('/my-queue', authenticateJWT, requireRole(['employee']), async (req: AuthenticatedRequest, res, next) => {
  const userId = req.user?.id;

  try {
    // 1. Find employee detail
    const empRes = await pool.query('SELECT * FROM employees WHERE user_id = $1', [userId]);
    const employee = empRes.rows[0];

    if (!employee) return res.status(404).json({ error: 'Employee profile not found' });

    // 2. Fetch any token they are currently calling or serving
    const activeTokenRes = await pool.query(
      `SELECT t.*, u.name as customer_name, s.name as service_name
       FROM walk_in_tokens t
       LEFT JOIN users u ON t.customer_id = u.id
       JOIN services s ON t.service_id = s.id
       WHERE t.assigned_employee_id = $1 AND t.status IN ('called', 'serving')
       LIMIT 1`,
      [employee.id]
    );

    // 3. Fetch waiting tokens in their active assigned service line at their branch
    let waitingTokens: any[] = [];
    if (employee.current_service_id) {
      const waitRes = await pool.query(
        `SELECT t.*, u.name as customer_name, s.name as service_name
         FROM walk_in_tokens t
         LEFT JOIN users u ON t.customer_id = u.id
         JOIN services s ON t.service_id = s.id
         WHERE t.branch_id = $1 AND t.service_id = $2 AND t.status = 'waiting'
         ORDER BY t.issued_at ASC`,
        [employee.branch_id, employee.current_service_id]
      );
      waitingTokens = waitRes.rows;
    }

    res.json({
      employee,
      activeToken: activeTokenRes.rows[0] || null,
      waitingQueue: waitingTokens
    });
  } catch (err) {
    next(err);
  }
});

// Call the next customer in the queue
router.put('/call', authenticateJWT, requireRole(['employee']), async (req: AuthenticatedRequest, res, next) => {
  const userId = req.user?.id;

  try {
    const empRes = await pool.query('SELECT * FROM employees WHERE user_id = $1', [userId]);
    const employee = empRes.rows[0];

    if (!employee) return res.status(404).json({ error: 'Employee profile not found' });

    if (!employee.current_service_id) {
      return res.status(400).json({ error: 'You are not assigned to any service department right now' });
    }

    // Check if they already have a busy token
    const activeCheck = await pool.query(
      `SELECT id FROM walk_in_tokens 
       WHERE assigned_employee_id = $1 AND status IN ('called', 'serving')`,
      [employee.id]
    );

    if (activeCheck.rows.length > 0) {
      return res.status(400).json({ error: 'You are already serving another customer. Complete that session first.' });
    }

    await pool.query('BEGIN');

    // Find the next waiting token in line for their service
    const nextTokenRes = await pool.query(
      `SELECT * FROM walk_in_tokens 
       WHERE branch_id = $1 AND service_id = $2 AND status = 'waiting'
       ORDER BY issued_at ASC 
       LIMIT 1 FOR UPDATE SKIP LOCKED`,
      [employee.branch_id, employee.current_service_id]
    );

    const nextToken = nextTokenRes.rows[0];
    if (!nextToken) {
      await pool.query('ROLLBACK');
      return res.status(404).json({ error: 'No customers waiting in this queue' });
    }

    // Update token status and associate to employee
    const updatedToken = await pool.query(
      `UPDATE walk_in_tokens 
       SET status = 'called', assigned_employee_id = $1, called_at = NOW(), queue_position = 0, estimated_wait_time = 0
       WHERE id = $2
       RETURNING *`,
      [employee.id, nextToken.id]
    );

    // Update employee status to busy
    await pool.query(
      `UPDATE employees SET current_status = 'busy' WHERE id = $1`,
      [employee.id]
    );

    await pool.query('COMMIT');
    res.json(updatedToken.rows[0]);
  } catch (err) {
    await pool.query('ROLLBACK');
    next(err);
  }
});

// Start serving the customer
router.put('/serve', authenticateJWT, requireRole(['employee']), async (req: AuthenticatedRequest, res, next) => {
  const userId = req.user?.id;
  const { tokenId } = req.body;

  if (!tokenId) return res.status(400).json({ error: 'Token ID is required' });

  try {
    const empRes = await pool.query('SELECT * FROM employees WHERE user_id = $1', [userId]);
    const employee = empRes.rows[0];

    if (!employee) return res.status(404).json({ error: 'Employee not found' });

    await pool.query('BEGIN');

    // 1. Update token status to serving
    const tokenRes = await pool.query(
      `UPDATE walk_in_tokens 
       SET status = 'serving', service_started_at = NOW() 
       WHERE id = $1 AND assigned_employee_id = $2 AND status = 'called'
       RETURNING *`,
      [tokenId, employee.id]
    );

    if (tokenRes.rows.length === 0) {
      await pool.query('ROLLBACK');
      return res.status(400).json({ error: 'Token not found or not in called status for this employee' });
    }

    const token = tokenRes.rows[0];

    // Calculate waiting time in minutes
    const waitTimeMs = new Date(token.service_started_at).getTime() - new Date(token.issued_at).getTime();
    const waitTimeMins = Math.round(waitTimeMs / (1000 * 60));

    // 2. Create service session record
    const sessionRes = await pool.query(
      `INSERT INTO service_sessions 
        (customer_id, branch_id, service_id, employee_id, walk_in_token_id, start_time, waiting_time, status)
       VALUES ($1, $2, $3, $4, $5, NOW(), $6, $7)
       RETURNING *`,
      [token.customer_id, token.branch_id, token.service_id, employee.id, token.id, waitTimeMins, 'started']
    );

    // Write audit log
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id)
       VALUES ($1, $2, $3, $4)`,
      [userId, 'Start Service Session', 'service_sessions', sessionRes.rows[0].id]
    );

    await pool.query('COMMIT');
    res.json({ token, session: sessionRes.rows[0] });
  } catch (err) {
    await pool.query('ROLLBACK');
    next(err);
  }
});

// Complete customer service
router.put('/complete', authenticateJWT, requireRole(['employee']), async (req: AuthenticatedRequest, res, next) => {
  const userId = req.user?.id;
  const { tokenId } = req.body;

  if (!tokenId) return res.status(400).json({ error: 'Token ID is required' });

  try {
    const empRes = await pool.query('SELECT * FROM employees WHERE user_id = $1', [userId]);
    const employee = empRes.rows[0];

    if (!employee) return res.status(404).json({ error: 'Employee not found' });

    await pool.query('BEGIN');

    // 1. Update token status to completed
    const tokenRes = await pool.query(
      `UPDATE walk_in_tokens 
       SET status = 'completed', completed_at = NOW() 
       WHERE id = $1 AND assigned_employee_id = $2 AND status = 'serving'
       RETURNING *`,
      [tokenId, employee.id]
    );

    if (tokenRes.rows.length === 0) {
      await pool.query('ROLLBACK');
      return res.status(400).json({ error: 'Token not found or not currently in active service' });
    }

    const token = tokenRes.rows[0];

    // Calculate service duration in minutes
    const durationMs = new Date(token.completed_at).getTime() - new Date(token.service_started_at).getTime();
    const durationMins = Math.max(1, Math.round(durationMs / (1000 * 60)));

    // 2. Complete service session record
    await pool.query(
      `UPDATE service_sessions 
       SET end_time = NOW(), service_duration = $1, status = 'completed'
       WHERE walk_in_token_id = $2 AND status = 'started'`,
      [durationMins, token.id]
    );

    // 3. Update employee back to available
    await pool.query(
      `UPDATE employees 
       SET current_status = 'available', updated_at = NOW()
       WHERE id = $1`,
      [employee.id]
    );

    // Write audit log
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id)
       VALUES ($1, $2, $3, $4)`,
      [userId, 'Complete Service Session', 'walk_in_tokens', token.id]
    );

    await pool.query('COMMIT');
    res.json({ success: true, token });
  } catch (err) {
    await pool.query('ROLLBACK');
    next(err);
  }
});

export default router;
