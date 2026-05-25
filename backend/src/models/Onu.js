import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Onu = sequelize.define('Onu', {
  id: {
    type: DataTypes.STRING, // e.g. "oltId-port-onuId"
    primaryKey: true
  },
  oltId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  port: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  onuId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  serialNumber: {
    type: DataTypes.STRING,
    allowNull: false
  },
  mac: {
    type: DataTypes.STRING,
    allowNull: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: true
  },
  model: {
    type: DataTypes.STRING,
    allowNull: true
  },
  status: {
    type: DataTypes.STRING,
    defaultValue: 'offline' // online, offline, warning
  },
  rxPower: {
    type: DataTypes.STRING, // e.g. "-19.50"
    allowNull: true
  },
  txPower: {
    type: DataTypes.STRING, // e.g. "2.10"
    allowNull: true
  },
  distance: {
    type: DataTypes.INTEGER, // in meters
    defaultValue: 0
  },
  ipAddress: {
    type: DataTypes.STRING,
    allowNull: true
  },
  vlan: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  firmware: {
    type: DataTypes.STRING,
    allowNull: true
  },
  vendor: {
    type: DataTypes.STRING,
    allowNull: true
  },
  trafficUsage: {
    type: DataTypes.FLOAT, // cumulative GB
    defaultValue: 0.0
  },
  lastOnlineTime: {
    type: DataTypes.DATE,
    allowNull: true
  },
  lastPolledAt: {
    type: DataTypes.DATE,
    allowNull: true
  }
});

export default Onu;
