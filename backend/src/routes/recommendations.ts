import express from 'express';
import pool from '../config/db';
import { authenticateJWT, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { RecommendationService } from '../services/recommendation.service';

const router = express.Router();

// Get active recommendations for a branch
router.get('/', authenticateJWT, requireRole(['branch_manager', 'admin']), async (req: AuthenticatedRequest, res, next) => {
  const branchId = parseInt(req.query.branchId as string) || req.user?.branchId;

  if (!branchId) {
    return res.status(400).json({ error: 'Branch ID is required' });
  }

  // RBAC: Manager can only view their own branch
  if (req.user?.role === 'branch_manager' && req.user.branchId !== branchId) {
    return res.status(403).json({ error: 'Forbidden: You can only view recommendations for your own branch' });
  }

  try {
    const recommendations = await RecommendationService.generateRecommendations(branchId);
    res.json(recommendations);
  } catch (err) {
    next(err);
  }
});

// Update recommendation status (accept / reject)
router.put('/:id/status', authenticateJWT, requireRole(['branch_manager', 'admin']), async (req: AuthenticatedRequest, res, next) => {
  const recomId = parseInt(req.params.id);
  const { status } = req.body; // 'accepted', 'rejected', 'expired'

  if (!status || !['accepted', 'rejected', 'expired'].includes(status)) {
    return res.status(400).json({ error: 'Invalid recommendation status' });
  }

  try {
    const recomRes = await pool.query('SELECT * FROM recommendations WHERE id = $1', [recomId]);
    const recom = recomRes.rows[0];

    if (!recom) return res.status(404).json({ error: 'Recommendation not found' });

    // RBAC check
    if (req.user?.role === 'branch_manager' && req.user.branchId !== recom.branch_id) {
      return res.status(403).json({ error: 'Forbidden: You cannot modify recommendations for other branches' });
    }

    const updateRes = await pool.query(
      `UPDATE recommendations 
       SET status = $1, action_taken_by = $2, expires_at = NOW() 
       WHERE id = $3 
       RETURNING *`,
      [status, req.user?.id, recomId]
    );

    // Log action
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id)
       VALUES ($1, $2, $3, $4)`,
      [req.user?.id, `Update Recommendation: ${status}`, 'recommendations', recomId]
    );

    res.json(updateRes.rows[0]);
  } catch (err) {
    next(err);
  }
});

export default router;
