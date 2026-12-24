/** What the old program kept in the browser of whoever was signed in: who they are, what they may, and what the lists are called. */
const KEYS = [
  'lastVisitedObjectMetadataItemIdState',
  'lastVisitedViewPerObjectMetadataItemState',
  'ai/agentChatDraftsByThreadIdState',
  'companyEnrichmentState',
  'locale',
  'currentUserState',
  'currentWorkspaceState',
  'currentWorkspaceMemberState',
  'currentUserWorkspaceState',
  'isCookieAuthActiveState',
];

/** Forgets it. Scope asks the server each time a page opens, and keeps nothing of the kind. */
export const forgetBefore = () => {
  try {
    for (const key of Object.keys(window.localStorage))
      if (KEYS.includes(key) || key.startsWith('metadataStoreState__'))
        window.localStorage.removeItem(key);
    window.indexedDB?.deleteDatabase('twenty-front-metadata-store');
  } catch {
    // A browser that lets nobody keep anything has nothing to forget.
  }
};
