import { Config } from "@remotion/cli/config";
import { existsSync } from "fs";
import { cpus } from "os";

Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(95);
Config.setOverwriteOutput(true);
// Multicore by default: one render worker per logical CPU, capped at 8 (each worker is a headless Chrome tab).
// Override per run with --concurrency=<n>.
Config.setConcurrency(Math.min(8, Math.max(1, cpus().length)));

// Remotion's bundled chrome-headless-shell crashes on this macOS (its child processes can't
// find icudtl.dat → "Target closed" / hang at "Getting composition"). Use the installed Chrome.
const systemChrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
if (existsSync(systemChrome)) {
  Config.setBrowserExecutable(systemChrome);
  Config.setChromeMode("chrome-for-testing");
}
