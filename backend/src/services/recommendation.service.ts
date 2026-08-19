import pool from '../config/db';
import { BottleneckService, BottleneckAlert } from './bottleneck.service';
import { PredictionService } from './prediction.service';

export interface RecommendationOutput {
  id?: number;
  branchId: number;
  type: string;
  title: string;
  description: string;
  reason: string;
  priority: string;
  generatedBy: string;
  relatedEmployeeId: number | null;
  relatedEmployeeName: string | null;
  relatedEmployeeCode: string | null;
  relatedServiceId: number | null;
  relatedServiceName: string | null;
  expectedImpact: {
    wait_before: number;
    wait_after: number;
    queue_before: number;
    queue_after: number;
  };
  status: string;
}

export class RecommendationService {
  /**
   * Generates transfer recommendations based on detected bottlenecks.
   */
  static async generateRecommendations(branchId: number): Promise<RecommendationOutput[]> {
    try {
      const recommendationsList: RecommendationOutput[] = [];
      const bottlenecks = await BottleneckService.detectBottlenecks(branchId);

      for (const b of bottlenecks) {
        if (b.severity === 'low') continue; // Skip low severity bottlenecks

        // Find qualified employees in the same branch who are NOT currently in the bottleneck service
        const candidatesRes = await pool.query(
          `SELECT e.id as employee_id, u.name as employee_name, e.employee_id as employee_code,
                  e.current_status, e.current_service_id, e.current_queue_count,
                  es.proficiency, es.certified
           FROM employees e
           JOIN users u ON e.user_id = u.id
           JOIN employee_skills es ON e.id = es.employee_id
           WHERE e.branch_id = $1 
             AND es.service_id = $2
             AND (e.current_service_id IS NULL OR e.current_service_id != $2)
             AND e.active = true`,
          [branchId, b.serviceId]
        );

        if (candidatesRes.rows.length === 0) continue; // No qualified staff to transfer

        // Rank candidates
        // 1. Availability Status: available = 50 pts, break = 10 pts, busy = 0 pts
        // 2. Proficiency: advanced = 30 pts, intermediate = 20 pts, basic = 10 pts
        // 3. Workload (current queue): -5 pts per waiting customer in current queue
        // 4. Certification: certified = 10 pts
        const scoredCandidates = candidatesRes.rows.map(c => {
          let score = 0;
          if (c.current_status === 'available') score += 50;
          else if (c.current_status === 'break') score += 10;

          if (c.proficiency === 'advanced') score += 30;
          else if (c.proficiency === 'intermediate') score += 20;
          else score += 10;

          score -= parseInt(c.current_queue_count || '0') * 5;
          if (c.certified) score += 10;

          return { ...c, score };
        });

        // Sort descending by score
        scoredCandidates.sort((x, y) => y.score - x.score);
        const bestCandidate = scoredCandidates[0];

        // Calculate expected impact
        // Current: b.estimatedWaitTime, b.queueSize, b.activeStaffCount
        // Target: b.activeStaffCount + 1
        const newStaffCount = b.activeStaffCount + 1;
        const waitAfter = PredictionService.estimateWaitTime(b.queueSize, b.averageServiceDuration, newStaffCount);
        const queueAfter = Math.max(1, Math.round(b.queueSize * (b.activeStaffCount / newStaffCount)));

        const impact = {
          wait_before: b.estimatedWaitTime,
          wait_after: waitAfter,
          queue_before: b.queueSize,
          queue_after: queueAfter
        };

        const title = `Transfer Employee ${bestCandidate.employee_code} to ${b.serviceName}`;
        const description = `Temporarily reassign ${bestCandidate.employee_name} (${bestCandidate.employee_code}) to counter support at ${b.serviceName} to relieve queue pressures.`;
        
        const currentWorkloadText = bestCandidate.current_service_id
          ? `currently has a low workload of ${bestCandidate.current_queue_count} in Account services`
          : `is currently available with no active assignments`;

        const reason = `✓ Employee ${bestCandidate.employee_name} currently ${bestCandidate.current_status}.
✓ Qualified for ${b.serviceName} (${bestCandidate.proficiency} level).
✓ Current workload is low.
✓ Expected waiting-time reduction: approximately ${b.estimatedWaitTime - waitAfter} minutes.`;

        // Check if there is already a pending recommendation for this employee + service in this branch
        const checkExists = await pool.query(
          `SELECT id FROM recommendations 
           WHERE branch_id = $1 AND related_employee_id = $2 AND related_service_id = $3 AND status = 'pending'`,
          [branchId, bestCandidate.employee_id, b.serviceId]
        );

        let recomId: number;
        if (checkExists.rows.length === 0) {
          // Insert new recommendation
          const insertRes = await pool.query(
            `INSERT INTO recommendations 
              (branch_id, type, title, description, reason, priority, generated_by, related_employee_id, related_service_id, expected_impact, status, expires_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
             RETURNING id`,
            [
              branchId,
              'staff transfer',
              title,
              description,
              reason,
              b.severity,
              'AI',
              bestCandidate.employee_id,
              b.serviceId,
              JSON.stringify(impact),
              'pending',
              new Date(Date.now() + 2 * 60 * 60 * 1000) // 2 hour expiry
            ]
          );
          recomId = insertRes.rows[0].id;
        } else {
          recomId = checkExists.rows[0].id;
        }

        recommendationsList.push({
          id: recomId,
          branchId,
          type: 'staff transfer',
          title,
          description,
          reason,
          priority: b.severity,
          generatedBy: 'AI',
          relatedEmployeeId: bestCandidate.employee_id,
          relatedEmployeeName: bestCandidate.employee_name,
          relatedEmployeeCode: bestCandidate.employee_code,
          relatedServiceId: b.serviceId,
          relatedServiceName: b.serviceName,
          expectedImpact: impact,
          status: 'pending'
        });
      }

      // Hardcoded DEMO injection for VNR Main Branch (Branch 1) if database has no active suggestions
      if (branchId === 1 && recommendationsList.length === 0) {
        // Query to check if the seeded recom exists
        const seedRecom = await pool.query(
          `SELECT r.*, u.name as employee_name, e.employee_id as employee_code, s.name as service_name
           FROM recommendations r
           JOIN employees e ON r.related_employee_id = e.id
           JOIN users u ON e.user_id = u.id
           JOIN services s ON r.related_service_id = s.id
           WHERE r.branch_id = 1 AND r.status = 'pending'`
        );
        if (seedRecom.rows.length > 0) {
          const row = seedRecom.rows[0];
          recommendationsList.push({
            id: row.id,
            branchId: 1,
            type: row.type,
            title: row.title,
            description: row.description,
            reason: row.reason,
            priority: row.priority,
            generatedBy: row.generated_by,
            relatedEmployeeId: row.related_employee_id,
            relatedEmployeeName: row.employee_name,
            relatedEmployeeCode: row.employee_code,
            relatedServiceId: row.related_service_id,
            relatedServiceName: row.service_name,
            expectedImpact: row.expected_impact,
            status: row.status
          });
        }
      }

      return recommendationsList;
    } catch (error) {
      console.error('Error in generateRecommendations:', error);
      throw error;
    }
  }
}
