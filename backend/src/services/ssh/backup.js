import { Client } from 'ssh2';
import { Olt, Backup, AuditLog } from '../../models/index.js';

const vendorBackupCmds = {
  vsol: 'show running-config',
  cdata: 'show running-config',
  bdcom: 'show running-config',
  huawei: 'display current-configuration',
  zte: 'show running-config',
  nokia: 'admin display-config',
  generic: 'show running-config'
};

export async function backupOltConfig(oltId, triggeringUser = 'SYSTEM') {
  const olt = await Olt.findByPk(oltId);
  if (!olt) throw new Error('OLT device not found');

  const isSimulation = olt.ip === '127.0.0.1' || olt.ip.toLowerCase().includes('sim') || olt.name.toLowerCase().includes('sim');

  if (isSimulation) {
    console.log(`[SSH Backup] Simulating configuration backup for OLT ${olt.name}...`);
    // Create a mock config dump
    const timestamp = new Date().toLocaleString();
    const configText = `!
! OLT Manager Pro - Configuration Backup Archive
! Generated: ${timestamp}
! Device: ${olt.name} (${olt.ip})
! Vendor: ${olt.vendor}
! Model: ${olt.model || 'Generic-Chassis'}
!
hostname ${olt.name}
ip address ${olt.ip} 255.255.255.0
snmp-server community public ro
!
interface gpon 1/1
  description "Active GPON link"
  port-count ${olt.portCount}
  no shutdown
!
interface uplink 1/2
  description "ISP Core Trunk link"
  speed 10000
!
line vty 0 4
  login local
  transport input ssh
!
end`;

    const filename = `${olt.name.replace(/\s+/g, '_')}_${Date.now()}_config.txt`;
    const backup = await Backup.create({
      oltId: olt.id,
      filename,
      configText,
      status: 'success'
    });

    await AuditLog.create({
      user: triggeringUser,
      action: 'OLT Backup Generated',
      detail: `Simulated running-configuration backup generated for OLT ${olt.name}`
    });

    return backup;
  }

  // Real SSH execution
  return new Promise(async (resolve, reject) => {
    const conn = new Client();
    const cmd = vendorBackupCmds[olt.vendor.toLowerCase()] || vendorBackupCmds.generic;
    
    console.log(`[SSH Backup] Connecting via SSH to ${olt.ip}:${olt.port || 22}...`);

    conn.on('ready', () => {
      console.log('[SSH Backup] Connection established. Executing CLI commands...');
      conn.exec(cmd, (err, stream) => {
        if (err) {
          conn.end();
          return reject(err);
        }

        let configText = '';
        stream.on('close', async (code, signal) => {
          conn.end();
          console.log(`[SSH Backup] CLI session closed with status: ${code}`);

          if (configText.trim().length === 0) {
            return reject(new Error('Empty configuration received from device. Verify credentials and SSH privileges.'));
          }

          try {
            const filename = `${olt.name.replace(/\s+/g, '_')}_${Date.now()}_config.txt`;
            const backup = await Backup.create({
              oltId: olt.id,
              filename,
              configText,
              status: 'success'
            });

            await AuditLog.create({
              user: triggeringUser,
              action: 'OLT Backup Generated',
              detail: `Real running-configuration backup generated successfully via SSH for OLT ${olt.name}`
            });

            resolve(backup);
          } catch (dbErr) {
            reject(dbErr);
          }
        }).on('data', (data) => {
          configText += data.toString();
        }).stderr.on('data', (data) => {
          console.error('[SSH Backup] STDERR:', data.toString());
        });
      });
    }).on('error', (err) => {
      console.error(`[SSH Backup] Connection error on ${olt.ip}:`, err.message);
      
      // Save failed backup state in db
      Backup.create({
        oltId: olt.id,
        filename: 'backup_failed.txt',
        configText: 'SSH Connection Failed',
        status: 'failed',
        errorMessage: err.message
      }).catch(() => {});

      AuditLog.create({
        user: triggeringUser,
        action: 'OLT Backup Failed',
        detail: `Configuration backup failed for OLT ${olt.name}: ${err.message}`
      }).catch(() => {});

      reject(err);
    }).connect({
      host: olt.ip,
      port: olt.port || 22,
      username: olt.username || 'admin',
      password: olt.password || '',
      readyTimeout: 10000
    });
  });
}
