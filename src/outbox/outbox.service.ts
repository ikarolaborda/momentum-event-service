import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OutboxService {
  private readonly logger = new Logger(OutboxService.name);

  constructor(private prisma: PrismaService) {}

  async publish(aggregateType: string, aggregateId: string, eventType: string, payload: Record<string, unknown>) {
    await this.prisma.outbox.create({
      data: {
        aggregateType,
        aggregateId,
        eventType,
        payload,
      },
    });
    this.logger.debug(`Outbox event created: ${eventType} for ${aggregateType}:${aggregateId}`);
  }

  async publishInTransaction(
    tx: any,
    aggregateType: string,
    aggregateId: string,
    eventType: string,
    payload: Record<string, unknown>,
  ) {
    await tx.outbox.create({
      data: {
        aggregateType,
        aggregateId,
        eventType,
        payload,
      },
    });
  }
}
