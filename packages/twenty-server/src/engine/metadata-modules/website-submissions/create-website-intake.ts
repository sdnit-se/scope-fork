import { ForbiddenException } from '@nestjs/common';
import { type Request } from 'express';
import { JwtTokenTypeEnum } from 'src/engine/core-modules/auth/types/jwt-token-type.enum';
import { type JwtWrapperService } from 'src/engine/core-modules/jwt/services/jwt-wrapper.service';
import { marketingUrl, WebsiteIntake } from './website-intake';

export const createWebsiteIntake = async (
  request: Request,
  jwt: JwtWrapperService,
  signal?: AbortSignal,
) => {
  const url = marketingUrl();
  const bearer = jwt.extractJwtFromRequest()(request);
  if (bearer) return new WebsiteIntake(url, bearer, signal);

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
  const token = await jwt.signAsyncOrThrow(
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
  return new WebsiteIntake(url, token, signal);
};
