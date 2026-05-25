import { Olt, Onu, Interface, Alarm, TelemetryHistory, AuditLog } from '../../models/index.js';
import { getCollectorForOlt } from './vendors/index.js';
import { broadcastToAll } from '../ws.js';
import { raiseNotification } from '../alerts.js';

let pollingTimer = null;
let isPolling = false;

// Poll a single OLT by instance
async function pollOltInstance(olt) {
  const start = Date.now();
  console.log(`[Poller] Starting poll for OLT ${olt.name} (${olt.ip})...`);
  
  const collector = getCollectorForOlt(olt);
  
  // 1. Check TCP Port latency connectivity (ping equivalent)
  const pingResult = await collector.ping();
  
  if (!pingResult.online) {
    console.warn(`[Poller] OLT ${olt.name} (${olt.ip}) is offline.`);
    
    // Update status in db
    olt.status = 'offline';
    olt.cpu = 0;
    olt.memory = 0;
    olt.temperature = 0;
    await olt.save();

    // Raise DEVICE_OFFLINE alarm if not already active
    const existingAlarm = await Alarm.findOne({
      where: { oltId: olt.id, alarmType: 'DEVICE_OFFLINE', status: 'active' }
    });
    
    if (!existingAlarm) {
      const alarm = await Alarm.create({
        oltId: olt.id,
        oltName: olt.name,
        oltIp: olt.ip,
        alarmType: 'DEVICE_OFFLINE',
        description: `OLT device ${olt.name} is unreachable at ${olt.ip}`,
        severity: 'critical',
        status: 'active'
      });
      await raiseNotification(alarm);
    }
    
    // Log to TelemetryHistory
    await TelemetryHistory.create({
      oltId: olt.id,
      cpu: 0,
      memory: 0,
      temperature: 0,
      latency: 999,
      packetLoss: 100.0,
      onlineOnus: 0,
      totalOnus: 0,
      rxTrafficMbps: 0,
      txTrafficMbps: 0
    });

    broadcastToAll({
      type: 'olt_metrics_updated',
      data: {
        oltId: olt.id,
        status: 'offline',
        cpu: 0,
        memory: 0,
        temperature: 0,
        latency: 999,
        onlineOnus: 0,
        totalOnus: 0
      }
    });
    
    return;
  }

  // OLT is online! Clear DEVICE_OFFLINE alarm if active
  const offlineAlarm = await Alarm.findOne({
    where: { oltId: olt.id, alarmType: 'DEVICE_OFFLINE', status: 'active' }
  });
  
  if (offlineAlarm) {
    offlineAlarm.status = 'cleared';
    offlineAlarm.resolvedAt = new Date();
    await offlineAlarm.save();
    broadcastToAll({ type: 'alarm_resolved', data: offlineAlarm });
  }

  try {
    // 2. Fetch system telemetry
    const tele = await collector.collectTelemetry();
    
    olt.status = tele.status || 'online';
    olt.cpu = tele.cpu || 0;
    olt.memory = tele.memory || 0;
    olt.temperature = tele.temperature || 0;
    olt.uptime = tele.uptime || 0;
    if (tele.model) olt.model = tele.model;
    olt.lastPolledAt = new Date();

    // Check CPU/Temp Thresholds
    if (olt.cpu > 85) {
      const existing = await Alarm.findOne({ where: { oltId: olt.id, alarmType: 'HIGH_CPU', status: 'active' } });
      if (!existing) {
        const alarm = await Alarm.create({
          oltId: olt.id,
          oltName: olt.name,
          oltIp: olt.ip,
          alarmType: 'HIGH_CPU',
          description: `OLT CPU usage is high: ${olt.cpu}%`,
          severity: 'major',
          status: 'active'
        });
        await raiseNotification(alarm);
      }
    } else {
      await Alarm.update({ status: 'cleared', resolvedAt: new Date() }, { where: { oltId: olt.id, alarmType: 'HIGH_CPU', status: 'active' } });
    }

    if (olt.temperature > 75) {
      const existing = await Alarm.findOne({ where: { oltId: olt.id, alarmType: 'HIGH_TEMP', status: 'active' } });
      if (!existing) {
        const alarm = await Alarm.create({
          oltId: olt.id,
          oltName: olt.name,
          oltIp: olt.ip,
          alarmType: 'HIGH_TEMP',
          description: `OLT temperature is critical: ${olt.temperature}°C`,
          severity: 'major',
          status: 'active'
        });
        await raiseNotification(alarm);
      }
    } else {
      await Alarm.update({ status: 'cleared', resolvedAt: new Date() }, { where: { oltId: olt.id, alarmType: 'HIGH_TEMP', status: 'active' } });
    }

    // 3. Fetch interfaces
    const interfaces = await collector.collectInterfaces();
    let totalRx = 0;
    let totalTx = 0;

    for (const intf of interfaces) {
      totalRx += intf.rxMbps || 0;
      totalTx += intf.txMbps || 0;

      await Interface.upsert({
        id: `${olt.id}-${intf.portNumber}`,
        oltId: olt.id,
        portNumber: intf.portNumber,
        name: intf.name,
        status: intf.status,
        adminStatus: intf.adminStatus,
        operStatus: intf.operStatus,
        onuCount: intf.onuCount,
        rxPower: intf.rxPower,
        txPower: intf.txPower,
        rxMbps: intf.rxMbps,
        txMbps: intf.txMbps,
        errorCount: intf.errorCount,
        crcErrors: intf.crcErrors,
        lastPolledAt: new Date()
      });
    }

    // 4. Fetch ONUs
    const onus = await collector.collectOnus(interfaces);
    let onlineOnuCount = 0;

    // Fetch previously registered ONUs to verify if any went offline
    const previousOnus = await Onu.findAll({ where: { oltId: olt.id } });
    const prevMap = new Map(previousOnus.map(o => [o.serialNumber, o.status]));

    for (const onu of onus) {
      if (onu.status === 'online' || onu.status === 'warning') {
        onlineOnuCount++;
      }

      // Check if this ONU has transitioned to offline
      const prevStatus = prevMap.get(onu.serialNumber);
      if (prevStatus && prevStatus === 'online' && onu.status === 'offline') {
        // Raise ONU Offline alarm
        const alarm = await Alarm.create({
          oltId: olt.id,
          oltName: olt.name,
          oltIp: olt.ip,
          port: onu.port,
          onuSn: onu.serialNumber,
          onuName: onu.name,
          alarmType: 'ONU_OFFLINE',
          description: `ONU ${onu.name} (SN: ${onu.serialNumber}) went offline on Port ${onu.port}`,
          severity: 'major',
          status: 'active'
        });
        await raiseNotification(alarm);
      }

      // Check optical power threshold
      const rxPowerVal = parseFloat(onu.rxPower);
      if (onu.status === 'online' && !isNaN(rxPowerVal) && rxPowerVal < -27) {
        onu.status = 'warning';
        // Raise weak signal warning
        const existing = await Alarm.findOne({
          where: { oltId: olt.id, onuSn: onu.serialNumber, alarmType: 'LOW_RX_POWER', status: 'active' }
        });
        if (!existing) {
          const alarm = await Alarm.create({
            oltId: olt.id,
            oltName: olt.name,
            oltIp: olt.ip,
            port: onu.port,
            onuSn: onu.serialNumber,
            onuName: onu.name,
            alarmType: 'LOW_RX_POWER',
            description: `ONU ${onu.name} low RX power: ${onu.rxPower} dBm`,
            severity: 'minor',
            status: 'active'
          });
          await raiseNotification(alarm);
        }
      } else if (!isNaN(rxPowerVal) && rxPowerVal >= -27) {
        // Clear weak power warning if resolved
        await Alarm.update({ status: 'cleared', resolvedAt: new Date() }, { 
          where: { oltId: olt.id, onuSn: onu.serialNumber, alarmType: 'LOW_RX_POWER', status: 'active' } 
        });
      }

      await Onu.upsert({
        id: onu.id,
        oltId: onu.oltId,
        port: onu.port,
        onuId: onu.onuId,
        serialNumber: onu.serialNumber,
        mac: onu.mac,
        name: onu.name,
        model: onu.model,
        status: onu.status,
        rxPower: onu.rxPower,
        txPower: onu.txPower,
        distance: onu.distance,
        ipAddress: onu.ipAddress,
        vlan: onu.vlan,
        firmware: onu.firmware,
        vendor: onu.vendor,
        trafficUsage: onu.trafficUsage,
        lastOnlineTime: onu.status === 'online' ? new Date() : onu.lastOnlineTime,
        lastPolledAt: new Date()
      });
    }

    olt.onuCount = onus.length;
    await olt.save();

    // 5. Save to TelemetryHistory
    await TelemetryHistory.create({
      oltId: olt.id,
      cpu: olt.cpu,
      memory: olt.memory,
      temperature: olt.temperature,
      latency: pingResult.latency,
      packetLoss: pingResult.packetLoss,
      onlineOnus: onlineOnuCount,
      totalOnus: onus.length,
      rxTrafficMbps: totalRx,
      txTrafficMbps: totalTx
    });

    console.log(`[Poller] Completed poll for OLT ${olt.name}. Took ${Date.now() - start}ms.`);
    
    // 6. Broadcast updated telemetry to frontend
    broadcastToAll({
      type: 'olt_metrics_updated',
      data: {
        oltId: olt.id,
        status: olt.status,
        cpu: olt.cpu,
        memory: olt.memory,
        temperature: olt.temperature,
        latency: pingResult.latency,
        onlineOnus: onlineOnuCount,
        totalOnus: onus.length
      }
    });

  } catch (err) {
    console.error(`[Poller] Telemetry analysis failed for OLT ${olt.name}:`, err.message);
  }
}

