import { WebsiteSubmissionsModule } from 'src/engine/metadata-modules/website-submissions/website-submissions.module';
import { Module } from '@nestjs/common';

import { RestApiCoreModule } from 'src/engine/api/rest/core/rest-api-core.module';

@Module({
  imports: [WebsiteSubmissionsModule, RestApiCoreModule],
})
export class RestApiModule {}
