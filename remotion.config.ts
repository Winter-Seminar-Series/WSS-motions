import { Config } from "@remotion/cli/config";
import { existsSync } from "fs";

Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(95);
Config.setOverwriteOutput(true);
Config.setConcurrency(null);

// Remotion's bundled chrome-headless-shell crashes on this macOS (its child processes can't
// find icudtl.dat → "Target closed" / hang at "Getting composition"). Use the installed Chrome.
const systemChrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
if (existsSync(systemChrome)) {
  Config.setBrowserExecutable(systemChrome);
  Config.setChromeMode("chrome-for-testing");
}
