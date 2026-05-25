import express from 'express';
import { Olt, Interface, Backup, AuditLog } from '../models/index.js';
import { authenticateToken, requireRole } from '../middleware/auth.js';
import { pollOlt } from '../services/poller/poller.js';
import { backupOltConfig } from '../services/ssh/backup.js';

const router = express.Router();

// Get all OLTs
router.get('/', authenticateToken, async (req, res) => {
  try {
    const olts = await Olt.findAll({ order: [['id', 'ASC']] });
    res.json({ success: true, olts });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Add OLT
router.post('/', authenticateToken, requireRole(['admin', 'engineer']), async (req, res) => {
  const { name, vendor, model, ip, port, username, password, snmpCommunity, snmpVersion, snmpPort, location, notes, portCount } = req.body;

  try {
    const newOlt = await Olt.create({
      name,
      vendor: vendor || 'Generic',
      model,
      ip,
      port: port ? parseInt(port) : 22,
      username,
      password,
      snmpCommunity: snmpCommunity || 'public',
      snmpVersion: snmpVersion || 'v2c',
      snmpPort: snmpPort ? parseInt(snmpPort) : 161,
      location,
      notes,
      portCount: portCount ? parseInt(portCount) : 8,
      status: 'offline'
    });

    await AuditLog.create({
      user: req.user.name,
      action: 'OLT Device Added',
      detail: `Added OLT: ${newOlt.name} (${newOlt.ip})`,
      ipAddress: req.ip
    });

    // Run initial poll asynchronously
    pollOlt(newOlt.id).catch(err => {
      console.error(`[Poller] Initial poll failed for newly added OLT ${newOlt.name}:`, err.message);
    });

    res.status(201).json({ success: true, olt: newOlt });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update OLT
router.put('/:id', authenticateToken, requireRole(['admin', 'engineer']), async (req, res) => {
  const { id } = req.params;
  const { name, vendor, model, ip, port, username, password, snmpCommunity, snmpVersion, snmpPort, location, notes, portCount } = req.body;

  try {
    const olt = await Olt.findByPk(id);
    if (!olt) {
      return res.status(404).json({ success: false, error: 'OLT not found' });
    }

    olt.name = name ?? olt.name;
    olt.vendor = vendor ?? olt.vendor;
    olt.model = model ?? olt.model;
    olt.ip = ip ?? olt.ip;
    olt.port = port ? parseInt(port) : olt.port;
    olt.username = username ?? olt.username;
    if (password) olt.password = password; // Set values calls encryption hook
    if (snmpCommunity) olt.snmpCommunity = snmpCommunity;
    olt.snmpVersion = snmpVersion ?? olt.snmpVersion;
    olt.snmpPort = snmpPort ? parseInt(snmpPort) : olt.snmpPort;
    olt.location = location ?? olt.location;
    olt.notes = notes ?? olt.notes;
    olt.portCount = portCount ? parseInt(portCount) : olt.portCount;

    await olt.save();

    await AuditLog.create({
      user: req.user.name,
      action: 'OLT Device Updated',
      detail: `Updated OLT details: ${olt.name} (${olt.ip})`,
      ipAddress: req.ip
    });

    // Run quick background poll to update status
    pollOlt(olt.id).catch(() => {});

    res.json({ success: true, olt });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Delete OLT
router.delete('/:id', authenticateToken, requireRole('admin'), async (req, res) => {
  const { id } = req.params;

  try {
    const olt = await Olt.findByPk(id);
    if (!olt) {
      return res.status(404).json({ success: false, error: 'OLT not found' });
    }

    await olt.destroy();

    await AuditLog.create({
      user: req.user.name,
      action: 'OLT Device Deleted',
      detail: `Deleted OLT: ${olt.name} (${olt.ip})`,
      ipAddress: req.ip
    });

    res.json({ success: true, message: 'OLT deleted successfully' });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Trigger Immediate Manual Poll
router.post('/:id/poll', authenticateToken, requireRole(['admin', 'engineer']), async (req, res) => {
  const { id } = req.params;

  try {
    console.log(`[Manual Poll] User ${req.user.email} triggered manual SNMP scan for OLT ID ${id}`);
    await pollOlt(id);
    res.json({ success: true, message: 'SNMP discovery scan completed successfully.' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Trigger Configuration Backup
router.post('/:id/backup', authenticateToken, requireRole(['admin', 'engineer']), async (req, res) => {
  const { id } = req.params;

  try {
    console.log(`[Backup Route] User ${req.user.email} triggered SSH config backup for OLT ID ${id}`);
    const backup = await backupOltConfig(id, req.user.name);
    res.json({ success: true, message: 'OLT configuration backup complete.', backup });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get OLT Configuration Backups
router.get('/:id/backups', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const backups = await Backup.findAll({
      where: { oltId: id },
      order: [['timestamp', 'DESC']]
    });
    res.json({ success: true, backups });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get OLT Interfaces
router.get('/:id/interfaces', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const interfaces = await Interface.findAll({
      where: { oltId: id },
      order: [['portNumber', 'ASC']]
    });
    res.json({ success: true, interfaces });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
