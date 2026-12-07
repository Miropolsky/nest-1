import { Injectable, OnModuleInit } from '@nestjs/common';
import { collectDefaultMetrics, Gauge, register } from 'prom-client';

@Injectable()
export class MetricsService implements OnModuleInit {
  readonly register = register;

  readonly websocketConnections = new Gauge({
    name: 'notification_websocket_connections',
    help: 'Active WebSocket connections to the notification namespace',
  });

  onModuleInit(): void {
    collectDefaultMetrics({ register: this.register });
  }

  onWebsocketConnected(): void {
    this.websocketConnections.inc();
  }

  onWebsocketDisconnected(): void {
    this.websocketConnections.dec();
  }
}
