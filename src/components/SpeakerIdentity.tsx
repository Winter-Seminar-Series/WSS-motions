import React, { useId } from "react";
import { presenterColors } from "../brand/presentations";
import { LogoTile, Portrait } from "./Brand";
import type { SpeakerSummary } from "../templates/types";

/** The presenter-card portrait with its inset institution seal. `radius` rounds the corners (24px by default). */
export const SpeakerIdentity: React.FC<{ speaker: SpeakerSummary; size: number; width?: number; zoom?: number; radius?: number; sealScale?: number; top?: boolean }> = ({ speaker, size, width = size, zoom = 1, radius = 24, sealScale = 1, top = false }) => {
  const edge = Math.min(width, size) * sealScale * (speaker.sealScale ?? 1); // `sealScale` shrinks the seal and its band together
  const badge = Math.round(edge * 0.25);
  const bandHeight = Math.round(edge * 0.33);
  const inset = Math.round((bandHeight - badge) / 2);
  const bandGradient = useId();
  const institution = speaker.institution || speaker.organization;
  return (
    <div style={{ position: "relative", width, height: size, flexShrink: 0 }}>
      <Portrait src={speaker.photo} name={speaker.name} size={size} radius={radius} zoom={zoom} top={top} style={{ width, boxShadow: "0 0 0 2px #F9EFD17A, 0 8px 20px #2A0F0B45" }} />
      {institution && (
        <div title={institution} style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: radius }}>
          <svg viewBox="0 0 100 52" preserveAspectRatio="none" width={edge * 0.59} height={bandHeight} style={{ position: "absolute", left: 0, bottom: 0 }} aria-hidden="true">
            <defs>
              <linearGradient id={bandGradient} x1="0" y1="0" x2="0" y2="1">
                <stop stopColor={presenterColors.terracotta} />
                <stop offset="0.606" stopColor={presenterColors.maroon} />
              </linearGradient>
            </defs>
            <path d="M0 1H46C71 1 72 52 100 52H0Z" fill={`url(#${bandGradient})`} stroke={presenterColors.cream} strokeWidth={1.2} />
          </svg>
          <LogoTile src={speaker.orgLogo} name={institution} size={badge} style={{ position: "absolute", left: inset + 3, bottom: inset, borderRadius: "50%" }} />
        </div>
      )}
    </div>
  );
};
