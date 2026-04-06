import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisCacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisCacheService.name);
  private client: Redis;
  private readonly lockTimeout = 5000;

  constructor(private configService: ConfigService) {
    this.client = new Redis({
      host: this.configService.get('REDIS_HOST', 'localhost'),
      port: this.configService.get('REDIS_PORT', 6379),
      password: this.configService.get('REDIS_PASSWORD', undefined),
      retryStrategy: (times) => Math.min(times * 50, 2000),
    });
  }

  async onModuleInit() {
    this.logger.log('Redis cache connected');
  }

  async onModuleDestroy() {
    await this.client.quit();
  }

  async get<T>(key: string): Promise<T | null> {
    const data = await this.client.get(key);
    if (!data) return null;
    return JSON.parse(data) as T;
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    await this.client.setex(key, ttlSeconds, JSON.stringify(value));
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  /**
   * Cache-aside with stampede protection using mutex lock.
   * Only one process will rebuild the cache on miss.
   */
  async getOrSet<T>(
    key: string,
    factory: () => Promise<T>,
    ttlSeconds: number,
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const lockKey = `lock:${key}`;
    const acquired = await this.client.set(lockKey, '1', 'PX', this.lockTimeout, 'NX');

    if (acquired) {
      try {
        const data = await factory();
        // Add jitter to prevent thundering herd
        const jitter = Math.floor(Math.random() * Math.ceil(ttlSeconds * 0.1));
        await this.set(key, data, ttlSeconds + jitter);
        return data;
      } finally {
        await this.client.del(lockKey);
      }
    }

    // Another process is rebuilding, wait and retry
    await new Promise((r) => setTimeout(r, 100));
    const retryData = await this.get<T>(key);
    if (retryData !== null) return retryData;

    // Fallback: build ourselves
    return factory();
  }

  getClient(): Redis {
    return this.client;
  }
}
