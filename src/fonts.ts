import { continueRender, delayRender, staticFile } from "remotion";

// Bundled variable fonts licensed under the SIL OFL.
const faces: [family: string, file: string, weight: string][] = [
  ["Manrope", "fonts/Manrope-Variable.ttf", "200 800"],
  ["Raleway", "fonts/Raleway-Variable.ttf", "100 900"],
  ["JetBrains Mono", "fonts/JetBrainsMono-Variable.ttf", "100 800"],
];

let loaded = false;

export const loadFonts = () => {
  if (loaded) return;
  loaded = true;
  const handle = delayRender("Loading fonts");
  Promise.all(
    faces.map(async ([family, file, weight]) => {
      const face = new FontFace(family, `url(${staticFile(file)})`, { weight });
      await face.load();
      document.fonts.add(face);
    }),
  )
    .then(() => continueRender(handle))
    .catch((err) => {
      console.error(err);
      continueRender(handle);
    });
};
