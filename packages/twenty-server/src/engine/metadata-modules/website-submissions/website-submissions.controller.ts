import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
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
import { ApiPath } from 'twenty-shared/types';
import { z } from 'zod';

import { AuthRestApiExceptionFilter } from 'src/engine/core-modules/auth/filters/auth-rest-api-exception.filter';
import { JwtTokenTypeEnum } from 'src/engine/core-modules/auth/types/jwt-token-type.enum';
import { JwtWrapperService } from 'src/engine/core-modules/jwt/services/jwt-wrapper.service';
import { AuthPrincipalGuard } from 'src/engine/guards/auth-principal.guard';
import { CustomPermissionGuard } from 'src/engine/guards/custom-permission.guard';
import {
  marketingUrl,
  submissionQuery,
  triagePatch,
  WebsiteIntake,
} from './website-intake';
import { WebsiteSubmissionsService } from './website-submissions.service';

const parse = <TValue>(schema: z.ZodType<TValue>, input: unknown) => {
  const result = schema.safeParse(input);
  if (!result.success) throw new BadRequestException();
  return result.data;
};
const uuid = z.uuid();
const assign = z.strictObject({ assigneeId: uuid });
const owner = z.strictObject({ followUpOwnerId: uuid.nullable() });
const deal = z.strictObject({
  name: z.string().trim().min(1).max(200).optional(),
  ownerId: uuid.optional(),
});

@Controller(`${ApiPath.Rest}/metadata/website-submissions`)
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
export class WebsiteSubmissionsController {
  constructor(
    private readonly jwt: JwtWrapperService,
    private readonly service: WebsiteSubmissionsService,
  ) {}

  private async intake(request: Request) {
    const url = marketingUrl();
    const bearer = this.jwt.extractJwtFromRequest()(request);
    if (bearer) return new WebsiteIntake(url, bearer);

    // REST middleware has resolved the opaque session. Its cookie must never leave Scope.
    const {
      user,
      workspaceId,
      userWorkspaceId,
      workspaceMemberId,
      authProvider,
      authenticatedAt,
    } = request;
    if (
      !authenticatedAt ||
      !user ||
      !workspaceId ||
      !userWorkspaceId ||
      !workspaceMemberId ||
      !authProvider
    )
      throw new ForbiddenException();
    const token = await this.jwt.signAsyncOrThrow(
      {
        type: JwtTokenTypeEnum.ACCESS,
        sub: user.id,
        userId: user.id,
        workspaceId,
        userWorkspaceId,
        workspaceMemberId,
        authProvider,
      },
      { expiresIn: 60 },
    );
    return new WebsiteIntake(url, token);
  }

  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Req() request: Request, @Query() query: unknown) {
    const filters = parse(submissionQuery, query);
    const page = await (await this.intake(request)).list(filters);
    return { ...page, ...(await this.service.enrich(page.submissions)) };
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  async detail(@Req() request: Request, @Param('id') id: string) {
    const item = await (await this.intake(request)).find(parse(uuid, id));
    return { submission: (await this.service.enrich([item])).submissions[0] };
  }

  @Patch(':id/triage')
  @Header('Cache-Control', 'private, no-store')
  async triage(
    @Req() request: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const patch = parse(triagePatch, body);
    const intake = await this.intake(request);
    return this.service.triage(intake, parse(uuid, id), patch);
  }

  @Post(':id/assign')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  async assign(
    @Req() request: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const { assigneeId } = parse(assign, body);
    return this.service.assign(
      await this.intake(request),
      parse(uuid, id),
      assigneeId,
    );
  }

  @Post(':id/deal')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  async deal(
    @Req() request: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const input = parse(deal, body);
    return this.service.deal(
      await this.intake(request),
      parse(uuid, id),
      input,
    );
  }

  @Post(':id/requeue')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  async requeue(
    @Req() request: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    parse(z.strictObject({}).optional(), body);
    return this.service.requeue(await this.intake(request), parse(uuid, id));
  }

  @Patch('forms/:formId/owner')
  @Header('Cache-Control', 'private, no-store')
  async owner(@Param('formId') formId: string, @Body() body: unknown) {
    marketingUrl();
    return this.service.owner(
      parse(uuid, formId),
      parse(owner, body).followUpOwnerId,
    );
  }
}
