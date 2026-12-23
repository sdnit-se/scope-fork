import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';

// Guard that explicitly marks an endpoint as having custom permission logic
// This guard always returns true and serves as documentation that the endpoint
// has custom permission checks implemented within the resolver method itself
@Injectable()
export class CustomPermissionGuard implements CanActivate {
  canActivate(_context: ExecutionContext): boolean {
    return true;
  }
}
