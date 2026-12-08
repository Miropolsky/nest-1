import { BeforeApplicationShutdown, Injectable } from '@nestjs/common';

@Injectable()
export class ShutdownState implements BeforeApplicationShutdown {
  private draining = false;

  beforeApplicationShutdown(): void {
    this.draining = true;
  }

  isDraining(): boolean {
    return this.draining;
  }
}
