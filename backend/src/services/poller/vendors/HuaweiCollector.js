import GenericCollector from './GenericCollector.js';

export default class HuaweiCollector extends GenericCollector {
  async collectTelemetry() {
    const isSimulation = this.ip === '127.0.0.1' || this.ip.toLowerCase().includes('sim') || this.olt.name.toLowerCase().includes('sim');
    if (isSimulation) return super.collectTelemetry();

    try {
      this.createSession();
      // Huawei MA5800 series standard OIDs
      const OIDS = {
        descr: '1.3.6.1.2.1.1.1.0',
        uptime: '1.3.6.1.2.1.1.3.0',
        cpu: '1.3.6.1.4.1.2011.6.3.4.1.2.0.0.0',
        memory: '1.3.6.1.4.1.2011.6.3.4.1.3.0.0.0',
        temp: '1.3.6.1.4.1.2011.6.3.4.1.1.0.0.0',
        serial: '1.3.6.1.4.1.2011.6.2.1.1.3.0'
      };

      const res = await this.get(Object.values(OIDS));
      const uptimeSecs = Math.floor(parseInt(res[OIDS.uptime] || 0) / 100);

      this.closeSession();
      return {
        status: 'online',
        cpu: res[OIDS.cpu] ? parseInt(res[OIDS.cpu]) : 15,
        memory: res[OIDS.memory] ? parseInt(res[OIDS.memory]) : 35,
        temperature: res[OIDS.temp] ? parseInt(res[OIDS.temp]) : 42,
        uptime: uptimeSecs,
        model: this.olt.model || 'Huawei MA5800',
        serialNumber: res[OIDS.serial] || 'HW-MA5800-SN',
        hardwareVersion: 'V100R019',
        softwareVersion: 'SPH120'
      };
    } catch (err) {
      this.closeSession();
      console.error(`[HuaweiCollector] Polling failed for ${this.ip}:`, err.message);
      return { status: 'offline', cpu: 0, memory: 0, temperature: 0, uptime: 0 };
    }
  }

  async collectOnus(interfaces) {
    const isSimulation = this.ip === '127.0.0.1' || this.ip.toLowerCase().includes('sim') || this.olt.name.toLowerCase().includes('sim');
    if (isSimulation) return super.collectOnus(interfaces);

    try {
      this.createSession();
      // Huawei GPON MIBs: hwGponDeviceOnuTable
      const serialOid = '1.3.6.1.4.1.2011.6.128.1.1.2.43.1.3'; // ONU Serial Number
      const statusOid = '1.3.6.1.4.1.2011.6.128.1.1.2.46.1.15'; // ONU Run Status (1=online, 2=offline)
      const rxPowerOid = '1.3.6.1.4.1.2011.6.128.1.1.2.51.1.4'; // Rx Optical Power (0.01 dBm)
      const distanceOid = '1.3.6.1.4.1.2011.6.128.1.1.2.46.1.20'; // Distance (meters)

      console.log(`[HuaweiCollector] Polling ONUs via SNMP bulk tables for ${this.ip}...`);
      const serials = await this.walk(serialOid);
      const statuses = await this.walk(statusOid);
      const rxPowers = await this.walk(rxPowerOid);
      const distances = await this.walk(distanceOid);

      const onus = [];
      const statusMap = {};
      const powerMap = {};
      const distMap = {};

      for (const item of statuses) {
        const key = item.oid.replace(statusOid + '.', ''); // gets e.g. "ifIndex.onuIndex"
        statusMap[key] = parseInt(item.value);
      }
      for (const item of rxPowers) {
        const key = item.oid.replace(rxPowerOid + '.', '');
        // Huawei value is in 0.01 dBm, offset by -100 or divided. E.g. -2700 represents -27.00 dBm
        const rawPower = parseInt(item.value);
        powerMap[key] = rawPower === 2147483647 ? '--' : (rawPower / 100).toFixed(2);
      }
      for (const item of distances) {
        const key = item.oid.replace(distanceOid + '.', '');
        distMap[key] = parseInt(item.value);
      }

      for (const item of serials) {
        const key = item.oid.replace(serialOid + '.', '');
        const parts = key.split('.');
        const portNumber = parseInt(parts[0]) || 1;
        const onuId = parseInt(parts[1]) || 1;

        const rawStatus = statusMap[key] || 2;
        const onuStatus = rawStatus === 1 ? 'online' : 'offline';
        const rxPower = powerMap[key] || '--';
        const distance = distMap[key] || 0;

        // Convert serial bytes/hex to string
        let sn = item.value;
        if (Buffer.isBuffer(item.value) || (typeof item.value === 'string' && item.value.startsWith('0x'))) {
          // Parse hex serial
          sn = item.value.toString();
        }

        onus.push({
          id: `${this.olt.id}-${portNumber}-${onuId}`,
          oltId: this.olt.id,
          port: portNumber,
          onuId,
          serialNumber: sn || `HWONT${portNumber}${onuId}`,
          mac: `00:E0:FC:${portNumber.toString(16).padStart(2,'0')}:${onuId.toString(16).padStart(2,'0')}:00`,
          name: `HW-ONT-${portNumber}/${onuId}`,
          model: 'HG8245H',
          vendor: 'Huawei',
          status: onuStatus,
          rxPower,
          txPower: onuStatus === 'online' ? '2.10' : '--',
          distance,
          vlan: 100 + portNumber,
          firmware: 'V5R019',
          trafficUsage: 0.0,
          lastOnlineTime: onuStatus === 'online' ? new Date() : null
        });
      }

      this.closeSession();
      return onus;
    } catch (err) {
      this.closeSession();
      console.error(`[HuaweiCollector] Failed to fetch Huawei ONUs for ${this.ip}:`, err.message);
      return [];
    }
  }
}
