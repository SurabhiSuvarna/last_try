
import {
  Controller,
  Post,
  Get,
  UploadedFile,
  UseInterceptors,
  Body,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { IpfsService } from './ipfs.service';

@Controller()
export class IpfsController {
  constructor(private readonly ipfsService: IpfsService) {}

  @Get('ipfs/health')
  async checkIpfsHealth() {
    return this.ipfsService.checkConnection();
  }

  @Post('assets')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 25 * 1024 * 1024 },
    }),
  )
  async uploadEncryptedAsset(
    @UploadedFile() file: Express.Multer.File,
    @Body('title') title: string,
    @Body('type') type: string,
    @Body('content_hash') content_hash: string,
    @Body('wallet_address') wallet_address: string,
    @Body('assigned_nominee_id') assigned_nominee_id: string,
    @Body('asset_id') asset_id?: string,
    @Body('wrapped_key') wrapped_key?: string,
    @Body('recipient_email') recipient_email?: string,
    @Body('request_id') request_id?: string,
    @Body('skip_ready_email') skip_ready_email?: string, // ← "true" string from form data
  ) {
    if (!file) throw new BadRequestException('Missing file (expected field "file")');
    if (!file.buffer) throw new BadRequestException('File buffer missing.');
    if (!wallet_address) throw new BadRequestException('Missing wallet_address');

    console.log('[uploadEncryptedAsset] Received:', {
      fileName: file.originalname,
      fileSize: file.buffer.length,
      wallet: wallet_address,
      has_wrapped_key: !!wrapped_key,
      asset_id,
      recipient_email,
      request_id,
      skip_ready_email,
    });

    const asset = await this.ipfsService.storeEncryptedAsset({
      owner_id: wallet_address,
      buffer: file.buffer,
      title: title || file.originalname,
      type: type || file.mimetype,
      content_hash,
      assigned_nominee_id,
      asset_id,
      wrapped_key,
      recipient_email,
      request_id,
      skip_ready_email: skip_ready_email === 'true', // ← convert string to boolean
    });

    console.log('[uploadEncryptedAsset] Asset saved:', {
      asset_id: asset.asset_id,
      stored_wrapped_key: !!asset.wrapped_key,
      recipient_email: asset.recipient_email,
      request_id: (asset as any).request_id,
    });

    return { asset };
  }
}