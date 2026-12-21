import { Module } from '@nestjs/common';
import { JwtModule } from 'src/engine/core-modules/jwt/jwt.module';
import { PermissionsModule } from 'src/engine/metadata-modules/permissions/permissions.module';
import { WebsiteSubmissionsController } from './website-submissions.controller';
import { WebsiteSubmissionsService } from './website-submissions.service';

@Module({
  imports: [JwtModule, PermissionsModule],
  controllers: [WebsiteSubmissionsController],
  providers: [WebsiteSubmissionsService],
})
export class WebsiteSubmissionsModule {}
