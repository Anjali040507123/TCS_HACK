import bcrypt from 'bcryptjs';
import pool from '../config/db';

async function seedDatabase() {
  const client = await pool.connect();
  try {
    console.log('Seeding database with realistic operational data...');
    await client.query('BEGIN');

    // Clean existing data in reverse order of foreign keys
    await client.query('DELETE FROM audit_logs');
    await client.query('DELETE FROM holidays');
    await client.query('DELETE FROM notifications');
    await client.query('DELETE FROM recommendations');
    await client.query('DELETE FROM feedback');
    await client.query('DELETE FROM employee_transfers');
    await client.query('DELETE FROM employee_assignments');
    await client.query('DELETE FROM branch_forecasts');
    await client.query('DELETE FROM branch_load_history');
    await client.query('DELETE FROM service_sessions');
    await client.query('DELETE FROM walk_in_tokens');
    await client.query('DELETE FROM appointments');
    await client.query('DELETE FROM employee_skills');
    await client.query('DELETE FROM employees');
    await client.query('DELETE FROM branch_services');
    await client.query('DELETE FROM services');
    // Set users branch_id to null before deleting branches to avoid constraint errors
    await client.query('UPDATE users SET branch_id = NULL');
    await client.query('DELETE FROM branches');
    await client.query('DELETE FROM customers');
    await client.query('DELETE FROM users');

    // 1. Hash default password
    const hashedPassword = bcrypt.hashSync('password123', 10);
    console.log('Hashed passwords generated.');

    // 2. Seed Branches
    console.log('Seeding branches...');
    const branchInsertQuery = `
      INSERT INTO branches (branch_name, branch_code, address, city, state, pincode, latitude, longitude, contact_number, working_hours, max_customer_capacity, max_employee_capacity, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING id, branch_name;
    `;

    const branch1 = await client.query(branchInsertQuery, ['VNR Main Branch', 'VNR001', 'VNR Square, Metro Lane, Kukatpally', 'Hyderabad', 'Telangana', '500090', 17.4852, 78.3881, '+91 40 2345 6789', '09:00 - 16:00', 100, 20, 'active']);
    const branch2 = await client.query(branchInsertQuery, ['Secunderabad Branch', 'SEC002', 'SD Road, Near Metro Station', 'Secunderabad', 'Telangana', '500003', 17.4411, 78.4975, '+91 40 2345 6790', '09:00 - 16:00', 80, 15, 'active']);
    const branch3 = await client.query(branchInsertQuery, ['Gachibowli Tech Branch', 'GAC003', 'IT Corridor, Phase 2', 'Hyderabad', 'Telangana', '500032', 17.4483, 78.3741, '+91 40 2345 6791', '09:00 - 16:00', 120, 25, 'active']);
    const branch4 = await client.query(branchInsertQuery, ['Jubilee Hills Premier', 'JUB004', 'Road No. 36, Near Metro Pillar 22', 'Hyderabad', 'Telangana', '500033', 17.4325, 78.4075, '+91 40 2345 6792', '09:00 - 16:00', 70, 12, 'active']);
    const branch5 = await client.query(branchInsertQuery, ['Kukatpally Retail Hub', 'KUK005', 'Main Highway Road, Opposite Mall', 'Hyderabad', 'Telangana', '500072', 17.4950, 78.3980, '+91 40 2345 6793', '09:00 - 16:00', 90, 18, 'active']);

    const b1Id = branch1.rows[0].id;
    const b2Id = branch2.rows[0].id;
    const b3Id = branch3.rows[0].id;
    const b4Id = branch4.rows[0].id;
    const b5Id = branch5.rows[0].id;

    // 3. Seed Services
    console.log('Seeding services...');
    const serviceInsertQuery = `
      INSERT INTO services (name, category, description, digital_eligible, appointment_required, walk_in_allowed, average_service_duration, priority, required_skills)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING id, name;
    `;

    const sAccounts = await client.query(serviceInsertQuery, ['Account Operations', 'accounts', 'Open, close, or update bank accounts', true, false, true, 10, 1, ['Account Services']]);
    const sLoans = await client.query(serviceInsertQuery, ['Home Loan Consultation', 'loans', 'Discuss and apply for home mortgage loans', false, true, true, 30, 3, ['Loan Services']]);
    const sKYC = await client.query(serviceInsertQuery, ['KYC Verification', 'KYC', 'Update biometric data, identity cards and address details', true, false, true, 15, 2, ['KYC Services']]);
    const sCash = await client.query(serviceInsertQuery, ['Cash Deposit & Withdrawal', 'cash', 'Teller cash transactions', false, false, true, 5, 1, ['Cash Handling']]);
    const sCards = await client.query(serviceInsertQuery, ['Credit Card Request', 'cards', 'Apply, activate, or replace credit/debit cards', true, false, true, 10, 1, ['Card Services']]);
    const sInvestments = await client.query(serviceInsertQuery, ['Wealth Management', 'investments', 'Consultation with investment advisors', false, true, false, 25, 2, ['Investment Advisor']]);

    const sAccountsId = sAccounts.rows[0].id;
    const sLoansId = sLoans.rows[0].id;
    const sKYCId = sKYC.rows[0].id;
    const sCashId = sCash.rows[0].id;
    const sCardsId = sCards.rows[0].id;
    const sInvestmentsId = sInvestments.rows[0].id;

    // 4. Map Services to Branches (branch_services)
    console.log('Seeding branch-service mappings...');
    const mappingInsertQuery = `
      INSERT INTO branch_services (branch_id, service_id, availability, duration_modifier, capacity)
      VALUES ($1, $2, $3, $4, $5);
    `;

    const branchIds = [b1Id, b2Id, b3Id, b4Id, b5Id];
    const serviceIds = [sAccountsId, sLoansId, sKYCId, sCashId, sCardsId, sInvestmentsId];

    for (const bId of branchIds) {
      for (const sId of serviceIds) {
        // VNR Main Branch (b1Id) has slightly higher service duration modifier due to queue loads
        const durationMod = bId === b1Id ? 1.2 : 1.0;
        // Investments not available on Kukatpally Retail Hub (b5Id) walk-in
        const avail = !(bId === b5Id && sId === sInvestmentsId);
        await client.query(mappingInsertQuery, [bId, sId, avail, durationMod, bId === b1Id ? 8 : 4]);
      }
    }

    // 5. Seed Users (Admin, Managers, Employees, Customers)
    console.log('Seeding users...');
    const userInsertQuery = `
      INSERT INTO users (name, email, phone, password_hash, role, branch_id, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id, name, role;
    `;

    // Admin
    const uAdmin = await client.query(userInsertQuery, ['System Administrator', 'admin@branchflow.com', '+91 99999 11111', hashedPassword, 'admin', null, true]);
    
    // Managers
    const uMgr1 = await client.query(userInsertQuery, ['Branch Manager VNR', 'manager1@branchflow.com', '+91 99999 22222', hashedPassword, 'branch_manager', b1Id, true]);
    const uMgr2 = await client.query(userInsertQuery, ['Branch Manager SEC', 'manager2@branchflow.com', '+91 99999 22223', hashedPassword, 'branch_manager', b2Id, true]);

    // Employees for Branch 1 (VNR Main Branch - Overloaded in story)
    const uEmp1 = await client.query(userInsertQuery, ['Employee E01 (KYC)', 'e01@branchflow.com', '+91 99999 33301', hashedPassword, 'employee', b1Id, true]);
    const uEmp2 = await client.query(userInsertQuery, ['Employee E02 (Accounts)', 'e02@branchflow.com', '+91 99999 33302', hashedPassword, 'employee', b1Id, true]);
    const uEmp3 = await client.query(userInsertQuery, ['Employee E03 (Cashier)', 'e03@branchflow.com', '+91 99999 33303', hashedPassword, 'employee', b1Id, true]);
    const uEmp4 = await client.query(userInsertQuery, ['Employee E04 (Support/Loans)', 'e04@branchflow.com', '+91 99999 33304', hashedPassword, 'employee', b1Id, true]); // E04 - Underutilized candidate for transfer!
    const uEmp5 = await client.query(userInsertQuery, ['Employee E05 (Loans Officer 1)', 'e05@branchflow.com', '+91 99999 33305', hashedPassword, 'employee', b1Id, true]);
    const uEmp6 = await client.query(userInsertQuery, ['Employee E06 (Loans Officer 2)', 'e06@branchflow.com', '+91 99999 33306', hashedPassword, 'employee', b1Id, true]);
    const uEmp7 = await client.query(userInsertQuery, ['Employee E07 (Cashier 2)', 'e07@branchflow.com', '+91 99999 33307', hashedPassword, 'employee', b1Id, true]);
    const uEmp8 = await client.query(userInsertQuery, ['Employee E08 (Cards/KYC)', 'e08@branchflow.com', '+91 99999 33308', hashedPassword, 'employee', b1Id, true]);

    // Additional Employees for other branches
    const uEmp9 = await client.query(userInsertQuery, ['Employee E09 (SEC Accounts)', 'e09@branchflow.com', '+91 99999 33309', hashedPassword, 'employee', b2Id, true]);
    const uEmp10 = await client.query(userInsertQuery, ['Employee E10 (SEC Cash)', 'e10@branchflow.com', '+91 99999 33310', hashedPassword, 'employee', b2Id, true]);
    const uEmp11 = await client.query(userInsertQuery, ['Employee E11 (GAC Loans)', 'e11@branchflow.com', '+91 99999 33311', hashedPassword, 'employee', b3Id, true]);
    const uEmp12 = await client.query(userInsertQuery, ['Employee E12 (GAC Accounts)', 'e12@branchflow.com', '+91 99999 33312', hashedPassword, 'employee', b3Id, true]);
    const uEmp13 = await client.query(userInsertQuery, ['Employee E13 (GAC Support)', 'e13@branchflow.com', '+91 99999 33313', hashedPassword, 'employee', b3Id, true]);
    const uEmp14 = await client.query(userInsertQuery, ['Employee E14 (JUB Premier Advisor)', 'e14@branchflow.com', '+91 99999 33314', hashedPassword, 'employee', b4Id, true]);
    const uEmp15 = await client.query(userInsertQuery, ['Employee E15 (JUB Cash)', 'e15@branchflow.com', '+91 99999 33315', hashedPassword, 'employee', b4Id, true]);
    const uEmp16 = await client.query(userInsertQuery, ['Employee E16 (KUK Accounts)', 'e16@branchflow.com', '+91 99999 33316', hashedPassword, 'employee', b5Id, true]);
    const uEmp17 = await client.query(userInsertQuery, ['Employee E17 (KUK Cash)', 'e17@branchflow.com', '+91 99999 33317', hashedPassword, 'employee', b5Id, true]);
    const uEmp18 = await client.query(userInsertQuery, ['Employee E18 (KUK KYC)', 'e18@branchflow.com', '+91 99999 33318', hashedPassword, 'employee', b5Id, true]);

    // Customers
    const uCust1 = await client.query(userInsertQuery, ['Rohan Sharma', 'rohan@gmail.com', '+91 98765 43210', hashedPassword, 'customer', null, true]);
    const uCust2 = await client.query(userInsertQuery, ['Ananya Sen', 'ananya@gmail.com', '+91 98765 43211', hashedPassword, 'customer', null, true]);
    const uCust3 = await client.query(userInsertQuery, ['Vikram Malhotra', 'vikram@gmail.com', '+91 98765 43212', hashedPassword, 'customer', null, true]);
    const uCust4 = await client.query(userInsertQuery, ['Priya Patel', 'priya@gmail.com', '+91 98765 43213', hashedPassword, 'customer', null, true]);
    const uCust5 = await client.query(userInsertQuery, ['Karthik Rao', 'karthik@gmail.com', '+91 98765 43214', hashedPassword, 'customer', null, true]);
    const uCust6 = await client.query(userInsertQuery, ['Siddharth Mehta', 'siddharth@gmail.com', '+91 98765 43215', hashedPassword, 'customer', null, true]);

    // 6. Seed Customers Profile Table
    console.log('Seeding customer profiles...');
    const customerInsertQuery = `
      INSERT INTO customers (user_id, contact_information)
      VALUES ($1, $2);
    `;

    const customersList = [uCust1, uCust2, uCust3, uCust4, uCust5, uCust6];
    for (const c of customersList) {
      await client.query(customerInsertQuery, [c.rows[0].id, JSON.stringify({ preferred_language: 'English', account_tier: 'Gold' })]);
    }

    // 7. Seed Employees Details
    console.log('Seeding employee operational details...');
    const employeeInsertQuery = `
      INSERT INTO employees (user_id, employee_id, branch_id, designation, current_status, current_service_id, current_queue_count, max_queue_capacity)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING id, employee_id, user_id;
    `;

    // Branch 1 VNR Employees
    const e1 = await client.query(employeeInsertQuery, [uEmp1.rows[0].id, 'E01', b1Id, 'KYC Associate', 'busy', sKYCId, 4, 10]);
    const e2 = await client.query(employeeInsertQuery, [uEmp2.rows[0].id, 'E02', b1Id, 'Customer Support Executive', 'busy', sAccountsId, 3, 10]);
    const e3 = await client.query(employeeInsertQuery, [uEmp3.rows[0].id, 'E03', b1Id, 'Teller', 'busy', sCashId, 5, 12]);
    
    // E04 - Available, qualified for Loans, but currently idle / general support
    const e4 = await client.query(employeeInsertQuery, [uEmp4.rows[0].id, 'E04', b1Id, 'Senior Executive Support', 'available', null, 0, 10]);
    
    // E05 & E06 - Busy Loans Officers supporting high load
    const e5 = await client.query(employeeInsertQuery, [uEmp5.rows[0].id, 'E05', b1Id, 'Loan Officer', 'busy', sLoansId, 9, 10]);
    const e6 = await client.query(employeeInsertQuery, [uEmp6.rows[0].id, 'E06', b1Id, 'Loan Officer', 'busy', sLoansId, 9, 10]);
    
    const e7 = await client.query(employeeInsertQuery, [uEmp7.rows[0].id, 'E07', b1Id, 'Teller', 'busy', sCashId, 4, 12]);
    const e8 = await client.query(employeeInsertQuery, [uEmp8.rows[0].id, 'E08', b1Id, 'KYC Associate', 'busy', sKYCId, 4, 10]);

    // Branch 2 Secunderabad
    const e9 = await client.query(employeeInsertQuery, [uEmp9.rows[0].id, 'E09', b2Id, 'Relationship Executive', 'available', sAccountsId, 1, 10]);
    const e10 = await client.query(employeeInsertQuery, [uEmp10.rows[0].id, 'E10', b2Id, 'Teller', 'busy', sCashId, 2, 10]);

    // Branch 3 Gachibowli Tech
    const e11 = await client.query(employeeInsertQuery, [uEmp11.rows[0].id, 'E11', b3Id, 'Loan Specialist', 'available', sLoansId, 0, 10]);
    const e12 = await client.query(employeeInsertQuery, [uEmp12.rows[0].id, 'E12', b3Id, 'Service Executive', 'available', sAccountsId, 0, 10]);
    const e13 = await client.query(employeeInsertQuery, [uEmp13.rows[0].id, 'E13', b3Id, 'General Associate', 'available', sKYCId, 0, 10]);

    // Branch 4 Jubilee Hills
    const e14 = await client.query(employeeInsertQuery, [uEmp14.rows[0].id, 'E14', b4Id, 'Senior Wealth Executive', 'busy', sInvestmentsId, 2, 8]);
    const e15 = await client.query(employeeInsertQuery, [uEmp15.rows[0].id, 'E15', b4Id, 'Teller', 'busy', sCashId, 3, 10]);

    // Branch 5 Kukatpally Retail Hub
    const e16 = await client.query(employeeInsertQuery, [uEmp16.rows[0].id, 'E16', b5Id, 'Customer Support', 'available', sAccountsId, 1, 10]);
    const e17 = await client.query(employeeInsertQuery, [uEmp17.rows[0].id, 'E17', b5Id, 'Teller', 'available', sCashId, 1, 10]);
    const e18 = await client.query(employeeInsertQuery, [uEmp18.rows[0].id, 'E18', b5Id, 'KYC Associate', 'busy', sKYCId, 2, 10]);

    const e4Id = e4.rows[0].id;
    const e5Id = e5.rows[0].id;
    const e6Id = e6.rows[0].id;

    // 8. Seed Employee Skills Mappings
    console.log('Seeding employee skills...');
    const skillInsertQuery = `
      INSERT INTO employee_skills (employee_id, service_id, proficiency, certified)
      VALUES ($1, $2, $3, $4);
    `;

    // E04 is certified & advanced in Loans, intermediate in Accounts, basic in KYC
    await client.query(skillInsertQuery, [e4Id, sLoansId, 'advanced', true]);
    await client.query(skillInsertQuery, [e4Id, sAccountsId, 'intermediate', true]);
    await client.query(skillInsertQuery, [e4Id, sKYCId, 'basic', false]);

    // E05 & E06 are certified in Loans
    await client.query(skillInsertQuery, [e5Id, sLoansId, 'advanced', true]);
    await client.query(skillInsertQuery, [e6Id, sLoansId, 'intermediate', true]);

    // KYC specialists
    await client.query(skillInsertQuery, [e1.rows[0].id, sKYCId, 'advanced', true]);
    await client.query(skillInsertQuery, [e8.rows[0].id, sKYCId, 'intermediate', true]);

    // Accounts specialists
    await client.query(skillInsertQuery, [e2.rows[0].id, sAccountsId, 'advanced', true]);

    // Cashiers
    await client.query(skillInsertQuery, [e3.rows[0].id, sCashId, 'advanced', true]);
    await client.query(skillInsertQuery, [e7.rows[0].id, sCashId, 'intermediate', true]);

    // Map skills for remaining employees
    const remainingEmployees = [
      { id: e9.rows[0].id, skills: [{ sId: sAccountsId, p: 'advanced' }, { sId: sCardsId, p: 'intermediate' }] },
      { id: e10.rows[0].id, skills: [{ sId: sCashId, p: 'advanced' }] },
      { id: e11.rows[0].id, skills: [{ sId: sLoansId, p: 'advanced' }] },
      { id: e12.rows[0].id, skills: [{ sId: sAccountsId, p: 'intermediate' }] },
      { id: e13.rows[0].id, skills: [{ sId: sKYCId, p: 'intermediate' }] },
      { id: e14.rows[0].id, skills: [{ sId: sInvestmentsId, p: 'advanced' }] },
      { id: e15.rows[0].id, skills: [{ sId: sCashId, p: 'intermediate' }] },
      { id: e16.rows[0].id, skills: [{ sId: sAccountsId, p: 'advanced' }] },
      { id: e17.rows[0].id, skills: [{ sId: sCashId, p: 'intermediate' }] },
      { id: e18.rows[0].id, skills: [{ sId: sKYCId, p: 'intermediate' }] },
    ];

    for (const emp of remainingEmployees) {
      for (const skill of emp.skills) {
        await client.query(skillInsertQuery, [emp.id, skill.sId, skill.p, true]);
      }
    }

    // 9. Seed Appointments
    console.log('Seeding appointments...');
    const apptInsertQuery = `
      INSERT INTO appointments (customer_id, branch_id, service_id, date, start_time, end_time, status, booking_source, predicted_wait_time, predicted_load)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);
    `;

    const todayStr = new Date().toISOString().split('T')[0];
    
    // Future/active appointments for today
    await client.query(apptInsertQuery, [uCust1.rows[0].id, b1Id, sLoansId, todayStr, '12:00:00', '12:30:00', 'booked', 'assistant', 35, 'high']);
    await client.query(apptInsertQuery, [uCust2.rows[0].id, b1Id, sKYCId, todayStr, '12:30:00', '12:45:00', 'checked_in', 'website', 15, 'moderate']);
    await client.query(apptInsertQuery, [uCust3.rows[0].id, b1Id, sLoansId, todayStr, '13:00:00', '13:30:00', 'booked', 'website', 40, 'high']);
    await client.query(apptInsertQuery, [uCust4.rows[0].id, b2Id, sAccountsId, todayStr, '14:00:00', '14:15:00', 'booked', 'website', 5, 'low']);

    // Seed 40+ historical/completed appointments
    for (let i = 1; i <= 45; i++) {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - (i % 7 + 1));
      const pastDateStr = pastDate.toISOString().split('T')[0];
      const hour = 9 + (i % 7);
      const startT = `${hour.toString().padStart(2, '0')}:00:00`;
      const endT = `${hour.toString().padStart(2, '0')}:30:00`;
      const randomCust = customersList[i % customersList.length].rows[0].id;
      const randomBranch = branchIds[i % branchIds.length];
      const randomService = serviceIds[i % serviceIds.length];
      const load = i % 3 === 0 ? 'high' : (i % 3 === 1 ? 'moderate' : 'low');

      await client.query(apptInsertQuery, [
        randomCust,
        randomBranch,
        randomService,
        pastDateStr,
        startT,
        endT,
        'completed',
        i % 2 === 0 ? 'website' : 'assistant',
        10 + (i % 20),
        load
      ]);
    }

    // 10. Seed Walk-in Tokens
    console.log('Seeding walk-in tokens...');
    const tokenInsertQuery = `
      INSERT INTO walk_in_tokens (token_number, customer_id, branch_id, service_id, issued_at, queue_position, estimated_wait_time, status, assigned_employee_id, called_at, service_started_at, completed_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING id, token_number;
    `;

    // 18 waiting customers in Loan Services queue for VNR Main Branch (b1Id)
    // A127 - The target walkin token in the demo workflow
    const tA127 = await client.query(tokenInsertQuery, [
      'A127',
      uCust5.rows[0].id,
      b1Id,
      sLoansId,
      new Date(Date.now() - 15 * 60 * 1000), // 15 mins ago
      5,
      42,
      'waiting',
      null, null, null, null
    ]);

    // Create 17 other waiting tokens in loans/kyc/accounts for Branch 1
    for (let i = 1; i <= 17; i++) {
      const isLoan = i % 2 === 0;
      const tkService = isLoan ? sLoansId : (i % 3 === 0 ? sKYCId : sAccountsId);
      const tkPrefix = isLoan ? 'L' : (i % 3 === 0 ? 'K' : 'A');
      const tkNum = `${tkPrefix}${100 + i}`;
      const randomCustId = customersList[i % customersList.length].rows[0].id;
      
      await client.query(tokenInsertQuery, [
        tkNum,
        randomCustId,
        b1Id,
        tkService,
        new Date(Date.now() - i * 4 * 60 * 1000),
        i + 5,
        15 + (i * 2),
        'waiting',
        null, null, null, null
      ]);
    }

    // Called/Serving tokens
    await client.query(tokenInsertQuery, ['L100', uCust6.rows[0].id, b1Id, sLoansId, new Date(Date.now() - 35 * 60 * 1000), 0, 0, 'serving', e5Id, new Date(Date.now() - 25 * 60 * 1000), new Date(Date.now() - 25 * 60 * 1000), null]);
    await client.query(tokenInsertQuery, ['L101', null, b1Id, sLoansId, new Date(Date.now() - 30 * 60 * 1000), 0, 0, 'serving', e6Id, new Date(Date.now() - 20 * 60 * 1000), new Date(Date.now() - 20 * 60 * 1000), null]);

    // Seed 40+ completed tokens
    for (let i = 1; i <= 50; i++) {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - (i % 5 + 1));
      const issueTime = new Date(pastDate);
      issueTime.setHours(9 + (i % 6), (i * 7) % 60, 0);
      const callTime = new Date(issueTime.getTime() + (12 + (i % 15)) * 60 * 1000);
      const compTime = new Date(callTime.getTime() + (8 + (i % 12)) * 60 * 1000);

      await client.query(tokenInsertQuery, [
        `T${200 + i}`,
        null,
        branchIds[i % branchIds.length],
        serviceIds[i % serviceIds.length],
        issueTime,
        0,
        0,
        'completed',
        (1 + (i % 8)), // e1 to e8 IDs range
        callTime,
        callTime,
        compTime
      ]);
    }

    // 11. Seed Service Sessions
    console.log('Seeding service sessions...');
    const sessionInsertQuery = `
      INSERT INTO service_sessions (customer_id, branch_id, service_id, employee_id, appointment_id, walk_in_token_id, start_time, end_time, waiting_time, service_duration, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11);
    `;

    // Seed historical completed sessions
    for (let i = 1; i <= 50; i++) {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - (i % 6 + 1));
      const sTime = new Date(pastDate);
      sTime.setHours(10 + (i % 5), (i * 9) % 60, 0);
      const eTime = new Date(sTime.getTime() + (10 + (i % 20)) * 60 * 1000);
      const waitT = 8 + (i % 25);
      const durationT = 10 + (i % 15);

      await client.query(sessionInsertQuery, [
        customersList[i % customersList.length].rows[0].id,
        branchIds[i % branchIds.length],
        serviceIds[i % serviceIds.length],
        (1 + (i % 8)), // employee
        null, null,
        sTime,
        eTime,
        waitT,
        durationT,
        'completed'
      ]);
    }

    // 12. Seed Historical Load Data
    console.log('Seeding branch load history...');
    const loadHistoryInsertQuery = `
      INSERT INTO branch_load_history (branch_id, date, time_slot, customer_count, appointment_count, walk_in_count, completed_services, average_wait, average_service_time, employee_count, available_employee_count, service_breakdown, holiday, special_event)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14);
    `;

    const timeSlots = [
      '09:00 - 10:00',
      '10:00 - 11:00',
      '11:00 - 12:00',
      '12:00 - 13:00',
      '13:00 - 14:00',
      '14:00 - 15:00',
      '15:00 - 16:00'
    ];

    // Seed 100+ historical load records (last 15 days)
    for (let d = 1; d <= 15; d++) {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - d);
      const isWeekend = pastDate.getDay() === 0 || pastDate.getDay() === 6;
      if (isWeekend) continue; // Skip weekends

      const dateStr = pastDate.toISOString().split('T')[0];

      for (const bId of branchIds) {
        for (const slot of timeSlots) {
          // peak multiplier for 12:00 - 14:00
          const isPeak = slot.includes('12:00') || slot.includes('13:00');
          const isVnr = bId === b1Id;

          let custCount = 10 + Math.floor(Math.random() * 20);
          if (isPeak) custCount += 25;
          if (isVnr) custCount += 15; // VNR is consistently busier

          const apptCount = Math.floor(custCount * 0.4);
          const walkInCount = custCount - apptCount;
          const compSvc = custCount - Math.floor(Math.random() * 5);
          
          const avgW = isPeak ? (isVnr ? 38 : 22) : 10;
          const avgS = 12 + Math.floor(Math.random() * 6);

          const empCount = isVnr ? 8 : 4;
          const availEmp = isPeak ? 1 : 3;

          const svcBreakdown = {
            loans: Math.floor(custCount * 0.3),
            accounts: Math.floor(custCount * 0.3),
            kyc: Math.floor(custCount * 0.2),
            cash: Math.floor(custCount * 0.1),
            cards: Math.floor(custCount * 0.1)
          };

          await client.query(loadHistoryInsertQuery, [
            bId,
            dateStr,
            slot,
            custCount,
            apptCount,
            walkInCount,
            compSvc,
            avgW,
            avgS,
            empCount,
            availEmp,
            JSON.stringify(svcBreakdown),
            false,
            false
          ]);
        }
      }
    }

    // 13. Seed Forecasts (branch_forecasts)
    console.log('Seeding branch forecasts...');
    const forecastInsertQuery = `
      INSERT INTO branch_forecasts (branch_id, forecast_date, time_slot, predicted_customer_count, predicted_wait_time, predicted_load, predicted_service_demand, predicted_employee_requirement, confidence)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9);
    `;

    // Forecast for Today
    for (const bId of branchIds) {
      for (const slot of timeSlots) {
        const isPeak = slot.includes('12:00') || slot.includes('13:00');
        const isVnr = bId === b1Id;

        let predCust = 12 + Math.floor(Math.random() * 15);
        if (isPeak) predCust += 30;
        if (isVnr) predCust += 20; // VNR forecast is high!

        let waitTime = isPeak ? 25 : 8;
        if (isVnr && isPeak) waitTime = 42; // Matches the story's 42 minutes!

        const loadLevel = waitTime > 35 ? 'critical' : (waitTime > 20 ? 'high' : (waitTime > 10 ? 'moderate' : 'low'));
        
        const demand = {
          loans: Math.floor(predCust * 0.35),
          accounts: Math.floor(predCust * 0.25),
          kyc: Math.floor(predCust * 0.20),
          cash: Math.floor(predCust * 0.10),
          cards: Math.floor(predCust * 0.10)
        };

        const empRequired = Math.ceil(predCust / 5);

        await client.query(forecastInsertQuery, [
          bId,
          todayStr,
          slot,
          predCust,
          waitTime,
          loadLevel,
          JSON.stringify(demand),
          empRequired,
          0.92
        ]);
      }
    }

    // 14. Seed Employee Assignments
    console.log('Seeding employee assignments...');
    const assignInsertQuery = `
      INSERT INTO employee_assignments (employee_id, branch_id, service_id, assigned_by, assignment_type, start_time, end_time, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8);
    `;

    // regular assignments
    await client.query(assignInsertQuery, [e1.rows[0].id, b1Id, sKYCId, uMgr1.rows[0].id, 'regular', new Date(Date.now() - 3 * 60 * 60 * 1000), null, 'active']);
    await client.query(assignInsertQuery, [e2.rows[0].id, b1Id, sAccountsId, uMgr1.rows[0].id, 'regular', new Date(Date.now() - 3 * 60 * 60 * 1000), null, 'active']);
    await client.query(assignInsertQuery, [e3.rows[0].id, b1Id, sCashId, uMgr1.rows[0].id, 'regular', new Date(Date.now() - 3 * 60 * 60 * 1000), null, 'active']);
    await client.query(assignInsertQuery, [e4.rows[0].id, b1Id, sAccountsId, uMgr1.rows[0].id, 'regular', new Date(Date.now() - 3 * 60 * 60 * 1000), null, 'active']); // E04 regularly on accounts/general support
    await client.query(assignInsertQuery, [e5.rows[0].id, b1Id, sLoansId, uMgr1.rows[0].id, 'regular', new Date(Date.now() - 3 * 60 * 60 * 1000), null, 'active']);
    await client.query(assignInsertQuery, [e6.rows[0].id, b1Id, sLoansId, uMgr1.rows[0].id, 'regular', new Date(Date.now() - 3 * 60 * 60 * 1000), null, 'active']);

    // 15. Seed AI staff transfer recommendation
    console.log('Seeding AI recommendations...');
    const recomInsertQuery = `
      INSERT INTO recommendations (branch_id, type, title, description, reason, priority, generated_by, related_employee_id, related_service_id, expected_impact, status, expires_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12);
    `;

    // Seed the primary recommendation for the story
    await client.query(recomInsertQuery, [
      b1Id,
      'staff transfer',
      'Transfer Employee E04 to Loan Services',
      'Move E04 from General Services to Loans to relieve queue pressures.',
      'Loan Services is experiencing critical queue overload (18 waiting, expected wait: 42 mins). E04 is currently available, qualified with Advanced Loans certification, and has low workload.',
      'critical',
      'AI',
      e4Id,
      sLoansId,
      JSON.stringify({
        wait_before: 42,
        wait_after: 25,
        queue_before: 18,
        queue_after: 10
      }),
      'pending',
      new Date(Date.now() + 2 * 60 * 60 * 1000) // expires in 2 hours
    ]);

    // 16. Seed Customer Feedback (including complaints correlating to wait times)
    console.log('Seeding customer feedback...');
    const feedbackInsertQuery = `
      INSERT INTO feedback (customer_id, branch_id, service_id, employee_id, appointment_id, service_session_id, rating, categories, comment, sentiment)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10);
    `;

    // VNR Main Branch (b1Id) complaints correlating to waiting time
    await client.query(feedbackInsertQuery, [uCust1.rows[0].id, b1Id, sLoansId, e5Id, null, null, 2, ['waiting time', 'service quality'], 'Had to wait for almost 50 minutes just to ask about mortgage rates. Insufficient staff!', 'negative']);
    await client.query(feedbackInsertQuery, [uCust2.rows[0].id, b1Id, sLoansId, e6Id, null, null, 1, ['waiting time'], 'Terrible queue line. The branch is completely overloaded between 12 and 1 PM. Please fix this.', 'negative']);
    await client.query(feedbackInsertQuery, [uCust3.rows[0].id, b1Id, sKYCId, e1.rows[0].id, null, null, 3, ['waiting time', 'staff interaction'], 'The staff is nice but they are clearly overwhelmed. The line is very slow.', 'neutral']);
    
    // Positive feedbacks
    await client.query(feedbackInsertQuery, [uCust4.rows[0].id, b2Id, sAccountsId, e9.rows[0].id, null, null, 5, ['staff interaction', 'overall experience'], 'Very quick and supportive staff. Recommended!', 'positive']);
    await client.query(feedbackInsertQuery, [uCust5.rows[0].id, b3Id, sLoansId, e11.rows[0].id, null, null, 5, ['overall experience'], 'No crowd at all. Got my loan processed in 15 minutes.', 'positive']);

    // Seed 25 more feedbacks
    for (let i = 1; i <= 25; i++) {
      const isNegative = i % 3 === 0;
      const commentText = isNegative 
        ? 'The waiting time was quite long. Need more counters open.' 
        : 'Smooth transaction, friendly officer.';
      const ratingVal = isNegative ? (i % 2 === 0 ? 1 : 2) : (i % 2 === 0 ? 4 : 5);
      
      await client.query(feedbackInsertQuery, [
        customersList[i % customersList.length].rows[0].id,
        branchIds[i % branchIds.length],
        serviceIds[i % serviceIds.length],
        (1 + (i % 8)),
        null, null,
        ratingVal,
        isNegative ? ['waiting time'] : ['staff interaction'],
        commentText,
        isNegative ? 'negative' : 'positive'
      ]);
    }

    // 17. Seed Holidays
    console.log('Seeding holidays...');
    const holidayInsertQuery = `
      INSERT INTO holidays (name, date, type, expected_impact)
      VALUES ($1, $2, $3, $4);
    `;

    await client.query(holidayInsertQuery, ['Bank Employee Union Day', new Date(todayStr), 'special event', 'high']);
    await client.query(holidayInsertQuery, ['Independence Day', '2026-08-15', 'public holiday', 'critical']);
    await client.query(holidayInsertQuery, ['Annual Banking Audit', '2026-09-05', 'special event', 'moderate']);

    // 18. Seed Notifications
    console.log('Seeding initial notifications...');
    const notifyInsertQuery = `
      INSERT INTO notifications (recipient_id, notification_type, title, message, is_read)
      VALUES ($1, $2, $3, $4, $5);
    `;

    // Notify Manager
    await client.query(notifyInsertQuery, [uMgr1.rows[0].id, 'alert', 'Branch Overload Warning', 'VNR Main Branch is predicted to experience high queue load between 12:00 PM and 01:30 PM today.', false]);
    await client.query(notifyInsertQuery, [uMgr1.rows[0].id, 'recommendation', 'AI Staff Transfer Suggestion Available', 'Loan Services queue bottleneck detected. Staff transfer suggestion has been generated.', false]);
    
    // Notify Employee E04
    await client.query(notifyInsertQuery, [uEmp4.rows[0].id, 'system', 'Performance Update', 'Your weekly customer satisfaction rating hit 4.8! Keep it up.', false]);

    // Commit Transaction
    await client.query('COMMIT');
    console.log('Database seeded successfully!');
    process.exit(0);

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Failed to seed database:', error);
    process.exit(1);
  } finally {
    client.release();
  }
}

seedDatabase();
