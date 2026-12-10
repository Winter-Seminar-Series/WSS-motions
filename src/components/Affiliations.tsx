import React from "react";
import { previousOrganizations } from "../career";
import { useFrameLayout } from "../format";
import type { SpeakerSummary } from "../templates/types";
import { LogoTile } from "./Brand";

/** Large career marks in the website's order; the current logo belongs on the portrait. */
export const Affiliations: React.FC<{ speaker: SpeakerSummary; compact?: boolean; size?: number }> = ({ speaker, compact = false, size: given }) => {
  const L = useFrameLayout();
  const size = given ?? (compact ? L.pick(52, 44) : L.pick(64, 48));
  return <div aria-label="Previous organizations" style={{ display: "flex", flexWrap: "wrap", justifyContent: compact ? "center" : "flex-start", alignItems: "center", gap: 8 }}>
    {previousOrganizations(speaker).map((organization) => <div key={organization.name} title={organization.name}>
      <LogoTile src={organization.logo} name={organization.name} size={size} style={{ borderRadius: 14 }} />
    </div>)}
  </div>;
};
