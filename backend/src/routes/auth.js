import express from 'express';
import jwt from 'jsonwebtoken';
import { User, AuditLog } from '../models/index.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_for_olt_manager_pro_2026';

// login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ where: { email } });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }

    if (user.status !== 'active') {
      return res.status(403).json({ success: false, error: 'Account is deactivated' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '8h' }
    );

    // Update login timestamp
    user.lastLogin = new Date();
    await user.save();

    await AuditLog.create({
      user: user.name,
      action: 'User Login',
      detail: `User ${user.email} successfully logged in. Session valid for 8 hours.`,
      ipAddress: req.ip
    });

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// register
router.post('/register', authenticateToken, requireRole('admin'), async (req, res) => {
  const { name, email, password, role } = req.body;

  try {
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ success: false, error: 'Email already registered' });
    }

    const newUser = await User.create({
      name,
      email,
      password,
      role: role || 'viewer',
      status: 'active'
    });

    await AuditLog.create({
      user: req.user.name,
      action: 'User Registered',
      detail: `Created user ${newUser.email} with role ${newUser.role}`,
      ipAddress: req.ip
    });

    res.status(201).json({
      success: true,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role
      }
    });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// me
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    res.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// list users
router.get('/users', authenticateToken, requireRole(['admin', 'engineer']), async (req, res) => {
  try {
    const users = await User.findAll({
      attributes: ['id', 'name', 'email', 'role', 'status', 'lastLogin', 'createdAt']
    });
    res.json({ success: true, users });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// delete user
router.delete('/users/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const { id } = req.params;

  try {
    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    if (user.id === req.user.id) {
      return res.status(400).json({ success: false, error: 'You cannot delete your own account' });
    }

    await user.destroy();

    await AuditLog.create({
      user: req.user.name,
      action: 'User Deleted',
      detail: `Deleted user account: ${user.email}`,
      ipAddress: req.ip
    });

    res.json({ success: true, message: 'User deleted successfully' });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
