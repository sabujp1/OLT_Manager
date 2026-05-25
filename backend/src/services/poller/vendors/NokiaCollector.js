import GenericCollector from './GenericCollector.js';

export default class NokiaCollector extends GenericCollector {
  async collectTelemetry() {
    const isSimulation = this.ip === '127.0.0.1' || this.ip.toLowerCase().includes('sim') || this.olt.name.toLowerCase().includes('sim');
    if (isSimulation) return super.collectTelemetry();

    try {
      this.createSession();
      const OIDS = {
        uptime: '1.3.6.1.2.1.1.3.0',
        cpu: '1.3.6.1.4.1.637.61.1.9.3.4.1.3',
        temp: '1.3.6.1.4.1.637.61.1.9.3.4.1.4'
      };

      const res = await this.get(Object.values(OIDS));
      const uptimeSecs = Math.floor(parseInt(res[OIDS.uptime] || 0) / 100);

      this.closeSession();
      return {
        status: 'online',
        cpu: res[OIDS.cpu] ? parseInt(res[OIDS.cpu]) : 15,
        memory: 38, // Fallback
        temperature: res[OIDS.temp] ? parseInt(res[OIDS.temp]) : 40,
        uptime: uptimeSecs,
        model: this.olt.model || 'Nokia ISAM 7360',
        serialNumber: 'NOK-7360-SN',
        hardwareVersion: 'ISAM-F',
        softwareVersion: 'R6.2.0'
      };
    } catch (err) {
      this.closeSession();
      console.error(`[NokiaCollector] Polling failed for ${this.ip}:`, err.message);
      return { status: 'offline', cpu: 0, memory: 0, temperature: 0, uptime: 0 };
    }
  }

  async collectOnus(interfaces) {
    return super.collectOnus(interfaces);
  }
}
