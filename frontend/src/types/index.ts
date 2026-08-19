export interface User {
  id: number;
  name: string;
  email: string;
  role: 'customer' | 'employee' | 'branch_manager' | 'admin';
  branchId: number | null;
}

export interface Branch {
  id: number;
  branch_name: string;
  branch_code: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  contact_number: string | null;
  working_hours: string;
  max_customer_capacity: number;
  max_employee_capacity: number;
  status: 'active' | 'inactive' | 'maintenance';
}

export interface Service {
  id: number;
  name: string;
  category: 'accounts' | 'loans' | 'KYC' | 'cash' | 'cards' | 'investments' | 'other';
  description: string;
  digital_eligible: boolean;
  appointment_required: boolean;
  walk_in_allowed: boolean;
  average_service_duration: number;
  priority: number;
  required_skills: string[];
}

export interface Employee {
  id: number;
  user_id: number;
  employee_id: string;
  branch_id: number | null;
  designation: string;
  current_status: 'available' | 'busy' | 'break' | 'unavailable';
  current_service_id: number | null;
  current_queue_count: number;
  max_queue_capacity: number;
  active: boolean;
  name?: string;
  email?: string;
  phone?: string;
  branch_name?: string;
  current_service_name?: string;
  skills?: any[];
}

export interface Appointment {
  id: number;
  customer_id: number;
  branch_id: number;
  service_id: number;
  date: string;
  start_time: string;
  end_time: string;
  status: 'booked' | 'confirmed' | 'checked_in' | 'completed' | 'cancelled' | 'no_show';
  booking_source: 'website' | 'assistant';
  predicted_wait_time: number | null;
  predicted_load: string | null;
  customer_name?: string;
  customer_phone?: string;
  branch_name?: string;
  service_name?: string;
}

export interface WalkInToken {
  id: number;
  token_number: string;
  customer_id: number | null;
  branch_id: number;
  service_id: number;
  issued_at: string;
  queue_position: number;
  estimated_wait_time: number;
  status: 'waiting' | 'called' | 'serving' | 'completed' | 'cancelled' | 'left_queue';
  assigned_employee_id: number | null;
  called_at: string | null;
  service_started_at: string | null;
  completed_at: string | null;
  customer_name?: string;
  branch_name?: string;
  service_name?: string;
  average_service_duration?: number;
}

export interface Feedback {
  id: number;
  customer_id: number | null;
  branch_id: number;
  service_id: number;
  employee_id: number | null;
  appointment_id: number | null;
  rating: number;
  categories: string[];
  comment: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  created_at: string;
  customer_name?: string;
  branch_name?: string;
  service_name?: string;
}

export interface Recommendation {
  id: number;
  branch_id: number;
  type: 'staff transfer' | 'customer redirection' | 'capacity increase' | 'appointment adjustment' | 'bottleneck alert';
  title: string;
  description: string;
  reason: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  generated_by: 'prediction engine' | 'rule engine' | 'AI';
  related_employee_id: number | null;
  related_service_id: number | null;
  expected_impact: {
    wait_before: number;
    wait_after: number;
    queue_before: number;
    queue_after: number;
  };
  status: 'pending' | 'accepted' | 'rejected' | 'expired' | 'completed';
  related_employee_name?: string;
  related_employee_code?: string;
  related_service_name?: string;
  created_at: string;
}

export interface Notification {
  id: number;
  recipient_id: number;
  notification_type: 'appointment' | 'queue' | 'transfer' | 'assignment' | 'alert' | 'recommendation' | 'feedback' | 'system';
  title: string;
  message: string;
  related_entity_id: number | null;
  related_entity_type: string | null;
  is_read: boolean;
  created_at: string;
}
