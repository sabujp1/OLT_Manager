import snmp from 'net-snmp';
import net from 'net';

export default class BaseCollector {
  constructor(olt) {
    this.olt = olt;
    this.ip = olt.ip;
    this.community = olt.snmpCommunity || 'public';
    this.port = olt.snmpPort || 161;
    this.version = olt.snmpVersion === 'v1' ? snmp.Version1 : snmp.Version2c;
    this.session = null;
  }

  // Create standard net-snmp session
  createSession() {
    this.session = snmp.createSession(this.ip, this.community, {
      port: this.port,
      timeout: 3000,
      retries: 1,
      version: this.version,
    });
  }

  closeSession() {
    if (this.session) {
      try {
        this.session.close();
      } catch (e) {
        // Already closed
      }
      this.session = null;
    }
  }

  // Perform SNMP Get for an array of OIDs
  async get(oids) {
    if (!this.session) this.createSession();
    return new Promise((resolve, reject) => {
      this.session.get(oids, (error, varbinds) => {
        if (error) return reject(error);
        const results = {};
        for (const vb of varbinds) {
          if (snmp.isVarbindError(vb)) {
            results[vb.oid] = null;
          } else {
            results[vb.oid] = Buffer.isBuffer(vb.value) 
              ? vb.value.toString('utf8').replace(/\0/g, '').trim() 
              : vb.value;
          }
        }
        resolve(results);
      });
    });
  }

  // Perform SNMP Walk for a subtree OID
  async walk(oid) {
    if (!this.session) this.createSession();
    return new Promise((resolve, reject) => {
      const results = [];
      this.session.walk(oid, 50, (varbinds) => {
        for (const vb of varbinds) {
          if (!snmp.isVarbindError(vb)) {
            results.push({
              oid: vb.oid,
              value: Buffer.isBuffer(vb.value) 
                ? vb.value.toString('utf8').replace(/\0/g, '').trim() 
                : vb.value,
            });
          }
        }
      }, (error) => {
        if (error) return reject(error);
        resolve(results);
      });
    });
  }

  // Measure latency and check status using a socket connection to SNMP or SSH port
  async ping() {
    return new Promise((resolve) => {
      const start = Date.now();
      const client = new net.Socket();
      client.setTimeout(2500);

      // Check SSH port as indicator of general TCP reachability
      const portToCheck = this.olt.port || 22;

      client.connect(portToCheck, this.ip, () => {
        const latency = Date.now() - start;
        client.destroy();
        resolve({ online: true, latency, packetLoss: 0 });
      });

      client.on('error', () => {
        client.destroy();
        // Fall back to trying 161 (UDP, but we just check if OLT handles it or if it timed out)
        // Since SNMP is UDP, we resolve offline or try to check UDP
        resolve({ online: false, latency: 999, packetLoss: 100 });
      });

      client.on('timeout', () => {
        client.destroy();
        resolve({ online: false, latency: 999, packetLoss: 100 });
      });
    });
  }

  // Abstract interface to be implemented by child vendors
  async collectTelemetry() {
    throw new Error('collectTelemetry must be implemented by vendor class');
  }

  async collectInterfaces() {
    throw new Error('collectInterfaces must be implemented by vendor class');
  }

  async collectOnus() {
    throw new Error('collectOnus must be implemented by vendor class');
  }
}
