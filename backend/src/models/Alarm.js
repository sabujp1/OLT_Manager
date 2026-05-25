import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Alarm = sequelize.define('Alarm', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  time: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  },
  oltId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  oltName: {
    type: DataTypes.STRING,
    allowNull: false
  },
  oltIp: {
    type: DataTypes.STRING,
    allowNull: false
  },
  port: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  onuSn: {
    type: DataTypes.STRING,
    allowNull: true
  },
  onuName: {
    type: DataTypes.STRING,
    allowNull: true
  },
  alarmType: {
    type: DataTypes.STRING,
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  severity: {
    type: DataTypes.ENUM('critical', 'major', 'minor', 'warning'),
    defaultValue: 'warning'
  },
  status: {
    type: DataTypes.ENUM('active', 'acknowledged', 'cleared'),
    defaultValue: 'active'
  },
  acknowledgedBy: {
    type: DataTypes.STRING,
    allowNull: true
  },
  acknowledgedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  resolvedAt: {
    type: DataTypes.DATE,
    allowNull: true
  }
});

export default Alarm;
