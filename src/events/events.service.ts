import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisCacheService } from '../cache/redis-cache.service';
import { OutboxService } from '../outbox/outbox.service';
import { ListEventsDto } from './dto/list-events.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);
  private readonly CACHE_TTL_LIST = 60;
  private readonly CACHE_TTL_DETAIL = 120;

  constructor(
    private prisma: PrismaService,
    private cache: RedisCacheService,
    private outbox: OutboxService,
  ) {}

  async listEvents(query: ListEventsDto) {
    const { page = 1, limit = 20, type, status } = query;
    const cacheKey = `cache:events:list:${page}:${limit}:${type || ''}:${status || 'published'}`;

    return this.cache.getOrSet(
      cacheKey,
      async () => {
        const where: Prisma.EventWhereInput = {
          status: status || 'published',
          ...(type && { type }),
        };

        const [events, total] = await Promise.all([
          this.prisma.event.findMany({
            where,
            include: {
              venue: true,
              tickets: {
                select: {
                  id: true,
                  price: true,
                  status: true,
                  type: true,
                },
              },
            },
            orderBy: { date: 'asc' },
            skip: (page - 1) * limit,
            take: limit,
          }),
          this.prisma.event.count({ where }),
        ]);

        const data = events.map((event) => this.mapEventToListItem(event));

        return {
          data,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        };
      },
      this.CACHE_TTL_LIST,
    );
  }

  async getEventById(id: string) {
    const cacheKey = `cache:events:detail:${id}`;

    return this.cache.getOrSet(
      cacheKey,
      async () => {
        const event = await this.prisma.event.findUnique({
          where: { id },
          include: {
            venue: true,
            tickets: {
              select: {
                id: true,
                seat: true,
                price: true,
                type: true,
                status: true,
              },
            },
          },
        });

        if (!event) {
          throw new NotFoundException(`Event ${id} not found`);
        }

        return this.mapEventToDetail(event);
      },
      this.CACHE_TTL_DETAIL,
    );
  }

  private mapEventToListItem(event: any) {
    const tickets = event.tickets || [];
    const availableTickets = tickets.filter((t: any) => t.status === 'available');
    const prices = tickets.map((t: any) => Number(t.price));

    return {
      id: event.id,
      name: event.name,
      description: event.description,
      date: event.date.toISOString(),
      type: event.type,
      artist: event.artist,
      status: event.status,
      venue: {
        id: event.venue.id,
        name: event.venue.name,
        type: event.venue.type,
        city: event.venue.address?.city || '',
        state: event.venue.address?.state || '',
      },
      pricing: {
        minPrice: prices.length > 0 ? Math.min(...prices) : 0,
        maxPrice: prices.length > 0 ? Math.max(...prices) : 0,
        currency: 'BRL',
      },
      availability: {
        total: tickets.length,
        available: availableTickets.length,
      },
    };
  }

  private mapEventToDetail(event: any) {
    const listItem = this.mapEventToListItem(event);
    return {
      ...listItem,
      metadata: event.metadata,
      tickets: event.tickets.map((t: any) => ({
        id: t.id,
        seat: t.seat,
        price: Number(t.price),
        type: t.type,
        status: t.status,
      })),
    };
  }
}
