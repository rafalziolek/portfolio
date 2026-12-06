// One-time Spotify authorisation for the "last song" line.
//
// 1. Put SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in .env.local
// 2. Run: node scripts/spotify-auth.mjs
// 3. Approve in the browser. The refresh token is written to .env.local
//    (git-ignored) and is never printed.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';

const ENV = new URL('../.env.local', import.meta.url);
const REDIRECT = 'http://127.0.0.1:8888/callback';
const SCOPES = 'user-read-currently-playing user-read-recently-played';

const readEnv = () => {
  try {
    return readFileSync(ENV, 'utf8');
  } catch {
    return '';
  }
};

const env = Object.fromEntries(
  readEnv()
    .split('\n')
    .map((line) => line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/))
    .filter(Boolean)
    .map(([, key, value]) => [key, value.replace(/^["']|["']$/g, '')])
);

const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret } = env;
if (!id || !secret) {
  console.error('Add SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET to .env.local first.');
  process.exit(1);
}

const state = randomBytes(16).toString('hex');
const authUrl =
  'https://accounts.spotify.com/authorize?' +
  new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: REDIRECT, scope: SCOPES, state });

const server = createServer(async (req, res) => {
  const url = new URL(req.url, REDIRECT);
  if (url.pathname !== '/callback') return res.writeHead(404).end();

  const code = url.searchParams.get('code');
  if (!code || url.searchParams.get('state') !== state) {
    res.writeHead(400).end('Authorisation failed. Check the terminal.');
    console.error('Authorisation failed:', url.searchParams.get('error') ?? 'state mismatch');
    return server.close();
  }

  const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT }),
  });
  const data = await tokenRes.json();
  if (!data.refresh_token) {
    res.writeHead(500).end('Token exchange failed. Check the terminal.');
    console.error('Token exchange failed:', data.error_description ?? data.error ?? tokenRes.status);
    return server.close();
  }

  const lines = readEnv()
    .split('\n')
    .filter((line) => line && !line.startsWith('SPOTIFY_REFRESH_TOKEN='));
  lines.push(`SPOTIFY_REFRESH_TOKEN=${data.refresh_token}`);
  writeFileSync(ENV, lines.join('\n') + '\n');

  res.writeHead(200, { 'Content-Type': 'text/plain' }).end('Done. You can close this tab.');
  console.log('Saved SPOTIFY_REFRESH_TOKEN to .env.local. Restart the dev server.');
  server.close();
});

server.listen(8888, '127.0.0.1', () => {
  console.log('Opening Spotify to authorise…');
  execFile('open', [authUrl]);
});
