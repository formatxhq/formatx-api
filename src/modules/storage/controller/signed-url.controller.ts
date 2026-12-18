import { Controller, Get, NotFoundException, Put, Req, Res } from '@nestjs/common';
import { InjectDisk, receiveSignedUpload, serveSignedUrl, StorageDisk } from '@nestjs/storage';
import type { Request, Response } from 'express';
import { InjectEnv } from '../../config/config.module.js';
import type { Env } from '../../config/schema/env.schema.js';
import { SIGNED_URL_ROUTE } from '../config/storage.config.js';

@Controller(SIGNED_URL_ROUTE)
export class SignedUrlController {
  constructor(
    @InjectDisk() private readonly disk: StorageDisk,
    @InjectEnv() private readonly env: Env,
  ) {}

  @Put()
  async receiveUpload(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    this.assertLocalStorage();
    await receiveSignedUpload(this.disk, { req, res });
    res.status(200);
  }

  @Get()
  async serveDownload(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.assertLocalStorage();
    return serveSignedUrl(this.disk, { req, res });
  }

  private assertLocalStorage() {
    if (this.env.STORAGE_DRIVER === 's3') throw new NotFoundException();
  }
}
