import { type Location, type NonIndexRouteObject } from 'react-router-dom';

export type WorkspaceSurfaceType = 'main' | 'side-panel';

export type WorkspaceRouteHandle = {
  workspaceSurfaces: readonly WorkspaceSurfaceType[];
  /** What stands above the page in the side panel, unless whoever opens it says something else. */
  titleBeside?: () => string;
  isLocationExpandableFromSidePanel?:
    boolean | ((args: { location: Partial<Location> | string }) => boolean);
};

export type WorkspaceRouteObject = Omit<
  NonIndexRouteObject,
  'children' | 'handle'
> & {
  children?: WorkspaceRouteObject[];
  handle?: WorkspaceRouteHandle;
};
