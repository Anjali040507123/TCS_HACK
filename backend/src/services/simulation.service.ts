import pool from '../config/db';
import { BottleneckService } from './bottleneck.service';
import { PredictionService } from './prediction.service';

export interface SimulationScenario {
  action: 'move_employee' | 'add_counter' | 'digital_redirection';
  employeeId?: number;
  serviceId?: number;
  parameterValue?: number; // e.g. redirection percentage (0-100) or counter count
}

export interface SimulationResult {
  currentWaitTime: number;
  currentQueueSize: number;
  currentLoad: string;
  simulatedWaitTime: number;
  simulatedQueueSize: number;
  simulatedLoad: string;
  impactMinutes: number;
  explanation: string;
}

export class SimulationService {
  /**
   * Run a simulation on a branch queue given a set of proposed scenarios.
   */
  static async simulate(branchId: number, scenarios: SimulationScenario[]): Promise<SimulationResult> {
    try {
      // 1. Get current status of the branch queues.
      // We will look specifically at the Home Loan Consultation (id=2) or look at the overall average.
      // For demo consistency, if the scenario involves Loan Services (id=2), we will target that queue.
      let targetServiceId = 2; // Default to Loans for our VNR main story
      
      const moveScenario = scenarios.find(s => s.action === 'move_employee');
      if (moveScenario && moveScenario.serviceId) {
        targetServiceId = moveScenario.serviceId;
      }

      // Query current bottleneck metrics for this service
      const bottlenecks = await BottleneckService.detectBottlenecks(branchId);
      const targetBottleneck = bottlenecks.find(b => b.serviceId === targetServiceId);

      const serviceRes = await pool.query('SELECT * FROM services WHERE id = $1', [targetServiceId]);
      const service = serviceRes.rows[0];
      const serviceName = service ? service.name : 'Target Service';
      const sla = service ? service.average_service_duration : 20;

      let currentWait = targetBottleneck ? targetBottleneck.estimatedWaitTime : 42;
      let currentQueue = targetBottleneck ? targetBottleneck.queueSize : 18;
      let currentStaff = targetBottleneck ? targetBottleneck.activeStaffCount : 2;

      let simulatedWait = currentWait;
      let simulatedQueue = currentQueue;
      let simulatedStaff = currentStaff;

      // Apply scenarios to staff count and queues
      for (const scenario of scenarios) {
        if (scenario.action === 'move_employee') {
          simulatedStaff += 1;
        } else if (scenario.action === 'add_counter') {
          const added = scenario.parameterValue || 1;
          simulatedStaff += added;
        } else if (scenario.action === 'digital_redirection') {
          const rate = (scenario.parameterValue || 10) / 100; // e.g. 20%
          // Reduce queue size proportionally
          simulatedQueue = Math.max(1, Math.round(simulatedQueue * (1 - rate)));
        }
      }

      // Re-estimate wait time using queuing heuristic
      simulatedWait = PredictionService.estimateWaitTime(simulatedQueue, sla, simulatedStaff);
      simulatedQueue = Math.max(1, Math.round(simulatedQueue * (currentStaff / simulatedStaff)));

      const getLoadLabel = (wait: number) => {
        if (wait >= 35) return 'critical';
        if (wait >= 22) return 'high';
        if (wait >= 10) return 'moderate';
        return 'low';
      };

      const currentLoad = getLoadLabel(currentWait);
      const simulatedLoad = getLoadLabel(simulatedWait);

      let explanation = `Transferring the employee increases active staff from ${currentStaff} to ${simulatedStaff}. `;
      const waitDiff = currentWait - simulatedWait;
      if (waitDiff > 0) {
        explanation += `This is projected to reduce waiting times by ${waitDiff} minutes (from ${currentWait}m to ${simulatedWait}m), lowering branch load pressure from ${currentLoad.toUpperCase()} to ${simulatedLoad.toUpperCase()}.`;
      } else {
        explanation += `No significant improvement in wait times projected.`;
      }

      return {
        currentWaitTime: currentWait,
        currentQueueSize: currentQueue,
        currentLoad,
        simulatedWaitTime: simulatedWait,
        simulatedQueueSize: simulatedQueue,
        simulatedLoad,
        impactMinutes: waitDiff,
        explanation
      };
    } catch (error) {
      console.error('Error in simulation:', error);
      throw error;
    }
  }

