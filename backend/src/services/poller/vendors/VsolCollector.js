import GenericCollector from './GenericCollector.js';

export default class VsolCollector extends GenericCollector {
  async collectTelemetry() {
    const isSimulation = this.ip === '127.0.0.1' || this.ip.toLowerCase().includes('sim') || this.olt.name.toLowerCase().includes('sim');
    if (isSimulation) return super.collectTelemetry();

    try {
      this.createSession();
      const OIDS = {
        uptime: '1.3.6.1.2.1.1.3.0',
        cpu: '1.3.6.1.4.1.37949.2.1.2.2.0',
        memory: '1.3.6.1.4.1.37949.2.1.2.3.0',
        temp: '1.3.6.1.4.1.37949.2.1.2.10.0',
        serial: '1.3.6.1.4.1.37949.2.1.1.1.0'
      };

      const res = await this.get(Object.values(OIDS));
      const uptimeSecs = Math.floor(parseInt(res[OIDS.uptime] || 0) / 100);

      this.closeSession();
      return {
        status: 'online',
        cpu: res[OIDS.cpu] ? parseInt(res[OIDS.cpu]) : 18,
        memory: res[OIDS.memory] ? parseInt(res[OIDS.memory]) : 38,
        temperature: res[OIDS.temp] ? parseInt(res[OIDS.temp]) : 34,
        uptime: uptimeSecs,
        model: this.olt.model || 'VSOL V2801G',
        serialNumber: res[OIDS.serial] || 'VSL-V2801G-SN',
        hardwareVersion: 'V1.0',
        softwareVersion: 'V2.03'
      };
    } catch (err) {
      this.closeSession();
      console.error(`[VsolCollector] Polling failed for ${this.ip}:`, err.message);
      return { status: 'offline', cpu: 0, memory: 0, temperature: 0, uptime: 0 };
    }
  }

  async collectOnus(interfaces) {
    return super.collectOnus(interfaces);
  }
}
