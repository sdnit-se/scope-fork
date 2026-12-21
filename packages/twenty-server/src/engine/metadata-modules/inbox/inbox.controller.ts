import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { type Request } from 'express';
import {
  ApiPath,
  inboxItemKey,
  inboxItemKind,
  inboxItemPatchSchema,
  inboxView,
} from 'twenty-shared/types';
import { z } from 'zod';
import { AuthRestApiExceptionFilter } from 'src/engine/core-modules/auth/filters/auth-rest-api-exception.filter';
import { AuthPrincipalGuard } from 'src/engine/guards/auth-principal.guard';
import { CustomPermissionGuard } from 'src/engine/guards/custom-permission.guard';
import { InboxService } from './inbox.service';

const filters = z.strictObject({
  view: inboxView.default('active'),
  kind: inboxItemKind.optional(),
});
const parse = <TValue>(schema: z.ZodType<TValue>, input: unknown) => {
  const result = schema.safeParse(input);
  if (!result.success) throw new BadRequestException();
  return result.data;
};

@Controller(`${ApiPath.Rest}/metadata/inbox`)
@UseGuards(
  AuthPrincipalGuard({
    userSession: {
      standard: true,
      impersonated: false,
      playground: false,
      workspaceAgnostic: false,
    },
    apiKey: false,
    oauthClient: false,
    application: false,
  }),
  CustomPermissionGuard,
)
@UseFilters(AuthRestApiExceptionFilter)
export class InboxController {
  constructor(private readonly service: InboxService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  list(@Req() request: Request, @Query() query: unknown) {
    return this.service.list(request, parse(filters, query));
  }

  @Get('summary')
  @Header('Cache-Control', 'private, no-store')
  async summary(@Req() request: Request) {
    const { counts, warnings } = await this.service.list(
      request,
      { view: 'active' },
      true,
    );
    return { unreadCount: counts.unread, ...(warnings.length && { warnings }) };
  }

  @Patch(':itemKey')
  @HttpCode(204)
  async patch(@Param('itemKey') key: string, @Body() body: unknown) {
    const patch = parse(inboxItemPatchSchema, body);
    if (
      patch.action === 'snooze' &&
      Date.parse(patch.snoozedUntil ?? '') <= Date.now()
    )
      throw new BadRequestException();
    await this.service.patch(parse(inboxItemKey, key), patch);
  }

  @Post('tasks/:taskId/complete')
  @HttpCode(204)
  async complete(@Param('taskId') taskId: string) {
    await this.service.complete(parse(z.uuid(), taskId));
  }
}
