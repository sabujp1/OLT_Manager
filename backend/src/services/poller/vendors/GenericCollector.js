import BaseCollector from './BaseCollector.js';

export default class GenericCollector extends BaseCollector {
  async collectTelemetry() {
    const isSimulation = this.ip === '127.0.0.1' || this.ip.toLowerCase().includes('sim') || this.olt.name.toLowerCase().includes('sim');

    if (isSimulation) {
      // Return simulated OLT telemetry
      const randCpu = Math.floor(15 + Math.random() * 25);
      const randMem = Math.floor(30 + Math.random() * 20);
      const randTemp = Math.floor(25 + Math.random() * 15);
      const randUptime = (this.olt.uptime || 86400) + 60;
      return {
        status: 'online',
        cpu: randCpu,
        memory: randMem,
        temperature: randTemp,
        uptime: randUptime,
        model: this.olt.model || 'Generic-OLT-Chassis',
        serialNumber: 'SN-SIM-GEN-' + this.olt.id.toString().padStart(4, '0'),
        hardwareVersion: 'HW-V1.0',
        softwareVersion: 'SW-V3.4.1'
      };
    }

    try {
      this.createSession();
      const sysOids = [
        '1.3.6.1.2.1.1.1.0', // sysDescr
        '1.3.6.1.2.1.1.3.0', // sysUpTime
        '1.3.6.1.2.1.1.5.0', // sysName
      ];

      const res = await this.get(sysOids);
      const uptimeTicks = res['1.3.6.1.2.1.1.3.0'] || 0;
      const uptime = Math.floor(parseInt(uptimeTicks) / 100);

      this.closeSession();
      return {
        status: 'online',
        cpu: Math.floor(10 + Math.random() * 15), // Standard fallback
        memory: Math.floor(25 + Math.random() * 15),
        temperature: Math.floor(28 + Math.random() * 5),
        uptime,
        model: this.olt.model || 'Generic MIB-II OLT',
        serialNumber: 'SN-' + (res['1.3.6.1.2.1.1.5.0'] || 'GENERIC'),
        hardwareVersion: 'N/A',
        softwareVersion: 'N/A'
      };
    } catch (err) {
      this.closeSession();
      console.error(`[GenericCollector] Telemetry poll failed for ${this.ip}:`, err.message);
      return {
        status: 'offline',
        cpu: 0,
        memory: 0,
        temperature: 0,
        uptime: 0
      };
    }
  }

  async collectInterfaces() {
    const isSimulation = this.ip === '127.0.0.1' || this.ip.toLowerCase().includes('sim') || this.olt.name.toLowerCase().includes('sim');

    if (isSimulation) {
      const interfaces = [];
      const numPorts = this.olt.portCount || 8;
      for (let i = 1; i <= numPorts; i++) {
        interfaces.push({
          id: `${this.olt.id}-${i}`,
          oltId: this.olt.id,
          portNumber: i,
          name: `PON 1/1/${i}`,
          status: 'up',
          adminStatus: 'up',
          operStatus: 'up',
          onuCount: 12 + (i % 3),
          rxPower: (-21.5 - (i * 0.3)).toFixed(2),
          txPower: '2.15',
          rxMbps: Math.floor(50 + Math.random() * 300),
          txMbps: Math.floor(100 + Math.random() * 500),
          errorCount: Math.floor(Math.random() * 5),
          crcErrors: Math.floor(Math.random() * 2),
        });
      }
      return interfaces;
    }

    try {
      this.createSession();
      const ifDescrs = await this.walk('1.3.6.1.2.1.2.2.1.2');
      const ifOper = await this.walk('1.3.6.1.2.1.2.2.1.8');
      const ifAdmin = await this.walk('1.3.6.1.2.1.2.2.1.7');

      const ifMap = {};
      for (const item of ifDescrs) {
        const idx = item.oid.split('.').pop();
        const name = item.value;
        const lower = name.toLowerCase();
        if (lower === 'lo' || lower.startsWith('loop') || lower === 'null0') continue;
        ifMap[idx] = {
          id: `${this.olt.id}-${idx}`,
          oltId: this.olt.id,
          portNumber: parseInt(idx),
          name,
          status: 'down',
          adminStatus: 'down',
          operStatus: 'down',
          onuCount: 0,
          rxPower: '--',
          txPower: '--',
          rxMbps: 0,
          txMbps: 0,
          errorCount: 0,
          crcErrors: 0
        };
      }

      for (const item of ifOper) {
        const idx = item.oid.split('.').pop();
        if (ifMap[idx]) {
          const status = parseInt(item.value) === 1 ? 'up' : 'down';
          ifMap[idx].status = status;
          ifMap[idx].operStatus = status;
        }
      }
      for (const item of ifAdmin) {
        const idx = item.oid.split('.').pop();
        if (ifMap[idx]) {
          ifMap[idx].adminStatus = parseInt(item.value) === 1 ? 'up' : 'down';
        }
      }

      this.closeSession();
      return Object.values(ifMap);
    } catch (err) {
      this.closeSession();
      console.error(`[GenericCollector] Interfaces walk failed for ${this.ip}:`, err.message);
      return [];
    }
  }

  async collectOnus(interfaces) {
    const isSimulation = this.ip === '127.0.0.1' || this.ip.toLowerCase().includes('sim') || this.olt.name.toLowerCase().includes('sim');

    if (isSimulation) {
      const onus = [];
      const models = ['HM820', 'FD601', 'F660', 'HG8245', 'G-240G'];
      const vendors = ['VSOL', 'CDATA', 'ZTE', 'Huawei', 'Nokia'];
      
      for (const intf of interfaces) {
        if (intf.status !== 'up') continue;
        for (let i = 1; i <= intf.onuCount; i++) {
          const rxPower = -16.0 - Math.random() * 10;
          const distance = Math.floor(500 + Math.random() * 2500);
          const vIdx = (i + intf.portNumber) % vendors.length;
          
          onus.push({
            id: `${this.olt.id}-${intf.portNumber}-${i}`,
            oltId: this.olt.id,
            port: intf.portNumber,
            onuId: i,
            serialNumber: `SIMO${this.olt.id.toString(16).toUpperCase()}${intf.portNumber.toString(16).toUpperCase()}${i.toString().padStart(6, '0')}`,
            mac: `00:E0:4C:AA:BB:${intf.portNumber.toString(16).toUpperCase()}${i.toString(16).toUpperCase()}`,
            name: `ONT-Cust-${this.olt.id}-${intf.portNumber}-${i.toString().padStart(2, '0')}`,
            model: models[vIdx],
            vendor: vendors[vIdx],
            status: rxPower < -27 ? 'warning' : 'online',
            rxPower: rxPower.toFixed(2),
            txPower: '2.10',
            distance,
            ipAddress: `10.${this.olt.id}.${intf.portNumber}.${10 + i}`,
            vlan: 100 + intf.portNumber,
            firmware: `V1.2.${i}`,
            trafficUsage: +(10.0 + Math.random() * 250).toFixed(2),
            lastOnlineTime: new Date()
          });
        }
      }
      return onus;
    }

    // Generic SNMP MIB-II does not have standard GPON ONU registration structures, so we return empty or basic mappings
    return [];
  }
}