// Main scheduler polling loop
async function pollLoop() {
  if (isPolling) return;
  isPolling = true;

  try {
    const olts = await Olt.findAll();
    console.log(`[Poller] Initiating batch poll over ${olts.length} configured devices.`);

    // Run sequentially to not overload SQLite file access or sockets
    for (const olt of olts) {
      try {
        await pollOltInstance(olt);
      } catch (err) {
        console.error(`[Poller] Critical error polling OLT ${olt.name}:`, err.message);
      }
    }
  } catch (err) {
    console.error('[Poller] Poller main loop query failed:', err.message);
  } finally {
    isPolling = false;
  }
}

// API Trigger: poll a specific OLT immediately
export async function pollOlt(oltId) {
  const olt = await Olt.findByPk(oltId);
  if (!olt) throw new Error('OLT Device not found');
  await pollOltInstance(olt);
}

// Launch the background daemon
export function startPoller(intervalSeconds = 60) {
  if (pollingTimer) clearInterval(pollingTimer);
  console.log(`[Poller] Launching SNMP Poller engine. Interval: ${intervalSeconds}s.`);
  
  // Run immediately
  pollLoop();
  
  // Schedule
  pollingTimer = setInterval(pollLoop, intervalSeconds * 1000);
}

export function stopPoller() {
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
    console.log('[Poller] SNMP Poller engine stopped.');
  }
}
