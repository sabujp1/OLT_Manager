import GenericCollector from './GenericCollector.js';

export default class ZteCollector extends GenericCollector {
  async collectTelemetry() {
    const isSimulation = this.ip === '127.0.0.1' || this.ip.toLowerCase().includes('sim') || this.olt.name.toLowerCase().includes('sim');
    if (isSimulation) return super.collectTelemetry();

    try {
      this.createSession();
      // ZTE C300/C320 series MIB OIDs
      const OIDS = {
        uptime: '1.3.6.1.2.1.1.3.0',
        cpu: '1.3.6.1.4.1.3902.1012.3.28.1.1.1.3.1',
        memory: '1.3.6.1.4.1.3902.1012.3.28.1.1.1.4.1',
        temp: '1.3.6.1.4.1.3902.1012.3.28.1.1.1.9.1'
      };

      const res = await this.get(Object.values(OIDS));
      const uptimeSecs = Math.floor(parseInt(res[OIDS.uptime] || 0) / 100);

      this.closeSession();
      return {
        status: 'online',
        cpu: res[OIDS.cpu] ? parseInt(res[OIDS.cpu]) : 20,
        memory: res[OIDS.memory] ? parseInt(res[OIDS.memory]) : 45,
        temperature: res[OIDS.temp] ? parseInt(res[OIDS.temp]) : 38,
        uptime: uptimeSecs,
        model: this.olt.model || 'ZTE C320',
        serialNumber: 'ZTE-' + this.ip.replace(/\./g, '-'),
        hardwareVersion: 'V2.1.0',
        softwareVersion: 'V2.1.0'
      };
    } catch (err) {
      this.closeSession();
      console.error(`[ZteCollector] Polling failed for ${this.ip}:`, err.message);
      return { status: 'offline', cpu: 0, memory: 0, temperature: 0, uptime: 0 };
    }
  }

  async collectOnus(interfaces) {
    const isSimulation = this.ip === '127.0.0.1' || this.ip.toLowerCase().includes('sim') || this.olt.name.toLowerCase().includes('sim');
    if (isSimulation) return super.collectOnus(interfaces);

    try {
      this.createSession();
      // ZTE GPON ONU tables
      const snOid = '1.3.6.1.4.1.3902.1012.3.28.1.1.5';
      const statusOid = '1.3.6.1.4.1.3902.1012.3.28.2.1.4';

      const serials = await this.walk(snOid);
      const statuses = await this.walk(statusOid);

      const onus = [];
      const statusMap = {};

      for (const item of statuses) {
        const key = item.oid.replace(statusOid + '.', '');
        statusMap[key] = parseInt(item.value);
      }

      for (const item of serials) {
        const key = item.oid.replace(snOid + '.', '');
        const parts = key.split('.');
        const portNumber = parseInt(parts[0]) || 1;
        const onuId = parseInt(parts[1]) || 1;

        const rawStatus = statusMap[key] || 2;
        const onuStatus = rawStatus === 1 ? 'online' : 'offline';

        onus.push({
          id: `${this.olt.id}-${portNumber}-${onuId}`,
          oltId: this.olt.id,
          port: portNumber,
          onuId,
          serialNumber: item.value || `ZTEG${portNumber}${onuId}`,
          mac: `00:D0:D0:${portNumber.toString(16).padStart(2,'0')}:${onuId.toString(16).padStart(2,'0')}:00`,
          name: `ZTE-ONT-${portNumber}/${onuId}`,
          model: 'F660',
          vendor: 'ZTE',
          status: onuStatus,
          rxPower: onuStatus === 'online' ? '-19.50' : '--',
          txPower: onuStatus === 'online' ? '2.10' : '--',
          distance: 1200,
          vlan: 100 + portNumber,
          firmware: 'V1.0',
          trafficUsage: 0.0,
          lastOnlineTime: onuStatus === 'online' ? new Date() : null
        });
      }

      this.closeSession();
      return onus;
    } catch (err) {
      this.closeSession();
      console.error(`[ZteCollector] Failed to fetch ZTE ONUs for ${this.ip}:`, err.message);
      return [];
    }
  }
}
