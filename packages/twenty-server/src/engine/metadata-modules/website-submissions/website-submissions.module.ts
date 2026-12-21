import { Module } from '@nestjs/common';
import { CacheLockModule } from 'src/engine/core-modules/cache-lock/cache-lock.module';
import { JwtModule } from 'src/engine/core-modules/jwt/jwt.module';
import { PermissionsModule } from 'src/engine/metadata-modules/permissions/permissions.module';
import { WebsiteSubmissionsController } from './website-submissions.controller';
import { WebsiteSubmissionsService } from './website-submissions.service';

@Module({
  imports: [CacheLockModule, JwtModule, PermissionsModule],
  controllers: [WebsiteSubmissionsController],
  providers: [WebsiteSubmissionsService],
  exports: [WebsiteSubmissionsService],
})
export class WebsiteSubmissionsModule {}
