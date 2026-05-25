import express from 'express';
import { Olt, Onu, Interface, Alarm, TelemetryHistory } from '../models/index.js';
import { authenticateToken } from '../middleware/auth.js';
import { Op } from 'sequelize';

const router = express.Router();

// Get Dashboard Aggregated Stats
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const totalOlts = await Olt.count();
    const onlineOlts = await Olt.count({ where: { status: 'online' } });
    const offlineOlts = await Olt.count({ where: { status: 'offline' } });

    const totalPonPorts = await Interface.count();

    const totalOnus = await Onu.count();
    const onlineOnus = await Onu.count({ where: { status: 'online' } });
    const offlineOnus = await Onu.count({ where: { status: 'offline' } });
    const warningOnus = await Onu.count({ where: { status: 'warning' } });

    // Active Alarms count
    const criticalAlarms = await Alarm.count({ where: { severity: 'critical', status: 'active' } });
    const majorAlarms = await Alarm.count({ where: { severity: 'major', status: 'active' } });
    const minorAlarms = await Alarm.count({ where: { severity: 'minor', status: 'active' } });
    const warningAlarms = await Alarm.count({ where: { severity: 'warning', status: 'active' } });
    const totalActiveAlarms = criticalAlarms + majorAlarms + minorAlarms + warningAlarms;

    // Averages from online OLTs
    const onlineOltList = await Olt.findAll({ where: { status: 'online' } });
    let avgCpu = 0;
    let avgMem = 0;
    let avgTemp = 0;
    if (onlineOltList.length > 0) {
      const sumCpu = onlineOltList.reduce((sum, o) => sum + o.cpu, 0);
      const sumMem = onlineOltList.reduce((sum, o) => sum + o.memory, 0);
      const sumTemp = onlineOltList.reduce((sum, o) => sum + o.temperature, 0);
      avgCpu = Math.round(sumCpu / onlineOltList.length);
      avgMem = Math.round(sumMem / onlineOltList.length);
      avgTemp = Math.round(sumTemp / onlineOltList.length);
    }

    // Traffic bandwidth totals
    const interfaces = await Interface.findAll({ where: { status: 'up' } });
    const totalRxMbps = interfaces.reduce((sum, i) => sum + (i.rxMbps || 0), 0);
    const totalTxMbps = interfaces.reduce((sum, i) => sum + (i.txMbps || 0), 0);

    // Active alarms log snippet
    const recentAlarms = await Alarm.findAll({
      where: { status: { [Op.or]: ['active', 'acknowledged'] } },
      limit: 10,
      order: [['time', 'DESC']]
    });

    res.json({
      success: true,
      stats: {
        totalOlts,
        onlineOlts,
        offlineOlts,
        totalPonPorts,
        totalOnus,
        onlineOnus,
        offlineOnus,
        warningOnus,
        avgCpu,
        avgMemory: avgMem,
        avgTemperature: avgTemp,
        totalTrafficRx: totalRxMbps,
        totalTrafficTx: totalTxMbps,
        alarms: {
          totalActive: totalActiveAlarms,
          critical: criticalAlarms,
          major: majorAlarms,
          minor: minorAlarms,
          warning: warningAlarms
        },
        recentAlarms
      }
    });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get Historical Charts Data
router.get('/charts', authenticateToken, async (req, res) => {
  const { range = '24h' } = req.query; // 1h, 24h, 7d, 30d

  try {
    let limit = 24;
    let sampleTime = 3600 * 1000; // 1 hour steps
    
    if (range === '1h') {
      limit = 12;
      sampleTime = 300 * 1000; // 5 minute steps
    } else if (range === '7d') {
      limit = 7;
      sampleTime = 24 * 3600 * 1000; // 1 day steps
    } else if (range === '30d') {
      limit = 30;
      sampleTime = 24 * 3600 * 1000; // 1 day steps
    }

    const history = await TelemetryHistory.findAll({
      limit: limit,
      order: [['timestamp', 'DESC']]
    });

    // If database is brand new and has no history yet, generate high-fidelity mock data points
    let dataPoints = [];
    if (history.length === 0) {
      const now = Date.now();
      for (let i = 0; i < limit; i++) {
        const pointTime = new Date(now - (limit - 1 - i) * sampleTime);
        dataPoints.push({
          time: pointTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          date: pointTime.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          cpu: Math.floor(20 + Math.random() * 30),
          memory: Math.floor(40 + Math.random() * 20),
          temperature: Math.floor(35 + Math.random() * 15),
          trafficRx: Math.floor(800 + Math.random() * 400),
          trafficTx: Math.floor(1200 + Math.random() * 600),
          onlineOnus: Math.floor(450 + Math.random() * 50),
          totalOnus: 500,
          latency: Math.floor(2 + Math.random() * 8)
        });
      }
    } else {
      // Map existing DB data sorted ascending
      dataPoints = history.reverse().map(h => {
        const dateObj = new Date(h.timestamp);
        return {
          time: dateObj.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          date: dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          cpu: h.cpu,
          memory: h.memory,
          temperature: h.temperature,
          trafficRx: h.rxTrafficMbps,
          trafficTx: h.txTrafficMbps,
          onlineOnus: h.onlineOnus,
          totalOnus: h.totalOnus,
          latency: h.latency
        };
      });
    }

    res.json({ success: true, data: dataPoints });

  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
