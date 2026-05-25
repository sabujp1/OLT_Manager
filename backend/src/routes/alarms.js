import express from 'express';
import { Alarm, AuditLog } from '../models/index.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { Op } from 'sequelize';
import { broadcastToAll } from '../services/ws.js';

const router = express.Router();

// Get alarms (paginated & filtered)
router.get('/', authenticateToken, async (req, res) => {
  const { page = 1, limit = 10, severity = '', status = '', search = '' } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    const whereClause = {};

    if (severity) {
      whereClause.severity = severity;
    }

    if (status) {
      whereClause.status = status;
    }

    if (search) {
      const searchPattern = `%${search}%`;
      whereClause[Op.or] = [
        { oltName: { [Op.like]: searchPattern } },
        { oltIp: { [Op.like]: searchPattern } },
        { alarmType: { [Op.like]: searchPattern } },
        { description: { [Op.like]: searchPattern } },
        { onuSn: { [Op.like]: searchPattern } },
        { onuName: { [Op.like]: searchPattern } }
      ];
    }

    const { count, rows: alarms } = await Alarm.findAndCountAll({
      where: whereClause,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['time', 'DESC']]
    });

    res.json({
      success: true,
      alarms,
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

// Acknowledge Alarm
router.post('/:id/acknowledge', authenticateToken, requireRole(['admin', 'engineer']), async (req, res) => {
  const { id } = req.params;

  try {
    const alarm = await Alarm.findByPk(id);
    if (!alarm) {
      return res.status(404).json({ success: false, error: 'Alarm not found' });
    }

    if (alarm.status !== 'active') {
      return res.status(400).json({ success: false, error: 'Alarm is already acknowledged or cleared' });
    }

    alarm.status = 'acknowledged';
    alarm.acknowledgedBy = req.user.name;
    alarm.acknowledgedAt = new Date();
    await alarm.save();

    await AuditLog.create({
      user: req.user.name,
      action: 'Alarm Acknowledged',
      detail: `Acknowledged ${alarm.severity.toUpperCase()} alarm (${alarm.alarmType}) on OLT ${alarm.oltName}`,
      ipAddress: req.ip
    });

    // Notify clients
    broadcastToAll({ type: 'alarm_updated', data: alarm });

    res.json({ success: true, message: 'Alarm acknowledged successfully', alarm });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Clear Alarm
router.post('/:id/clear', authenticateToken, requireRole(['admin', 'engineer']), async (req, res) => {
  const { id } = req.params;

  try {
    const alarm = await Alarm.findByPk(id);
    if (!alarm) {
      return res.status(404).json({ success: false, error: 'Alarm not found' });
    }

    if (alarm.status === 'cleared') {
      return res.status(400).json({ success: false, error: 'Alarm is already cleared' });
    }

    alarm.status = 'cleared';
    alarm.resolvedAt = new Date();
    await alarm.save();

    await AuditLog.create({
      user: req.user.name,
      action: 'Alarm Cleared',
      detail: `Cleared alarm (${alarm.alarmType}) on OLT ${alarm.oltName}`,
      ipAddress: req.ip
    });

    // Notify clients
    broadcastToAll({ type: 'alarm_resolved', data: alarm });

    res.json({ success: true, message: 'Alarm cleared successfully', alarm });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
