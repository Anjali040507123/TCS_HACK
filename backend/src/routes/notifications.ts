import express from 'express';
import pool from '../config/db';
import { authenticateJWT, AuthenticatedRequest } from '../middleware/auth';

const router = express.Router();

// Get list of notifications for the logged in user
router.get('/', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  const userId = req.user?.id;
  try {
    const notifyRes = await pool.query(
      `SELECT * FROM notifications 
       WHERE recipient_id = $1 
       ORDER BY created_at DESC`,
      [userId]
    );
    res.json(notifyRes.rows);
  } catch (err) {
    next(err);
  }
});

// Mark notification as read
router.put('/:id/read', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  const notifyId = parseInt(req.params.id);
  const userId = req.user?.id;

  try {
    const checkNotify = await pool.query(
      'SELECT id, recipient_id FROM notifications WHERE id = $1',
      [notifyId]
    );

    if (checkNotify.rows.length === 0) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    if (checkNotify.rows[0].recipient_id !== userId) {
      return res.status(403).json({ error: 'Forbidden: You cannot read this notification' });
    }

    const updateRes = await pool.query(
      `UPDATE notifications 
       SET is_read = true 
       WHERE id = $1 
       RETURNING *`,
      [notifyId]
    );

    res.json(updateRes.rows[0]);
  } catch (err) {
    next(err);
  }
});

export default router;
