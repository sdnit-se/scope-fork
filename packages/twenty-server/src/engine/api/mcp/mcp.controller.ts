import {
  All,
  Controller,
  Injectable,
  Req,
  Res,
  UseFilters,
  UseGuards,
} from '@nestjs/common';

import { ModuleRef } from '@nestjs/core';
import { AbstractGraphQLDriver } from '@nestjs/graphql';

import { YogaDriver } from '@graphql-yoga/nestjs';
import { type Request, type Response } from 'express';
import { Readable } from 'node:stream';
import { type ReadableStream } from 'node:stream/web';
import { ApiPath } from 'twenty-shared/types';
import { isNonEmptyString } from '@sniptt/guards';
import { isDefined } from 'twenty-shared/utils';

import { CommonCreateManyQueryRunnerService } from 'src/engine/api/common/common-query-runners/common-create-many-query-runner/common-create-many-query-runner.service';
import { CommonDeleteManyQueryRunnerService } from 'src/engine/api/common/common-query-runners/common-delete-many-query-runner.service';
import { CommonDeleteOneQueryRunnerService } from 'src/engine/api/common/common-query-runners/common-delete-one-query-runner.service';
import { CommonDestroyManyQueryRunnerService } from 'src/engine/api/common/common-query-runners/common-destroy-many-query-runner.service';
import { CommonDestroyOneQueryRunnerService } from 'src/engine/api/common/common-query-runners/common-destroy-one-query-runner.service';
import { CommonFindManyQueryRunnerService } from 'src/engine/api/common/common-query-runners/common-find-many-query-runner.service';
import { CommonRestoreManyQueryRunnerService } from 'src/engine/api/common/common-query-runners/common-restore-many-query-runner.service';
import { CommonUpdateManyQueryRunnerService } from 'src/engine/api/common/common-query-runners/common-update-many-query-runner.service';
import { CommonUpdateOneQueryRunnerService } from 'src/engine/api/common/common-query-runners/common-update-one-query-runner.service';
import { McpAuthGuard } from 'src/engine/api/mcp/guards/mcp-auth.guard';
import { type McpCaller, makeMcpHandler } from 'src/engine/api/mcp/mcp.toolkit';
import { AuthRestApiExceptionFilter } from 'src/engine/core-modules/auth/filters/auth-rest-api-exception.filter';
import { buildWorkspaceAuthContextFromRequest } from 'src/engine/core-modules/auth/utils/build-workspace-auth-context-from-request.util';
import { CommonApiContextBuilderService } from 'src/engine/core-modules/record-crud/services/common-api-context-builder.service';
import { SearchService } from 'src/engine/core-modules/search/services/search.service';
import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';
import { isRequestOriginAllowed } from 'src/engine/core-modules/user-session/utils/is-request-origin-allowed.util';
import { AuthPrincipalGuard } from 'src/engine/guards/auth-principal.guard';
import { NoPermissionGuard } from 'src/engine/guards/no-permission.guard';
import { WorkspaceNotSuspendedGuard } from 'src/engine/guards/workspace-not-suspended.guard';
import { WorkspaceManyOrAllFlatEntityMapsCacheService } from 'src/engine/metadata-modules/flat-entity/services/workspace-many-or-all-flat-entity-maps-cache.service';

// A request-scoped filter makes the controller request-scoped, so the MCP server lives here.
@Injectable()
export class McpHandler {
  readonly serve: ReturnType<typeof makeMcpHandler>;

  constructor(
    private readonly moduleRef: ModuleRef,
    context: CommonApiContextBuilderService,
    find: CommonFindManyQueryRunnerService,
    create: CommonCreateManyQueryRunnerService,
    update: CommonUpdateManyQueryRunnerService,
    remove: CommonDeleteManyQueryRunnerService,
    destroy: CommonDestroyManyQueryRunnerService,
    restore: CommonRestoreManyQueryRunnerService,
    updateOne: CommonUpdateOneQueryRunnerService,
    removeOne: CommonDeleteOneQueryRunnerService,
    destroyOne: CommonDestroyOneQueryRunnerService,
    search: SearchService,
    maps: WorkspaceManyOrAllFlatEntityMapsCacheService,
  ) {
    this.serve = makeMcpHandler({
      context,
      find,
      create,
      many: { update, remove, destroy, restore },
      one: { update: updateOne, remove: removeOne, destroy: destroyOne },
      search,
      maps,
    });
  }

  metadata =
    (request: Request, response: Response): McpCaller['metadata'] =>
    async (operation) => {
      const api = this.moduleRef
        .get(AbstractGraphQLDriver, { strict: false, each: true })
        .filter((driver) => driver instanceof YogaDriver)
        .map((driver) => driver['yoga'])
        .find(
          ({ graphqlEndpoint }) => graphqlEndpoint === `/${ApiPath.Metadata}`,
        );

      if (!isDefined(api)) {
        throw new Error('The metadata API is not running');
      }

      const answer = await api.fetch(
        `http://localhost/${ApiPath.Metadata}`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(operation),
        },
        { req: request, res: response },
      );

      return answer.json();
    };
}

@Controller(ApiPath.Mcp)
@UseGuards(
  McpAuthGuard,
  AuthPrincipalGuard({
    userSession: {
      standard: true,
      impersonated: true,
      playground: true,
      workspaceAgnostic: false,
    },
    apiKey: true,
    oauthClient: true,
    application: { withUser: true, withoutUser: true, withAgent: true },
  }),
  WorkspaceNotSuspendedGuard,
  NoPermissionGuard,
)
@UseFilters(AuthRestApiExceptionFilter)
export class McpController {
  constructor(
    private readonly mcp: McpHandler,
    private readonly twentyConfigService: TwentyConfigService,
  ) {}

  @All()
  async serve(@Req() request: Request, @Res() response: Response) {
    const origin = request.headers.origin;

    // The MCP transport spec requires refusing a foreign Origin whatever the credential (DNS rebinding).
    if (
      isNonEmptyString(origin) &&
      !isRequestOriginAllowed({
        origin,
        request,
        twentyConfigService: this.twentyConfigService,
      })
    ) {
      response.status(403).json({
        statusCode: 403,
        messages: ['Request origin is not allowed'],
        error: 'ORIGIN_NOT_ALLOWED',
      });

      return;
    }

    const aborted = new AbortController();
    const headers = new Headers();

    for (let index = 0; index < request.rawHeaders.length; index += 2) {
      if (
        !/^(content-length|transfer-encoding|origin)$/i.test(
          request.rawHeaders[index],
        )
      ) {
        headers.append(
          request.rawHeaders[index],
          request.rawHeaders[index + 1],
        );
      }
    }
    response.on('close', () => response.writableFinished || aborted.abort());
    const text = (value: unknown) =>
      typeof value === 'string' ? value : undefined;

    request.mcpMethod = text(request.body?.method);
    request.mcpToolName = text(request.body?.params?.name);

    const answer = await this.mcp.serve(
      new Request(new URL(request.originalUrl, 'http://localhost'), {
        method: request.method,
        headers,
        body:
          request.method === 'POST' ? JSON.stringify(request.body) : undefined,
        signal: aborted.signal,
      }),
      {
        authContext: buildWorkspaceAuthContextFromRequest(request),
        metadata: this.mcp.metadata(request, response),
      },
    );

    response.status(answer.status).setHeaders(answer.headers);

    if (isDefined(answer.body)) {
      Readable.fromWeb(answer.body as ReadableStream).pipe(response);
    } else {
      response.end();
    }
  }
}
