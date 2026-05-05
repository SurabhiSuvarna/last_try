// import { Module } from "@nestjs/common";
// import { ConfigModule } from "@nestjs/config";
// import { TypeOrmModule } from "@nestjs/typeorm";

// import { CertificateController } from "./certificate.controller";
// import { CertificateWriteController } from "./certificate.write.controller";

// import { EthereumModule } from "../ethereum/ethereum.module";
// import { AssetModule } from "../assets/asset.module";
// import { Asset } from "../assets/asset.entity";
// import { IpfsModule } from "../ipfs/ipfs.module";

// @Module({
//   imports: [
//     ConfigModule,
//     EthereumModule,
//     AssetModule,
//     IpfsModule,
//     TypeOrmModule.forFeature([Asset]),
//   ],
//   controllers: [
//     CertificateController, // READ
//     CertificateWriteController, // WRITE
//   ],
//   providers: [],
// })
// export class CertificateModule {}







import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";

import { CertificateController } from "./certificate.controller";
import { CertificateWriteController } from "./certificate.write.controller";
import { CertificateService } from "./certificate.service";
import { Certificate } from "./certificate.entity";

import { EthereumModule } from "../ethereum/ethereum.module";
import { AssetModule } from "../assets/asset.module";
import { Asset } from "../assets/asset.entity";
import { IpfsModule } from "../ipfs/ipfs.module";

@Module({
  imports: [
    ConfigModule,
    EthereumModule,
    AssetModule,
    IpfsModule,
    TypeOrmModule.forFeature([Asset, Certificate]),
  ],
  controllers: [
    CertificateController,      // READ
    CertificateWriteController, // WRITE
  ],
  providers: [
    CertificateService,
  ],
})
export class CertificateModule {}