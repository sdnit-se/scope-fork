/** A colleague as lists of people show them. */
export type PartialWorkspaceMember = {
  id: string;
  name: { firstName: string; lastName: string };
  userEmail: string;
  userId: string;
  userWorkspaceId: string;
};
