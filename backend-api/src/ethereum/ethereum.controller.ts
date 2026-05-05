import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import { EthereumService } from './ethereum.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('ethereum')
export class EthereumController {
  constructor(private readonly ethereumService: EthereumService) {}

  @Get('network')
  async getNetworkInfo() {
    return this.ethereumService.getNetworkInfo();
  }

  @Get('balance/:address')
  async getBalance(@Param('address') address: string) {
    const balance = await this.ethereumService.getBalance(address);
    return { address, balance };
  }

  @Post('send')
  @UseGuards(JwtAuthGuard)
  async sendTransaction(
    @Body() body: { signedTransaction: string; privateKey?: string },
  ) {
    if (body.privateKey) {
      throw new BadRequestException(
        'Passing private keys to the backend is forbidden. Sign on the client and submit signedTransaction only.',
      );
    }
    return this.ethereumService.relaySignedTransaction(body.signedTransaction);
  }

  @Post('call')
  @UseGuards(JwtAuthGuard)
  async callContract(
    @Body()
    body: {
      contractAddress: string;
      abi: any;
      methodName: string;
      methodArgs?: any[];
    },
  ) {
    return this.ethereumService.callContract(
      body.contractAddress,
      body.abi,
      body.methodName,
      body.methodArgs || [],
    );
  }

  @Post('transaction')
  @UseGuards(JwtAuthGuard)
  async sendContractTransaction(
    @Body()
    body: {
      signedTransaction: string;
      privateKey?: string;
    },
  ) {
    if (body.privateKey) {
      throw new BadRequestException(
        'Passing private keys to the backend is forbidden. Sign on the client and submit signedTransaction only.',
      );
    }
    return this.ethereumService.relaySignedTransaction(body.signedTransaction);
  }
}
