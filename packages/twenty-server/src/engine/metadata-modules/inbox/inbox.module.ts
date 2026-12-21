import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CacheLockModule } from 'src/engine/core-modules/cache-lock/cache-lock.module';
import { JwtModule } from 'src/engine/core-modules/jwt/jwt.module';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { ConnectedAccountMetadataModule } from 'src/engine/metadata-modules/connected-account/connected-account-metadata.module';
import { PermissionsModule } from 'src/engine/metadata-modules/permissions/permissions.module';
import { WebsiteSubmissionsModule } from 'src/engine/metadata-modules/website-submissions/website-submissions.module';
import { InboxController } from './inbox.controller';
import { InboxService } from './inbox.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserWorkspaceEntity]),
    WebsiteSubmissionsModule,
    ConnectedAccountMetadataModule,
    PermissionsModule,
    JwtModule,
    CacheLockModule,
  ],
  controllers: [InboxController],
  providers: [InboxService],
})
export class InboxModule {}
