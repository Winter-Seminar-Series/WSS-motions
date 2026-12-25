import React from "react";
import { YOUTUBE_FORMAT, planeTransform, type Camera } from "./camera";

/** A flat layer of the scene, laid out in final-frame pixels and seen by the camera from its depth. */
export const Plane: React.FC<{ camera: Camera; depth: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ camera, depth, style, children }) => (
  <div style={{ position: "absolute", left: 0, top: 0, ...YOUTUBE_FORMAT, transformOrigin: "0 0", transform: planeTransform(camera, depth), ...style }}>{children}</div>
);
