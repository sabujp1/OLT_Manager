import { sequelize, User } from '../models/index.js';

export default async function initDb() {
  try {
    console.log('[Database] Synchronizing schema models with database...');
    // Sync models
    await sequelize.sync({ alter: false }); // sync schemas without wiping existing data
    console.log('[Database] Schema sync completed.');

    // Seed default admin user if none exists
    const adminCount = await User.count({ where: { role: 'admin' } });
    if (adminCount === 0) {
      console.log('[Database] No administrator accounts found. Seeding default admin user...');
      await User.create({
        name: 'Administrator',
        email: 'admin@oltmanager.pro',
        password: 'admin123', // hooks hash this automatically
        role: 'admin',
        status: 'active'
      });
      console.log('--------------------------------------------------');
      console.log('  DEFAULT ADMIN CREATED:');
      console.log('  Email: admin@oltmanager.pro');
      console.log('  Password: admin123');
      console.log('--------------------------------------------------');
    }
  } catch (error) {
    console.error('[Database] Sync or seeding failed:', error.message);
    throw error;
  }
}
