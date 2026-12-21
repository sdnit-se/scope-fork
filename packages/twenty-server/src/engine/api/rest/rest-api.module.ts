import { InboxModule } from 'src/engine/metadata-modules/inbox/inbox.module';
import { WebsiteSubmissionsModule } from 'src/engine/metadata-modules/website-submissions/website-submissions.module';
import { Module } from '@nestjs/common';

import { RestApiCoreModule } from 'src/engine/api/rest/core/rest-api-core.module';

@Module({
  imports: [InboxModule, WebsiteSubmissionsModule, RestApiCoreModule],
})
export class RestApiModule {}
