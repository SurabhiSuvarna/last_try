import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Asset } from "../assets/asset.entity";
import { AssetModule } from "../assets/asset.module";
import { IpfsService } from "./ipfs.service";
import { IpfsController } from "./ipfs.controller";
import { MailerService } from '../certificate-requests/mailer.service';

@Module({
  imports: [TypeOrmModule.forFeature([Asset]), AssetModule],
  providers: [IpfsService, MailerService],
  controllers: [IpfsController],
  exports: [IpfsService],
})
export class IpfsModule {}
