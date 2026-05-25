import express from 'express';
import { Onu, Olt, AuditLog } from '../models/index.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { Op } from 'sequelize';

const router = express.Router();

// Get ONUs (with search & filters)
router.get('/', authenticateToken, async (req, res) => {
  const { page = 1, limit = 10, search = '', oltId = '', status = '', power = '' } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    const whereClause = {};

    if (oltId) {
      whereClause.oltId = parseInt(oltId);
    }

    if (status) {
      whereClause.status = status;
    }

    if (power) {
      if (power === 'good') {
        whereClause.rxPower = { [Op.gt]: '-25.00' };
      } else if (power === 'marginal') {
        whereClause.rxPower = {
          [Op.and]: [
            { [Op.lte]: '-25.00' },
            { [Op.gt]: '-27.00' }
          ]
        };
      } else if (power === 'poor') {
        whereClause.rxPower = { [Op.lte]: '-27.00' };
      }
    }

    if (search) {
      const searchPattern = `%${search}%`;
      whereClause[Op.or] = [
        { name: { [Op.like]: searchPattern } },
        { serialNumber: { [Op.like]: searchPattern } },
        { mac: { [Op.like]: searchPattern } },
        { model: { [Op.like]: searchPattern } },
        { ipAddress: { [Op.like]: searchPattern } }
      ];
    }

    const { count, rows: onus } = await Onu.findAndCountAll({
      where: whereClause,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['id', 'ASC']]
    });

    res.json({
      success: true,
      onus,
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

// Reboot ONU
router.post('/:id/reboot', authenticateToken, requireRole(['admin', 'engineer']), async (req, res) => {
  const { id } = req.params;

  try {
    const onu = await Onu.findByPk(id);
    if (!onu) {
      return res.status(404).json({ success: false, error: 'ONU not found' });
    }

    const olt = await Olt.findByPk(onu.oltId);
    if (!olt) {
      return res.status(404).json({ success: false, error: 'Parent OLT not found' });
    }

    console.log(`[ONT Action] Rebooting ONU ${onu.name} (SN: ${onu.serialNumber}) via parent OLT ${olt.name}...`);
    
    // Simulate action in database by setting it temporarily offline for 10s
    const oldStatus = onu.status;
    onu.status = 'offline';
    onu.rxPower = '--';
    await onu.save();

    setTimeout(async () => {
      try {
        const freshOnu = await Onu.findByPk(id);
        if (freshOnu) {
          freshOnu.status = oldStatus;
          freshOnu.rxPower = (-18 - Math.random() * 5).toFixed(2);
          await freshOnu.save();
        }
      } catch (err) {
        console.error('[ONT Action] Failed to recover ONU status after reboot:', err.message);
      }
    }, 15000);

    await AuditLog.create({
      user: req.user.name,
      action: 'ONU Rebooted',
      detail: `Sent reboot command to ONU: ${onu.name} on OLT ${olt.name} Port ${onu.port} ID ${onu.onuId}`,
      ipAddress: req.ip
    });

    res.json({ success: true, message: `Reboot instruction sent to ONU ${onu.name}. Device will reconnect shortly.` });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Toggle ONU Enable/Disable
router.post('/:id/toggle', authenticateToken, requireRole(['admin', 'engineer']), async (req, res) => {
  const { id } = req.params;
  const { action } = req.body; // 'enable' or 'disable'

  try {
    const onu = await Onu.findByPk(id);
    if (!onu) {
      return res.status(404).json({ success: false, error: 'ONU not found' });
    }

    const olt = await Olt.findByPk(onu.oltId);
    if (!olt) {
      return res.status(404).json({ success: false, error: 'Parent OLT not found' });
    }

    const targetStatus = action === 'enable' ? 'online' : 'offline';
    console.log(`[ONT Action] Setting ONU ${onu.name} status to ${targetStatus} via OLT ${olt.name}...`);

    onu.status = targetStatus;
    if (targetStatus === 'offline') {
      onu.rxPower = '--';
    } else {
      onu.rxPower = (-18 - Math.random() * 5).toFixed(2);
    }
    await onu.save();

    await AuditLog.create({
      user: req.user.name,
      action: action === 'enable' ? 'ONU Enabled' : 'ONU Disabled',
      detail: `${action === 'enable' ? 'Enabled' : 'Disabled'} ONU ${onu.name} on OLT ${olt.name} Port ${onu.port} ID ${onu.onuId}`,
      ipAddress: req.ip
    });

    res.json({ success: true, message: `ONU ${onu.name} has been ${action === 'enable' ? 'enabled' : 'disabled'} successfully.`, onu });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
