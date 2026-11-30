import type { Diagnostic } from "../domain/diagnostics";
import type { ArrangementVariant } from "../domain/project";

/** `details.reason` of the diagnostic the import migration attaches when it resets a superseded WAG variant. */
export const WAG_AUTHORITY_SUPERSEDED_REASON = "WAG_AUTHORITY_SUPERSEDED";

/**
 * The "regenerate needed" notice for the workspace: the migration diagnostic of a variant that import reset to
 * `empty` because it was generated under a superseded WAG grammar. A variant in any other lifecycle has current
 * artifacts, so it yields no notice even if it carries a diagnostic with the same reason. A blocked regeneration
 * leaves the variant `empty` with its diagnostics, so the notice stays until a generation succeeds.
 */
export function regenerationNeededNotice(variant: ArrangementVariant | undefined): Diagnostic | undefined {
  if (variant?.lifecycle !== "empty") return undefined;
  return variant.diagnostics.find((diagnostic) => diagnostic.details?.reason === WAG_AUTHORITY_SUPERSEDED_REASON);
}
