import sequelize from '../config/db.js';
import User from './User.js';
import Olt from './Olt.js';
import Onu from './Onu.js';
import Interface from './Interface.js';
import Alarm from './Alarm.js';
import AuditLog from './AuditLog.js';
import Backup from './Backup.js';
import TelemetryHistory from './TelemetryHistory.js';

// Define relationships
Olt.hasMany(Onu, { foreignKey: 'oltId', onDelete: 'CASCADE' });
Onu.belongsTo(Olt, { foreignKey: 'oltId' });

Olt.hasMany(Interface, { foreignKey: 'oltId', onDelete: 'CASCADE' });
Interface.belongsTo(Olt, { foreignKey: 'oltId' });

Olt.hasMany(Alarm, { foreignKey: 'oltId', onDelete: 'CASCADE' });
Alarm.belongsTo(Olt, { foreignKey: 'oltId' });

Olt.hasMany(Backup, { foreignKey: 'oltId', onDelete: 'CASCADE' });
Backup.belongsTo(Olt, { foreignKey: 'oltId' });

Olt.hasMany(TelemetryHistory, { foreignKey: 'oltId', onDelete: 'CASCADE' });
TelemetryHistory.belongsTo(Olt, { foreignKey: 'oltId' });

export {
  sequelize,
  User,
  Olt,
  Onu,
  Interface,
  Alarm,
  AuditLog,
  Backup,
  TelemetryHistory
};
