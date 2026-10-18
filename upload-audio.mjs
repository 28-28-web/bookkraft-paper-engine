import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import https from 'https';
import crypto from 'crypto';

const ACCESS_KEY = process.env.R2_ACCESS_KEY_ID;
const SECRET_KEY = process.env.R2_SECRET_ACCESS_KEY;
const ENDPOINT  = process.env.R2_ENDPOINT;
const BUCKET    = process.env.R2_BUCKET || 'bookkraftai-assets';
const AUDIO_DIR = './audio';
const PREFIX    = 'audio/opf/'; // R2 path prefix
/* Browsers re-check a clip within the hour. Without this they guess a lifetime from
   Last-Modified, which kept an old clip for days after it was replaced. */
const CACHE_CONTROL = 'public, max-age=3600';

if (!ACCESS_KEY || !SECRET_KEY || !ENDPOINT) {
  console.error('Error: R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ENDPOINT not set in .env');
  process.exit(1);
}

// AWS Signature V4
function hmac(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function sign(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest('hex');
}

function getSignatureKey(secretKey, dateStamp, region, service) {
  const kDate    = hmac('AWS4' + secretKey, dateStamp);
  const kRegion  = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  return hmac(kService, 'aws4_request');
}

async function uploadFile(localPath, r2Key) {
  return new Promise((resolve, reject) => {
    const fileBuffer = fs.readFileSync(localPath);
    const fileSize   = fileBuffer.length;

    const url      = new URL(ENDPOINT);
    const host     = url.hostname;
    const now      = new Date();
    const amzDate  = now.toISOString().replace(/[:-]|\.\d{3}/g, '').slice(0, 15) + 'Z';
    const dateStamp = amzDate.slice(0, 8);
    const region   = 'auto';
    const service  = 's3';

    const payloadHash = crypto.createHash('sha256').update(fileBuffer).digest('hex');

    const canonicalUri     = `/${BUCKET}/${r2Key}`;
    const canonicalQuery   = '';
    const canonicalHeaders =
      `cache-control:${CACHE_CONTROL}\n` +
      `content-type:audio/mpeg\n` +
      `host:${host}\n` +
      `x-amz-content-sha256:${payloadHash}\n` +
      `x-amz-date:${amzDate}\n`;
    const signedHeaders = 'cache-control;content-type;host;x-amz-content-sha256;x-amz-date';

    const canonicalRequest = [
      'PUT', canonicalUri, canonicalQuery,
      canonicalHeaders, signedHeaders, payloadHash
    ].join('\n');

    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256', amzDate, credentialScope,
      crypto.createHash('sha256').update(canonicalRequest).digest('hex')
    ].join('\n');

    const signingKey = getSignatureKey(SECRET_KEY, dateStamp, region, service);
    const signature  = sign(signingKey, stringToSign);

    const authorization =
      `AWS4-HMAC-SHA256 Credential=${ACCESS_KEY}/${credentialScope}, ` +
      `SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const options = {
      hostname: host,
      path: canonicalUri,
      method: 'PUT',
      headers: {
        'Cache-Control': CACHE_CONTROL,
        'Content-Type': 'audio/mpeg',
        'Content-Length': fileSize,
        'x-amz-date': amzDate,
        'x-amz-content-sha256': payloadHash,
        'Authorization': authorization,
      },
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', d => body += d);
      res.on('end', () => {
        if (res.statusCode === 200 || res.statusCode === 201 || res.statusCode === 204) {
          resolve();
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${body}`));
        }
      });
    });

    req.on('error', reject);
    req.write(fileBuffer);
    req.end();
  });
}

async function main() {
  const start = parseInt(process.argv[2]) || 1;
  const end   = parseInt(process.argv[3]) || 100;

  console.log(`Uploading B${start}–B${end} to R2 bucket: ${BUCKET}/${PREFIX}\n`);

  for (let i = start; i <= end; i++) {
    const localPath = path.join(AUDIO_DIR, `B${i}.mp3`);
    if (!fs.existsSync(localPath)) {
      console.log(`⚠ B${i}.mp3 not found, skipping`);
      continue;
    }
    const r2Key = `${PREFIX}B${i}.mp3`;
    try {
      await uploadFile(localPath, r2Key);
      console.log(`✓ B${i}.mp3 → ${r2Key}`);
    } catch (err) {
      console.error(`✗ B${i}: ${err.message}`);
    }
    await new Promise(r => setTimeout(r, 200));
  }

  console.log(`\nDone. Files at: https://assets.bookkraftai.com/${PREFIX}B1.mp3 ... B100.mp3`);
}

main();
