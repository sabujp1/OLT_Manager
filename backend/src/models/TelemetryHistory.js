import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const TelemetryHistory = sequelize.define('TelemetryHistory', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  oltId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  timestamp: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  },
  cpu: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  memory: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  temperature: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  latency: {
    type: DataTypes.INTEGER, // in ms
    defaultValue: 0
  },
  packetLoss: {
    type: DataTypes.FLOAT, // percentage
    defaultValue: 0.0
  },
  onlineOnus: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  totalOnus: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  rxTrafficMbps: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  txTrafficMbps: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  }
}, {
  indexes: [
    {
      fields: ['oltId', 'timestamp']
    }
  ]
});

export default TelemetryHistory;
