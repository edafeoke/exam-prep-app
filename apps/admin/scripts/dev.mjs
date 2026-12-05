import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadEnvFile } from 'node:process';

loadEnvFile(fileURLToPath(new URL('../../../.env', import.meta.url)));
const cli = createRequire(import.meta.url).resolve('next/dist/bin/next');
process.argv.splice(1, 1, cli, 'dev', '--hostname', '127.0.0.1');
await import(pathToFileURL(cli).href);
