import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const model = '@cf/black-forest-labs/flux-1-schnell';
const maxBodyBytes = 16 * 1024;
const port = 4173;
const staticFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
]);

function sendJson(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(JSON.stringify(body));
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBodyBytes) {
      const error = new Error('Request body is too large.');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('Request body must be valid JSON.');
    error.statusCode = 400;
    throw error;
  }
}

async function generateImage(request, response) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    sendJson(response, 415, { error: 'Send a JSON request body.' });
    return;
  }

  const body = await readJsonBody(request);
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  const steps = body.steps;

  if (prompt.length === 0 || prompt.length > 2048) {
    sendJson(response, 400, { error: 'Enter a prompt from 1 to 2048 characters.' });
    return;
  }

  if (!Number.isInteger(steps) || steps < 1 || steps > 8) {
    sendJson(response, 400, { error: 'Steps must be a whole number from 1 to 8.' });
    return;
  }

  const accountId = process.env.CLOUDFLARE_ACC_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) {
    sendJson(response, 503, {
      error: 'Cloudflare is not configured. Set CLOUDFLARE_ACC_ID and CLOUDFLARE_API_TOKEN in .env.',
    });
    return;
  }

  let cloudflareResponse;
  try {
    cloudflareResponse = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prompt, steps }),
      },
    );
  } catch (error) {
    console.error('Cloudflare request failed:', error);
    sendJson(response, 502, { error: 'Could not reach Cloudflare. Check your connection and try again.' });
    return;
  }

  let result;
  try {
    result = await cloudflareResponse.json();
  } catch (error) {
    console.error('Cloudflare returned an unreadable response:', error);
    sendJson(response, 502, { error: 'Cloudflare returned an unreadable response. Try again.' });
    return;
  }

  if (!result || typeof result !== 'object') {
    sendJson(response, 502, { error: 'Cloudflare returned an unreadable response. Try again.' });
    return;
  }

  if (!cloudflareResponse.ok || result.success === false) {
    const message = Array.isArray(result.errors)
      ? result.errors.map((item) => item?.message).filter(Boolean).join(' ')
      : '';
    sendJson(response, 502, {
      error: message || `Cloudflare could not generate the image (HTTP ${cloudflareResponse.status}).`,
    });
    return;
  }

  if (typeof result.result?.image !== 'string' || result.result.image.length === 0) {
    sendJson(response, 502, { error: 'Cloudflare did not return an image. Try again.' });
    return;
  }

  sendJson(response, 200, {
    image: `data:image/jpeg;base64,${result.result.image}`,
  });
}

async function handleRequest(request, response) {
  const url = new URL(request.url, 'http://localhost');

  if (url.pathname === '/api/generate') {
    if (request.method !== 'POST') {
      response.writeHead(405, { Allow: 'POST', 'X-Content-Type-Options': 'nosniff' });
      response.end();
      return;
    }

    try {
      await generateImage(request, response);
    } catch (error) {
      const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
      if (status === 500) console.error('Image generation request failed:', error);
      sendJson(response, status, {
        error: status === 500 ? 'The request could not be completed. Try again.' : error.message,
      });
    }
    return;
  }

  if (request.method !== 'GET') {
    response.writeHead(405, { Allow: 'GET', 'X-Content-Type-Options': 'nosniff' });
    response.end();
    return;
  }

  const file = staticFiles.get(url.pathname);
  if (!file) {
    response.writeHead(404, { 'X-Content-Type-Options': 'nosniff' });
    response.end('Not found');
    return;
  }

  try {
    const content = await readFile(join(root, file[0]));
    response.writeHead(200, {
      'Content-Type': file[1],
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    });
    response.end(content);
  } catch (error) {
    console.error('Could not serve the application:', error);
    response.writeHead(500, { 'X-Content-Type-Options': 'nosniff' });
    response.end('The application could not be served.');
  }
}

createServer((request, response) => {
  void handleRequest(request, response).catch((error) => {
    console.error('Unhandled server error:', error);
    if (!response.headersSent) {
      sendJson(response, 500, { error: 'The request could not be completed. Try again.' });
    } else {
      response.destroy();
    }
  });
}).listen(port, '127.0.0.1', () => {
  console.log(`Flux Image Studio is running at http://127.0.0.1:${port}`);
});
