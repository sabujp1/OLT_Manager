import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';
import { encrypt, decrypt } from '../utils/crypto.js';

const Olt = sequelize.define('Olt', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  vendor: {
    type: DataTypes.STRING,
    defaultValue: 'Generic' // VSOL, CDATA, BDCOM, Huawei, ZTE, Nokia, FiberHome, Raisecom, Generic
  },
  model: {
    type: DataTypes.STRING,
    allowNull: true
  },
  ip: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  port: {
    type: DataTypes.INTEGER,
    defaultValue: 22
  },
  username: {
    type: DataTypes.STRING,
    allowNull: true
  },
  password: {
    type: DataTypes.STRING,
    allowNull: true,
    get() {
      const rawValue = this.getDataValue('password');
      return rawValue ? decrypt(rawValue) : null;
    },
    set(value) {
      if (value) {
        this.setDataValue('password', encrypt(value));
      } else {
        this.setDataValue('password', null);
      }
    }
  },
  snmpCommunity: {
    type: DataTypes.STRING,
    defaultValue: 'public',
    get() {
      const rawValue = this.getDataValue('snmpCommunity');
      return rawValue ? decrypt(rawValue) : null;
    },
    set(value) {
      if (value) {
        this.setDataValue('snmpCommunity', encrypt(value));
      } else {
        this.setDataValue('snmpCommunity', null);
      }
    }
  },
  snmpVersion: {
    type: DataTypes.ENUM('v1', 'v2c', 'v3'),
    defaultValue: 'v2c'
  },
  snmpPort: {
    type: DataTypes.INTEGER,
    defaultValue: 161
  },
  location: {
    type: DataTypes.STRING,
    allowNull: true
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  status: {
    type: DataTypes.STRING,
    defaultValue: 'offline' // online, offline, warning
  },
  uptime: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  onuCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  portCount: {
    type: DataTypes.INTEGER,
    defaultValue: 8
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
  alarmCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  lastPolledAt: {
    type: DataTypes.DATE,
    allowNull: true
  }
});

export default Olt;
