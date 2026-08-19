-- BranchFlow AI Database Schema

-- Enable UUID extension if needed
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Drop tables if they exist (for easy re-initialization)
DROP TABLE IF EXISTS audit_logs CASCADE;
DROP TABLE IF EXISTS holidays CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS recommendations CASCADE;
DROP TABLE IF EXISTS feedback CASCADE;
DROP TABLE IF EXISTS employee_transfers CASCADE;
DROP TABLE IF EXISTS employee_assignments CASCADE;
DROP TABLE IF EXISTS branch_forecasts CASCADE;
DROP TABLE IF EXISTS branch_load_history CASCADE;
DROP TABLE IF EXISTS service_sessions CASCADE;
DROP TABLE IF EXISTS walk_in_tokens CASCADE;
DROP TABLE IF EXISTS appointments CASCADE;
DROP TABLE IF EXISTS employee_skills CASCADE;
DROP TABLE IF EXISTS employees CASCADE;
DROP TABLE IF EXISTS branch_services CASCADE;
DROP TABLE IF EXISTS services CASCADE;
DROP TABLE IF EXISTS branches CASCADE;
DROP TABLE IF EXISTS customers CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- 1. Users Table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(50),
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('customer', 'employee', 'branch_manager', 'admin')),
    branch_id INT, -- Will be linked via FK later to avoid circular dependency
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Customers Table
CREATE TABLE customers (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    contact_information JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Branches Table
CREATE TABLE branches (
    id SERIAL PRIMARY KEY,
    branch_name VARCHAR(255) NOT NULL,
    branch_code VARCHAR(50) UNIQUE NOT NULL,
    address VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    pincode VARCHAR(20) NOT NULL,
    latitude DECIMAL(9,6),
    longitude DECIMAL(9,6),
    contact_number VARCHAR(50),
    working_hours VARCHAR(255) NOT NULL DEFAULT '09:00 - 16:00',
    max_customer_capacity INT NOT NULL DEFAULT 100,
    max_employee_capacity INT NOT NULL DEFAULT 20,
    status VARCHAR(50) NOT NULL CHECK (status IN ('active', 'inactive', 'maintenance')) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Now add FK constraint on users.branch_id
ALTER TABLE users ADD CONSTRAINT fk_user_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL;

-- 4. Services Table
CREATE TABLE services (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL CHECK (category IN ('accounts', 'loans', 'KYC', 'cash', 'cards', 'investments', 'other')),
    description TEXT,
    digital_eligible BOOLEAN DEFAULT FALSE,
    appointment_required BOOLEAN DEFAULT FALSE,
    walk_in_allowed BOOLEAN DEFAULT TRUE,
    average_service_duration INT NOT NULL, -- in minutes
    priority INT DEFAULT 1,
    required_skills VARCHAR(255)[] DEFAULT '{}',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Branch Services Mapping Table
CREATE TABLE branch_services (
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    service_id INT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    availability BOOLEAN DEFAULT TRUE,
    duration_modifier DECIMAL(3,2) DEFAULT 1.00,
    capacity INT NOT NULL DEFAULT 5,
    PRIMARY KEY (branch_id, service_id)
);

-- 6. Employees Table
CREATE TABLE employees (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    employee_id VARCHAR(50) UNIQUE NOT NULL,
    branch_id INT REFERENCES branches(id) ON DELETE SET NULL,
    designation VARCHAR(100) NOT NULL,
    current_status VARCHAR(50) NOT NULL CHECK (current_status IN ('available', 'busy', 'break', 'unavailable')) DEFAULT 'available',
    current_service_id INT REFERENCES services(id) ON DELETE SET NULL,
    current_queue_count INT DEFAULT 0,
    max_queue_capacity INT DEFAULT 10,
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Employee Skills Table
CREATE TABLE employee_skills (
    employee_id INT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    service_id INT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    proficiency VARCHAR(50) NOT NULL CHECK (proficiency IN ('basic', 'intermediate', 'advanced')),
    certified BOOLEAN DEFAULT FALSE,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (employee_id, service_id)
);

-- 8. Appointments Table
CREATE TABLE appointments (
    id SERIAL PRIMARY KEY,
    customer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    service_id INT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    status VARCHAR(50) NOT NULL CHECK (status IN ('booked', 'confirmed', 'checked_in', 'completed', 'cancelled', 'no_show')) DEFAULT 'booked',
    booking_source VARCHAR(50) NOT NULL CHECK (booking_source IN ('website', 'assistant')) DEFAULT 'website',
    predicted_wait_time INT, -- in minutes
    predicted_load VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 9. Walk-in Tokens Table
CREATE TABLE walk_in_tokens (
    id SERIAL PRIMARY KEY,
    token_number VARCHAR(50) NOT NULL,
    customer_id INT REFERENCES users(id) ON DELETE SET NULL,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    service_id INT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    issued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    queue_position INT,
    estimated_wait_time INT, -- in minutes
    status VARCHAR(50) NOT NULL CHECK (status IN ('waiting', 'called', 'serving', 'completed', 'cancelled', 'left_queue')) DEFAULT 'waiting',
    assigned_employee_id INT REFERENCES employees(id) ON DELETE SET NULL,
    called_at TIMESTAMP,
    service_started_at TIMESTAMP,
    completed_at TIMESTAMP
);

-- 10. Service Sessions Table
CREATE TABLE service_sessions (
    id SERIAL PRIMARY KEY,
    customer_id INT REFERENCES users(id) ON DELETE SET NULL,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    service_id INT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    employee_id INT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    appointment_id INT REFERENCES appointments(id) ON DELETE SET NULL,
    walk_in_token_id INT REFERENCES walk_in_tokens(id) ON DELETE SET NULL,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    waiting_time INT, -- in minutes
    service_duration INT, -- in minutes
    status VARCHAR(50) NOT NULL CHECK (status IN ('started', 'completed', 'cancelled')) DEFAULT 'started'
);

-- 11. Historical Load Data
CREATE TABLE branch_load_history (
    id SERIAL PRIMARY KEY,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    time_slot VARCHAR(50) NOT NULL, -- e.g. "09:00 - 10:00"
    customer_count INT DEFAULT 0,
    appointment_count INT DEFAULT 0,
    walk_in_count INT DEFAULT 0,
    completed_services INT DEFAULT 0,
    average_wait INT DEFAULT 0, -- in minutes
    average_service_time INT DEFAULT 0, -- in minutes
    employee_count INT DEFAULT 0,
    available_employee_count INT DEFAULT 0,
    service_breakdown JSONB DEFAULT '{}',
    holiday BOOLEAN DEFAULT FALSE,
    special_event BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 12. Branch Forecasts Table
CREATE TABLE branch_forecasts (
    id SERIAL PRIMARY KEY,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    forecast_date DATE NOT NULL,
    time_slot VARCHAR(50) NOT NULL, -- e.g. "09:00 - 10:00"
    predicted_customer_count INT DEFAULT 0,
    predicted_wait_time INT DEFAULT 0,
    predicted_load VARCHAR(50) NOT NULL CHECK (predicted_load IN ('low', 'moderate', 'high', 'critical')),
    predicted_service_demand JSONB DEFAULT '{}',
    predicted_employee_requirement INT DEFAULT 0,
    confidence DECIMAL(3,2) DEFAULT 0.90,
    generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 13. Employee Assignments Table
CREATE TABLE employee_assignments (
    id SERIAL PRIMARY KEY,
    employee_id INT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    service_id INT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    assigned_by INT REFERENCES users(id) ON DELETE SET NULL,
    assignment_type VARCHAR(50) NOT NULL CHECK (assignment_type IN ('regular', 'temporary_transfer', 'ai_recommendation')),
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    status VARCHAR(50) NOT NULL CHECK (status IN ('active', 'completed', 'cancelled')) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 14. Employee Transfers Table
CREATE TABLE employee_transfers (
    id SERIAL PRIMARY KEY,
    employee_id INT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
    from_branch_id INT REFERENCES branches(id) ON DELETE CASCADE,
    to_branch_id INT REFERENCES branches(id) ON DELETE CASCADE,
    from_service_id INT REFERENCES services(id) ON DELETE CASCADE,
    to_service_id INT REFERENCES services(id) ON DELETE CASCADE,
    initiated_by INT REFERENCES users(id) ON DELETE SET NULL,
    approved_by INT REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    status VARCHAR(50) NOT NULL CHECK (status IN ('recommended', 'approved', 'rejected', 'active', 'completed')) DEFAULT 'recommended',
    wait_time_before INT,
    wait_time_after INT,
    queue_length_before INT,
    queue_length_after INT,
    actual_wait_time_before INT,
    actual_wait_time_after INT,
    actual_queue_length_before INT,
    actual_queue_length_after INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 15. Customer Feedback Table
CREATE TABLE feedback (
    id SERIAL PRIMARY KEY,
    customer_id INT REFERENCES users(id) ON DELETE SET NULL,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    service_id INT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    employee_id INT REFERENCES employees(id) ON DELETE SET NULL,
    appointment_id INT REFERENCES appointments(id) ON DELETE SET NULL,
    service_session_id INT REFERENCES service_sessions(id) ON DELETE SET NULL,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    categories VARCHAR(100)[] DEFAULT '{}',
    comment TEXT,
    sentiment VARCHAR(50) CHECK (sentiment IN ('positive', 'neutral', 'negative')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 16. Recommendations Table
CREATE TABLE recommendations (
    id SERIAL PRIMARY KEY,
    branch_id INT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL CHECK (type IN ('staff transfer', 'customer redirection', 'capacity increase', 'appointment adjustment', 'bottleneck alert')),
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    reason TEXT NOT NULL,
    priority VARCHAR(50) NOT NULL CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    generated_by VARCHAR(50) NOT NULL CHECK (generated_by IN ('prediction engine', 'rule engine', 'AI')),
    related_employee_id INT REFERENCES employees(id) ON DELETE SET NULL,
    related_service_id INT REFERENCES services(id) ON DELETE SET NULL,
    expected_impact JSONB DEFAULT '{}',
    status VARCHAR(50) NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected', 'expired', 'completed')) DEFAULT 'pending',
    action_taken_by INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP
);

-- 17. Notifications Table
CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    recipient_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notification_type VARCHAR(50) NOT NULL CHECK (notification_type IN ('appointment', 'queue', 'transfer', 'assignment', 'alert', 'recommendation', 'feedback', 'system')),
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    related_entity_id INT,
    related_entity_type VARCHAR(100),
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 18. Holidays and Special Events Table
CREATE TABLE holidays (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    date DATE NOT NULL UNIQUE,
    type VARCHAR(50) NOT NULL CHECK (type IN ('bank holiday', 'public holiday', 'special event')),
    affected_branches INT[], -- NULL if all branches are affected
    expected_impact VARCHAR(50) CHECK (expected_impact IN ('low', 'moderate', 'high', 'critical'))
);

-- 19. Audit Logs Table
CREATE TABLE audit_logs (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(255) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id INT,
    old_value JSONB,
    new_value JSONB,
    ip_address VARCHAR(50),
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance optimizations
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_employees_user ON employees(user_id);
CREATE INDEX idx_employees_branch ON employees(branch_id);
CREATE INDEX idx_appointments_branch_date ON appointments(branch_id, date);
CREATE INDEX idx_appointments_customer ON appointments(customer_id);
CREATE INDEX idx_tokens_branch_status ON walk_in_tokens(branch_id, status);
CREATE INDEX idx_sessions_branch_employee ON service_sessions(branch_id, employee_id);
CREATE INDEX idx_forecasts_branch_date ON branch_forecasts(branch_id, forecast_date);
CREATE INDEX idx_history_branch_date ON branch_load_history(branch_id, date);
CREATE INDEX idx_recommendations_branch_status ON recommendations(branch_id, status);
CREATE INDEX idx_notifications_recipient_unread ON notifications(recipient_id, is_read);