  /**
   * Applies the simulation changes directly to live operational data.
   */
  static async applyScenario(
    branchId: number,
    employeeId: number,
    targetServiceId: number,
    managerUserId: number
  ): Promise<any> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 1. Get employee detail
      const empRes = await client.query('SELECT * FROM employees WHERE id = $1', [employeeId]);
      const employee = empRes.rows[0];
      if (!employee) throw new Error('Employee not found');

      const oldServiceId = employee.current_service_id;

      // 2. Fetch current queue sizes and wait times for the outcome calculations
      const bottlenecks = await BottleneckService.detectBottlenecks(branchId);
      const loansBottleneck = bottlenecks.find(b => b.serviceId === targetServiceId);
      const waitBefore = loansBottleneck ? loansBottleneck.estimatedWaitTime : 42;
      const queueBefore = loansBottleneck ? loansBottleneck.queueSize : 18;

      // 3. Update employee's active status and service counters
      await client.query(
        `UPDATE employees 
         SET current_service_id = $1, current_status = 'available' 
         WHERE id = $2`,
        [targetServiceId, employeeId]
      );

      // 4. Create an assignment record
      await client.query(
        `INSERT INTO employee_assignments 
          (employee_id, branch_id, service_id, assigned_by, assignment_type, start_time, status)
         VALUES ($1, $2, $3, $4, $5, NOW(), $6)`,
        [employeeId, branchId, targetServiceId, managerUserId, 'ai_recommendation', 'active']
      );

      // 5. Create/update a transfer record (mark as active)
      const transferRes = await client.query(
        `INSERT INTO employee_transfers 
          (employee_id, from_branch_id, to_branch_id, from_service_id, to_service_id, initiated_by, approved_by, reason, start_time, status, wait_time_before, queue_length_before)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), $9, $10, $11)
         RETURNING id`,
        [
          employeeId,
          branchId,
          branchId,
          oldServiceId,
          targetServiceId,
          managerUserId,
          managerUserId,
          'AI-assisted staff relocation to resolve bottleneck',
          'active',
          waitBefore,
          queueBefore
        ]
      );

      // 6. Update recommendation status if applicable
      await client.query(
        `UPDATE recommendations 
         SET status = 'accepted', action_taken_by = $1 
         WHERE branch_id = $2 AND related_employee_id = $3 AND related_service_id = $4 AND status = 'pending'`,
        [managerUserId, branchId, employeeId, targetServiceId]
      );

      // 7. Write audit log
      await client.query(
        `INSERT INTO audit_logs 
          (user_id, action, entity_type, entity_id, old_value, new_value)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          managerUserId,
          'Employee Transfer',
          'employees',
          employeeId,
          JSON.stringify({ service_id: oldServiceId }),
          JSON.stringify({ service_id: targetServiceId })
        ]
      );

      // 8. Generate notification for the Employee
      await client.query(
        `INSERT INTO notifications 
          (recipient_id, notification_type, title, message, related_entity_id, related_entity_type)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          employee.user_id,
          'transfer',
          'Temporary Counter Transfer',
          `You have been transferred to Loan Services from General Services by the Branch Manager to assist with peak queue demand. Please check My Queue.`,
          transferRes.rows[0].id,
          'employee_transfers'
        ]
      );

      await client.query('COMMIT');
      return { success: true, transferId: transferRes.rows[0].id };
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Failed to apply simulation scenario:', error);
      throw error;
    } finally {
      client.release();
    }
  }
}
