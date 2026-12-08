import {
  DynamicModule,
  Module,
  type FactoryProvider,
  type ModuleMetadata,
} from '@nestjs/common';
import { JwtModule, type JwtModuleOptions } from '@nestjs/jwt';

import { AuthGuard } from './auth.guard.js';

@Module({})
export class JwtAuthModule {
  static forRootAsync<Args extends unknown[]>(options: {
    imports?: ModuleMetadata['imports'];
    inject?: FactoryProvider['inject'];
    useFactory: (...args: Args) => JwtModuleOptions | Promise<JwtModuleOptions>;
  }): DynamicModule {
    return {
      module: JwtAuthModule,
      imports: [
        JwtModule.registerAsync({
          global: true,
          imports: options.imports,
          inject: options.inject,
          useFactory: options.useFactory,
        }),
      ],
      providers: [AuthGuard],
      exports: [JwtModule, AuthGuard],
    };
  }
}
