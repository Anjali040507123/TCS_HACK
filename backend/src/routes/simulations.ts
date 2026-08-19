import express from 'express';
import { authenticateJWT, requireRole, AuthenticatedRequest } from '../middleware/auth';
import { SimulationService } from '../services/simulation.service';

const router = express.Router();

// Run what-if simulation
router.post('/', authenticateJWT, requireRole(['branch_manager', 'admin']), async (req: AuthenticatedRequest, res, next) => {
  const branchId = parseInt(req.body.branchId) || req.user?.branchId;
  const { scenarios } = req.body; // Array of SimulationScenario

  if (!branchId || !scenarios || !Array.isArray(scenarios)) {
    return res.status(400).json({ error: 'Branch ID and scenarios array are required' });
  }

  // RBAC: Manager can only simulate for their own branch
  if (req.user?.role === 'branch_manager' && req.user.branchId !== branchId) {
    return res.status(403).json({ error: 'Forbidden: You can only simulate operations for your own branch' });
  }

  try {
    const result = await SimulationService.simulate(branchId, scenarios);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Apply simulated decision (e.g. Employee Transfer)
router.post('/apply', authenticateJWT, requireRole(['branch_manager', 'admin']), async (req: AuthenticatedRequest, res, next) => {
  const branchId = parseInt(req.body.branchId) || req.user?.branchId;
  const { employeeId, targetServiceId } = req.body;

  if (!branchId || !employeeId || !targetServiceId) {
    return res.status(400).json({ error: 'Branch ID, Employee ID, and Target Service ID are required' });
  }

  // RBAC: Manager can only relocate staff within their own branch
  if (req.user?.role === 'branch_manager' && req.user.branchId !== branchId) {
    return res.status(403).json({ error: 'Forbidden: You can only relocate employees within your own branch' });
  }

  try {
    const result = await SimulationService.applyScenario(
      branchId,
      employeeId,
      targetServiceId,
      req.user!.id
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
