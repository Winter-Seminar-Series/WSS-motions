import type { SpeakerSummary } from "./templates/types";

/** Preserve the site's career order, without repeating the current organization or duplicate entries. */
export function previousOrganizations(speaker: SpeakerSummary) {
  const normalize = (name: string) => name.trim().toLowerCase();
  const seen = new Set([normalize(speaker.institution), normalize(speaker.organization)]);
  return speaker.career.filter((organization) => {
    const name = normalize(organization.name);
    if (seen.has(name)) return false;
    seen.add(name);
    return true;
  });
}
