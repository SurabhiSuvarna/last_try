import { Module } from '@nestjs/common';
import { OsintController } from './osint.controller';
import { OsintProxyService } from './osint-proxy.service';

@Module({
    controllers: [OsintController],
    providers: [OsintProxyService],
    exports: [OsintProxyService],
})
export class OsintModule { }
