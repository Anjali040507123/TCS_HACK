import express from 'express';
import authRouter from './auth';
import branchesRouter from './branches';
import servicesRouter from './services';
import employeesRouter from './employees';
import appointmentsRouter from './appointments';
import walkInsRouter from './walk-ins';
import queuesRouter from './queues';
import recommendationsRouter from './recommendations';
import simulationsRouter from './simulations';
import notificationsRouter from './notifications';
import feedbackRouter from './feedback';
import analyticsRouter from './analytics';

const router = express.Router();

router.use('/auth', authRouter);
router.use('/branches', branchesRouter);
router.use('/services', servicesRouter);
router.use('/employees', employeesRouter);
router.use('/appointments', appointmentsRouter);
router.use('/walk-ins', walkInsRouter);
router.use('/queues', queuesRouter);
router.use('/recommendations', recommendationsRouter);
router.use('/simulations', simulationsRouter);
router.use('/notifications', notificationsRouter);
router.use('/feedback', feedbackRouter);
router.use('/analytics', analyticsRouter);

export default router;
