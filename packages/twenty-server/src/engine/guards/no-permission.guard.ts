import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';

// Guard that explicitly marks an endpoint as NOT requiring permission checks
// This guard always returns true and serves as explicit documentation that
// the endpoint intentionally bypasses standard permission validation
@Injectable()
export class NoPermissionGuard implements CanActivate {
  canActivate(_context: ExecutionContext): boolean {
    return true;
  }
}
