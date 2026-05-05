import {
    Body,
    Controller,
    Get,
    Post,
    Query,
    UploadedFile,
    UseGuards,
    UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OsintProxyService } from './osint-proxy.service';

@Controller('osint')
@UseGuards(JwtAuthGuard)
export class OsintController {
    constructor(private readonly osintProxy: OsintProxyService) { }

    @Get('health')
    health() {
        return this.osintProxy.get('/health');
    }

    @Get('ready')
    ready() {
        return this.osintProxy.get('/ready');
    }

    @Get('resolve-identity')
    resolveIdentity(@Query() query: Record<string, unknown>) {
        return this.osintProxy.get('/resolve_identity', query);
    }

    @Post('resolve-identity-intake')
    @UseInterceptors(
        FileInterceptor('resume', {
            storage: memoryStorage(),
            limits: { fileSize: 25 * 1024 * 1024 },
        }),
    )
    resolveIdentityIntake(
        @UploadedFile() resume: Express.Multer.File | undefined,
        @Body() body: Record<string, unknown>,
    ) {
        return this.osintProxy.resolveIdentityIntake({ resume, body });
    }

    @Get('search-username-filtered')
    searchUsernameFiltered(@Query() query: Record<string, unknown>) {
        return this.osintProxy.get('/search_username_filtered', query);
    }

    @Get('search-github')
    searchGithub(@Query() query: Record<string, unknown>) {
        return this.osintProxy.get('/search_github', query);
    }

    @Get('search-academic')
    searchAcademic(@Query() query: Record<string, unknown>) {
        return this.osintProxy.get('/search_academic', query);
    }
}
