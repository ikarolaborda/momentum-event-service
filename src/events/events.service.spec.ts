import { Test, TestingModule } from '@nestjs/testing';
import { EventsService } from './events.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisCacheService } from '../cache/redis-cache.service';
import { OutboxService } from '../outbox/outbox.service';
import { NotFoundException } from '@nestjs/common';

describe('EventsService', () => {
  let service: EventsService;
  let prisma: jest.Mocked<PrismaService>;
  let cache: jest.Mocked<RedisCacheService>;

  const mockEvent = {
    id: '20000000-0000-0000-0000-000000000001',
    name: 'Rock in Rio 2026',
    description: 'O maior festival de música do mundo',
    date: new Date('2026-09-18T16:00:00Z'),
    type: 'festival',
    artist: 'Vários Artistas',
    status: 'published',
    venueId: '10000000-0000-0000-0000-000000000001',
    metadata: {},
    createdAt: new Date(),
    updatedAt: new Date(),
    venue: {
      id: '10000000-0000-0000-0000-000000000001',
      name: 'Maracanã',
      type: 'stadium',
      address: { city: 'Rio de Janeiro', state: 'RJ' },
    },
    tickets: [
      { id: 't1', seat: null, price: 350.0, type: 'standard', status: 'available' },
      { id: 't2', seat: null, price: 890.0, type: 'vip', status: 'available' },
      { id: 't3', seat: null, price: 590.0, type: 'premium', status: 'reserved' },
    ],
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventsService,
        {
          provide: PrismaService,
          useValue: {
            event: {
              findMany: jest.fn(),
              findUnique: jest.fn(),
              count: jest.fn(),
            },
          },
        },
        {
          provide: RedisCacheService,
          useValue: {
            getOrSet: jest.fn().mockImplementation((_key, factory) => factory()),
            get: jest.fn(),
            set: jest.fn(),
            del: jest.fn(),
          },
        },
        {
          provide: OutboxService,
          useValue: {
            publish: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<EventsService>(EventsService);
    prisma = module.get(PrismaService);
    cache = module.get(RedisCacheService);
  });

  describe('listEvents', () => {
    it('should return paginated events', async () => {
      (prisma.event.findMany as jest.Mock).mockResolvedValue([mockEvent]);
      (prisma.event.count as jest.Mock).mockResolvedValue(1);

      const result = await service.listEvents({ page: 1, limit: 20 });

      expect(result.data).toHaveLength(1);
      expect(result.pagination.total).toBe(1);
      expect(result.data[0].name).toBe('Rock in Rio 2026');
      expect(result.data[0].pricing.minPrice).toBe(350);
      expect(result.data[0].pricing.maxPrice).toBe(890);
      expect(result.data[0].availability.available).toBe(2);
      expect(result.data[0].availability.total).toBe(3);
    });
  });

  describe('getEventById', () => {
    it('should return event details', async () => {
      (prisma.event.findUnique as jest.Mock).mockResolvedValue(mockEvent);

      const result = await service.getEventById(mockEvent.id);

      expect(result.id).toBe(mockEvent.id);
      expect(result.tickets).toHaveLength(3);
      expect(result.venue.city).toBe('Rio de Janeiro');
    });

    it('should throw NotFoundException for missing event', async () => {
      (prisma.event.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.getEventById('non-existent-id'))
        .rejects.toThrow(NotFoundException);
    });
  });
});
