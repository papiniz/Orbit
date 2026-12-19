#!/usr/bin/env node
import { runCli } from '../apps/cli/commands.mjs';

runCli(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code ?? 0;
  })
  .catch((error) => {
    console.error(`ORBIT error: ${error.message}`);
    process.exitCode = 1;
  });
