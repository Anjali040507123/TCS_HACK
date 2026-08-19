import express from 'express';
import pool from '../config/db';
import { authenticateJWT, AuthenticatedRequest } from '../middleware/auth';
import { FeedbackService } from '../services/feedback.service';

const router = express.Router();

// Submit customer feedback
router.post('/', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  const { branchId, serviceId, employeeId, appointmentId, rating, comment, categories } = req.body;
  const customerId = req.user?.id;

  if (!branchId || !serviceId || rating === undefined) {
    return res.status(400).json({ error: 'Branch, Service and Rating are required' });
  }

  try {
    const feedback = await FeedbackService.submitFeedback(
      customerId!,
      parseInt(branchId),
      parseInt(serviceId),
      employeeId ? parseInt(employeeId) : null,
      appointmentId ? parseInt(appointmentId) : null,
      parseInt(rating),
      comment || '',
      categories || []
    );

    res.status(201).json(feedback);
  } catch (err) {
    next(err);
  }
});

// Get feedback insights and analytics
router.get('/insights', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  const branchId = req.query.branchId ? parseInt(req.query.branchId as string) : undefined;

  try {
    const insights = await FeedbackService.getFeedbackInsights(branchId);
    res.json(insights);
  } catch (err) {
    next(err);
  }
});

// Get raw feedbacks list
router.get('/', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  const branchId = req.query.branchId ? parseInt(req.query.branchId as string) : undefined;
  
  try {
    let queryStr = `
      SELECT f.*, u.name as customer_name, b.branch_name, s.name as service_name
      FROM feedback f
      LEFT JOIN users u ON f.customer_id = u.id
      JOIN branches b ON f.branch_id = b.id
      JOIN services s ON f.service_id = s.id
    `;
    const params: any[] = [];

    if (branchId) {
      queryStr += ' WHERE f.branch_id = $1';
      params.push(branchId);
    }

    queryStr += ' ORDER BY f.created_at DESC';

    const feedbackList = await pool.query(queryStr, params);
    res.json(feedbackList.rows);
  } catch (err) {
    next(err);
  }
});

export default router;
