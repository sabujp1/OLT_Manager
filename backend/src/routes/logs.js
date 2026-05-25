import express from 'express';
import { AuditLog } from '../models/index.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { Op } from 'sequelize';

const router = express.Router();

// Get Audit Logs (paginated & searched)
router.get('/', authenticateToken, requireRole(['admin', 'engineer']), async (req, res) => {
  const { page = 1, limit = 10, search = '' } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    const whereClause = {};

    if (search) {
      const searchPattern = `%${search}%`;
      whereClause[Op.or] = [
        { user: { [Op.like]: searchPattern } },
        { action: { [Op.like]: searchPattern } },
        { detail: { [Op.like]: searchPattern } },
        { ipAddress: { [Op.like]: searchPattern } }
      ];
    }

    const { count, rows: logs } = await AuditLog.findAndCountAll({
      where: whereClause,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['timestamp', 'DESC']]
    });

    res.json({
      success: true,
      logs,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / limit)
      }
    });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
