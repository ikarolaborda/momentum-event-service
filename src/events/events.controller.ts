import { Controller, Get, Param, Query, ParseUUIDPipe, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { EventsService } from './events.service';
import { ListEventsDto } from './dto/list-events.dto';

@ApiTags('Events')
@Controller('events')
export class EventsController {
  private readonly logger = new Logger(EventsController.name);

  constructor(private readonly eventsService: EventsService) {}

  @Get()
  @ApiOperation({ summary: 'List all published events' })
  @ApiResponse({ status: 200, description: 'Paginated list of events' })
  async listEvents(@Query() query: ListEventsDto) {
    this.logger.log(`Listing events page=${query.page} limit=${query.limit}`);
    return this.eventsService.listEvents(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get event details by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Event details with venue and availability' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async getEvent(@Param('id', ParseUUIDPipe) id: string) {
    this.logger.log(`Getting event ${id}`);
    return this.eventsService.getEventById(id);
  }
}
