// Extensions where Twenty intentionally deviates from the IANA-standard mime
// mapping returned by mrmime. Twenty's storage layer persists these values
// instead of mrmime's output (or instead of throwing in the case of `.ts`).
//
// Why each entry exists:
//   - ts/tsx:    IANA registers `.ts` as `video/mp2t` (MPEG-2 Transport Stream),
//                which predates TypeScript. `.tsx` is unregistered. Twenty uses
//                the developer-tooling convention `application/typescript`.
export const TWENTY_MIME_POLICY: Record<string, string> = {
  ts: 'application/typescript',
  tsx: 'application/typescript',
};
