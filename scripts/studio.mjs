import { spawn } from 'node:child_process';
import { withRemotionInput } from './remotion-input.mjs';
import { loadWssContent } from './wss-api.mjs';
import sources from '../data/sources.json' with { type: 'json' };
import roles from '../data/roles.json' with { type: 'json' };

try {
  const content = await loadWssContent(sources, { roles });
  process.exitCode = await withRemotionInput(content, (props) => {
    const child = spawn(process.execPath, ['node_modules/@remotion/cli/remotion-cli.js', 'studio', '--props', props, ...process.argv.slice(2)], { stdio: 'inherit' });
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => child.kill(signal));
    return new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', (code, signal) => resolve(code ?? (signal === 'SIGINT' ? 130 : 1)));
    });
  });
} catch (error) {
  console.error(`Could not start WSS Studio: ${error.message}`);
  process.exitCode = 1;
}
