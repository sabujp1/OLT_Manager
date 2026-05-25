import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Interface = sequelize.define('Interface', {
  id: {
    type: DataTypes.STRING, // e.g. "oltId-portIndex"
    primaryKey: true
  },
  oltId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  portNumber: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  status: {
    type: DataTypes.STRING,
    defaultValue: 'down'
  },
  adminStatus: {
    type: DataTypes.STRING,
    defaultValue: 'down'
  },
  operStatus: {
    type: DataTypes.STRING,
    defaultValue: 'down'
  },
  onuCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  rxPower: {
    type: DataTypes.STRING,
    allowNull: true
  },
  txPower: {
    type: DataTypes.STRING,
    allowNull: true
  },
  rxMbps: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  txMbps: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  errorCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  crcErrors: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  lastFlappedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  lastPolledAt: {
    type: DataTypes.DATE,
    allowNull: true
  }
});

export default Interface;
