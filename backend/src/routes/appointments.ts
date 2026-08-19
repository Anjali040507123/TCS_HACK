import express from 'express';
import pool from '../config/db';
import { authenticateJWT, AuthenticatedRequest } from '../middleware/auth';
import { PredictionService } from '../services/prediction.service';

const router = express.Router();

// List appointments
router.get('/', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  try {
    let queryStr = `
      SELECT a.*, u.name as customer_name, u.phone as customer_phone, b.branch_name, s.name as service_name
      FROM appointments a
      JOIN users u ON a.customer_id = u.id
      JOIN branches b ON a.branch_id = b.id
      JOIN services s ON a.service_id = s.id
    `;
    const params: any[] = [];

    if (req.user?.role === 'customer') {
      queryStr += ' WHERE a.customer_id = $1';
      params.push(req.user.id);
    } else if (req.user?.role === 'branch_manager') {
      queryStr += ' WHERE a.branch_id = $1';
      params.push(req.user.branchId);
    } else if (req.user?.role === 'employee') {
      queryStr += ' WHERE a.branch_id = $1';
      params.push(req.user.branchId);
    } else if (req.query.branchId) {
      queryStr += ' WHERE a.branch_id = $1';
      params.push(parseInt(req.query.branchId as string));
    }

    queryStr += ' ORDER BY a.date DESC, a.start_time DESC';

    const apptsRes = await pool.query(queryStr, params);
    res.json(apptsRes.rows);
  } catch (err) {
    next(err);
  }
});

// Book an appointment
router.post('/', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  const { branch_id, service_id, date, start_time, booking_source } = req.body;
  const customerId = req.user?.id;

  if (!branch_id || !service_id || !date || !start_time) {
    return res.status(400).json({ error: 'Missing booking details' });
  }

  try {
    // 1. Check digital eligibility first
    const serviceRes = await pool.query('SELECT * FROM services WHERE id = $1', [service_id]);
    const service = serviceRes.rows[0];
    if (!service) return res.status(404).json({ error: 'Service not found' });

    // 2. Estimate predicted wait time and load using PredictionService
    // Deduce time slot (e.g., if start_time is 11:30, slot is 11:00 - 12:00)
    const hour = parseInt(start_time.split(':')[0]);
    const timeSlot = `${hour.toString().padStart(2, '0')}:00 - ${(hour + 1).toString().padStart(2, '0')}:00`;
    
    const forecast = await PredictionService.predictBranchLoad(branch_id, date, timeSlot);

    await pool.query('BEGIN');

    // Create end time: start_time + service average duration
    const duration = service.average_service_duration;
    const timeParts = start_time.split(':');
    const startMins = parseInt(timeParts[0]) * 60 + parseInt(timeParts[1]);
    const endMins = startMins + duration;
    const endH = Math.floor(endMins / 60);
    const endM = endMins % 60;
    const endTimeStr = `${endH.toString().padStart(2, '0')}:${endM.toString().padStart(2, '0')}:00`;

    const insertRes = await pool.query(
      `INSERT INTO appointments 
        (customer_id, branch_id, service_id, date, start_time, end_time, status, booking_source, predicted_wait_time, predicted_load)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        customerId, branch_id, service_id, date, start_time, endTimeStr,
        'booked', booking_source || 'website', forecast.predictedWaitTime, forecast.predictedLoad
      ]
    );

    // Write audit log
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id)
       VALUES ($1, $2, $3, $4)`,
      [customerId, 'Book Appointment', 'appointments', insertRes.rows[0].id]
    );

    await pool.query('COMMIT');
    res.status(201).json(insertRes.rows[0]);
  } catch (err) {
    await pool.query('ROLLBACK');
    next(err);
  }
});

// Check-in an appointment at the branch (Manager / Customer kiosk)
// Converts appointment to a checked-in state and issues a Walk-in Token
router.put('/:id/check-in', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  const apptId = parseInt(req.params.id);

  try {
    await pool.query('BEGIN');

    // 1. Fetch appointment details
    const apptRes = await pool.query(
      `SELECT a.*, s.average_service_duration, s.category
       FROM appointments a
       JOIN services s ON a.service_id = s.id
       WHERE a.id = $1`,
      [apptId]
    );
    const appt = apptRes.rows[0];

    if (!appt) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    if (appt.status !== 'booked') {
      return res.status(400).json({ error: 'Appointment is already checked in or closed' });
    }

    // 2. Update appointment status
    await pool.query("UPDATE appointments SET status = 'checked_in', updated_at = NOW() WHERE id = $1", [apptId]);

    // 3. Calculate estimated queue position and wait time
    const countRes = await pool.query(
      `SELECT COUNT(*) FROM walk_in_tokens 
       WHERE branch_id = $1 AND service_id = $2 AND status = 'waiting'`,
      [appt.branch_id, appt.service_id]
    );
    const queuePos = parseInt(countRes.rows[0].count || '0') + 1;

    const staffRes = await pool.query(
      `SELECT COUNT(*) FROM employees 
       WHERE branch_id = $1 AND current_service_id = $2 AND current_status = 'available'`,
      [appt.branch_id, appt.service_id]
    );
    const staffCount = Math.max(1, parseInt(staffRes.rows[0].count || '1'));
    const waitTime = PredictionService.estimateWaitTime(queuePos, appt.average_service_duration, staffCount);

    // 4. Generate Token Number (e.g. A128)
    const categoryChar = appt.category.charAt(0).toUpperCase();
    const tokenNum = `${categoryChar}${100 + Math.floor(Math.random() * 900)}`;

    // 5. Insert Walk-in Token
    const tokenRes = await pool.query(
      `INSERT INTO walk_in_tokens 
        (token_number, customer_id, branch_id, service_id, queue_position, estimated_wait_time, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [tokenNum, appt.customer_id, appt.branch_id, appt.service_id, queuePos, waitTime, 'waiting']
    );

    // Write audit log
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id)
       VALUES ($1, $2, $3, $4)`,
      [req.user?.id, 'Check-In Appointment', 'appointments', apptId]
    );

    await pool.query('COMMIT');
    res.json({
      appointment: { ...appt, status: 'checked_in' },
      token: tokenRes.rows[0]
    });
  } catch (err) {
    await pool.query('ROLLBACK');
    next(err);
  }
});

// Cancel appointment
router.put('/:id/cancel', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  const apptId = parseInt(req.params.id);

  try {
    const apptRes = await pool.query('SELECT * FROM appointments WHERE id = $1', [apptId]);
    const appt = apptRes.rows[0];

    if (!appt) return res.status(404).json({ error: 'Appointment not found' });

    // RBAC: Customer can only cancel their own. Manager can cancel in their branch.
    if (req.user?.role === 'customer' && req.user.id !== appt.customer_id) {
      return res.status(403).json({ error: 'Forbidden: You cannot cancel another customer\'s appointment' });
    }
    if (req.user?.role === 'branch_manager' && req.user.branchId !== appt.branch_id) {
      return res.status(403).json({ error: 'Forbidden: You cannot cancel appointments in another branch' });
    }

    const cancelRes = await pool.query(
      `UPDATE appointments 
       SET status = 'cancelled', updated_at = NOW() 
       WHERE id = $1 
       RETURNING *`,
      [apptId]
    );

    // Log action
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id)
       VALUES ($1, $2, $3, $4)`,
      [req.user?.id, 'Cancel Appointment', 'appointments', apptId]
    );

    res.json(cancelRes.rows[0]);
  } catch (err) {
    next(err);
  }
});

export default router;
