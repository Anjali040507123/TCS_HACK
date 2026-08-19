import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/db';
import { authenticateJWT, AuthenticatedRequest } from '../middleware/auth';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretbranchflowkey';

// User Login
router.post('/login', async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    const userRes = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = userRes.rows[0];

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!user.is_active) {
      return res.status(403).json({ error: 'User account is deactivated' });
    }

    const isMatch = bcrypt.compareSync(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Sign JWT
    const token = jwt.sign(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        branchId: user.branch_id
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        branchId: user.branch_id
      }
    });
  } catch (err) {
    next(err);
  }
});

// Demo login helper - quickly logins in standard roles
router.post('/demo-login', async (req, res, next) => {
  const { role } = req.body; // 'customer', 'employee', 'branch_manager', 'admin'
  
  if (!role) {
    return res.status(400).json({ error: 'Role is required for demo login' });
  }

  try {
    let email = 'admin@branchflow.com'; // Default admin
    
    if (role === 'customer') email = 'rohan@gmail.com';
    else if (role === 'employee') email = 'e04@branchflow.com'; // E04 is the primary demo employee
    else if (role === 'branch_manager') email = 'manager1@branchflow.com';

    const userRes = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = userRes.rows[0];

    if (!user) {
      return res.status(404).json({ error: `Demo user for role ${role} not found` });
    }

    const token = jwt.sign(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        branchId: user.branch_id
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        branchId: user.branch_id
      }
    });
  } catch (err) {
    next(err);
  }
});

// User Registration (mainly for customers)
router.post('/register', async (req, res, next) => {
  const { name, email, phone, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required' });
  }

  try {
    const checkUser = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (checkUser.rows.length > 0) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const hash = bcrypt.hashSync(password, 10);
    
    await pool.query('BEGIN');
    const userRes = await pool.query(
      `INSERT INTO users (name, email, phone, password_hash, role) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING id, name, email, role, branch_id`,
      [name, email, phone, hash, 'customer']
    );

    const newUser = userRes.rows[0];

    // Create customer profile
    await pool.query(
      `INSERT INTO customers (user_id, contact_information)
       VALUES ($1, $2)`,
      [newUser.id, JSON.stringify({ preferred_language: 'English', account_tier: 'Gold' })]
    );

    await pool.query('COMMIT');

    const token = jwt.sign(
      {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        branchId: newUser.branch_id
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      token,
      user: newUser
    });
  } catch (err) {
    await pool.query('ROLLBACK');
    next(err);
  }
});

// Profile Check
router.get('/me', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const userRes = await pool.query(
      `SELECT id, name, email, phone, role, branch_id, is_active, created_at 
       FROM users WHERE id = $1`,
      [req.user.id]
    );
    res.json(userRes.rows[0]);
  } catch (err) {
    next(err);
  }
});

// Update Profile Phone Number
router.put('/profile', authenticateJWT, async (req: AuthenticatedRequest, res, next) => {
  const { phone } = req.body;
  const userId = req.user?.id;

  if (!phone) {
    return res.status(400).json({ error: 'Phone number is required' });
  }

  try {
    const updateRes = await pool.query(
      `UPDATE users 
       SET phone = $1, updated_at = NOW() 
       WHERE id = $2 
       RETURNING id, name, email, phone, role, branch_id`,
      [phone, userId]
    );
    res.json(updateRes.rows[0]);
  } catch (err) {
    next(err);
  }
});

export default router;
