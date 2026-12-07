import { KafkaHealthIndicator, Public, ShutdownState } from '@app/common';
import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  HealthCheck,
  HealthCheckService,
  HealthIndicatorService,
  TypeOrmHealthIndicator,
} from '@nestjs/terminus';

@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly healthIndicator: HealthIndicatorService,
    private readonly db: TypeOrmHealthIndicator,
    private readonly kafka: KafkaHealthIndicator,
    private readonly shutdown: ShutdownState,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Public()
  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([
      () => {
        const check = this.healthIndicator.check('shutdown');
        return this.shutdown.isDraining()
          ? check.down({ draining: true })
          : check.up({ draining: false });
      },
      this.db.pingCheck('postgres'),
      this.kafka.pingCheck(
        'kafka',
        this.config.getOrThrow<string[]>('kafka.brokers'),
      ),
    ]);
  }
}
