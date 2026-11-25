/**
 * Shared OCC → Flow → domain sequence (no distributed TX).
 * Callers supply claim / advance / mutate; this enforces ordering only.
 */
import { DomainError } from "../common/errors";

export async function runClaimedFlowDecision<T>(input: {
  claim: () => Promise<number>;
  advanceFlow: () => Promise<unknown>;
  mutateDomain: (claimedRowVersion: number) => Promise<T>;
  onFlowAbort?: (error: unknown) => Promise<void>;
  onDomainDesync?: (error: unknown) => Promise<void>;
}): Promise<T> {
  const claimedVersion = await input.claim();
  try {
    await input.advanceFlow();
  } catch (error) {
    await input.onFlowAbort?.(error);
    throw error;
  }
  try {
    return await input.mutateDomain(claimedVersion);
  } catch (error) {
    await input.onDomainDesync?.(error);
    if (error instanceof DomainError) throw error;
    throw new DomainError(
      "فلو پیش رفت ولی ثبت دامنه ناموفق بود؛ صفحه را تازه کنید و دوباره تلاش کنید",
      409,
      "FLOW_DOMAIN_DESYNC",
    );
  }
}
