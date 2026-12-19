import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createOrbitServer } from '../dashboard/server.mjs';

const port = Number.parseInt(process.env.ORBIT_PORT || '4177', 10);
const host = '127.0.0.1';
const url = `http://${host}:${port}`;

const server = createOrbitServer();
server.listen(port, host, () => {
  console.log(`ORBIT Desktop listening on ${url}`);
  const browserCandidates = process.platform === 'win32'
    ? [
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      ]
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
      : ['/usr/bin/google-chrome', '/usr/bin/chromium'];

  const appBrowser = browserCandidates.find((p) => fs.existsSync(p));
  if (appBrowser) {
    spawn(appBrowser, [`--app=${url}`, '--window-size=1360,860'], { detached: true, stdio: 'ignore' }).unref();
  } else {
    console.log(`Open ${url} in your browser.`);
  }
});
