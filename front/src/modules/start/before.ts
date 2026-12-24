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

/**
 * What stands in this tab, such as a mail that is not sent yet or one that sorting has shown, is for whoever was signed in when it came
 * there. Says whether that was somebody else, and then it is gone.
 */
export const takeTab = (id: string) => {
  try {
    const before = window.sessionStorage.getItem('whose');
    if (before === id) return false;
    if (before !== null) window.sessionStorage.clear();
    window.sessionStorage.setItem('whose', id);

    return before !== null;
  } catch {
    return false;
  }
};
