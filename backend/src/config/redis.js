import Redis from 'ioredis';
import dotenv from 'dotenv';

dotenv.config();

const redisHost = process.env.REDIS_HOST;
const redisPort = process.env.REDIS_PORT || 6379;

let redisClient;

if (redisHost) {
  console.log(`[Redis] Connecting to Redis at ${redisHost}:${redisPort}...`);
  redisClient = new Redis({
    host: redisHost,
    port: parseInt(redisPort),
    lazyConnect: true,
    maxRetriesPerRequest: 1
  });

  redisClient.on('error', (err) => {
    console.warn('[Redis] Connection error, caching falls back to in-memory store:', err.message);
  });
  
  redisClient.connect().catch((err) => {
    console.warn('[Redis] Failed to connect to Redis server. Falling back to memory store.');
  });
} else {
  console.log('[Redis] REDIS_HOST not set. Using in-memory cache.');
}

// In-Memory cache fallback implementation
class MemoryCache {
  constructor() {
    this.store = new Map();
  }
  async get(key) {
    return this.store.get(key) || null;
  }
  async set(key, value, mode, duration) {
    this.store.set(key, value);
    if (mode === 'EX' && duration) {
      setTimeout(() => this.store.delete(key), duration * 1000);
    }
    return 'OK';
  }
  async del(key) {
    return this.store.delete(key) ? 1 : 0;
  }
  async keys(pattern) {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    return Array.from(this.store.keys()).filter(key => regex.test(key));
  }
}

const client = (redisClient && redisClient.status === 'ready') ? redisClient : new MemoryCache();

export default client;
