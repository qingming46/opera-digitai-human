import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import CryptoJS from 'crypto-js';
import bodyParser from 'body-parser';
import axios from 'axios';

// Your Tencent Cloud Credentials
const TENCENT_CLOUD_CONFIG = {
  secretId: '',
  secretKey: '',
  service: 'ai3d',
  host: 'ai3d.tencentcloudapi.com',
  region: 'ap-guangzhou',
  action: 'SubmitHunyuanTo3DProJob', // Updated Action based on user doc
  version: '2025-05-13',        // Updated Version based on user doc
};

// Function to generate Tencent Cloud API V3 signature
function getSignature(payload, actionOverride) {
  const service = TENCENT_CLOUD_CONFIG.service;
  const host = TENCENT_CLOUD_CONFIG.host;
  const region = TENCENT_CLOUD_CONFIG.region;
  const action = actionOverride || payload.Action || TENCENT_CLOUD_CONFIG.action;
  const version = TENCENT_CLOUD_CONFIG.version;
  const timestamp = Math.floor(Date.now() / 1000);

  // ************* STEP 1: CANONICAL REQUEST *************
  const httpRequestMethod = 'POST';
  const canonicalURI = '/';
  const canonicalQueryString = '';
  const canonicalHeaders = `content-type:application/json; charset=utf-8\nhost:${host}\n`;
  const signedHeaders = 'content-type;host';
  
  // Ensure Action is NOT in the payload when calculating the hash for the body
  // The payload passed here should be exactly what is sent in the body.
  const hashedRequestPayload = CryptoJS.SHA256(JSON.stringify(payload)).toString(CryptoJS.enc.Hex);
  const canonicalRequest = `${httpRequestMethod}\n${canonicalURI}\n${canonicalQueryString}\n${canonicalHeaders}\n${signedHeaders}\n${hashedRequestPayload}`;

  // ************* STEP 2: STRING TO SIGN *************
  const algorithm = 'TC3-HMAC-SHA256';
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
  const credentialScope = `${date}/${service}/tc3_request`;
  const hashedCanonicalRequest = CryptoJS.SHA256(canonicalRequest).toString(CryptoJS.enc.Hex);
  const stringToSign = `${algorithm}\n${timestamp}\n${credentialScope}\n${hashedCanonicalRequest}`;

  // ************* STEP 3: CALCULATE SIGNATURE *************
  const secretDate = CryptoJS.HmacSHA256(date, `TC3${TENCENT_CLOUD_CONFIG.secretKey}`);
  const secretService = CryptoJS.HmacSHA256(service, secretDate);
  const secretSigning = CryptoJS.HmacSHA256('tc3_request', secretService);
  const signature = CryptoJS.HmacSHA256(stringToSign, secretSigning).toString(CryptoJS.enc.Hex);

  // ************* STEP 4: CONSTRUCT AUTHORIZATION HEADER *************
  const authorization = `${algorithm} Credential=${TENCENT_CLOUD_CONFIG.secretId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    'Content-Type': 'application/json; charset=utf-8',
    'Host': host,
    'X-TC-Action': action,
    'X-TC-Version': version,
    'X-TC-Timestamp': timestamp,
    'X-TC-Region': region,
    'Authorization': authorization,
  };
}

// Helper to read request body
const readBody = (req) => {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
};

// Custom Vite plugin to handle Tencent Cloud API proxy and signing
const tencentApiProxy = {
  name: 'tencent-api-proxy',
  configureServer(server) {
    // REMOVED: server.middlewares.use(bodyParser.json()); 
    // This was consuming the stream for other proxies, causing 400 errors for Volcengine.

    server.middlewares.use(async (req, res, next) => {
      if (req.url.startsWith('/api/hunyuan')) {
        try {
          // Manually read the body only for this specific route
          let payload = await readBody(req);
          
          // Determine action based on URL
          let action = '';
          if (req.url.endsWith('/submit')) {
            action = 'SubmitHunyuanTo3DProJob';

            // *** NEW LOGIC: Download image and convert to Base64 ***
            // Updated to handle flat structure (no ModelGenerationTaskInput)
            if (payload.ImageUrl) {
              const imageUrl = payload.ImageUrl;
              console.log(`[Proxy] Downloading image from: ${imageUrl}`);
              try {
                const imageResponse = await axios.get(imageUrl, { responseType: 'arraybuffer' });
                const base64Image = Buffer.from(imageResponse.data, 'binary').toString('base64');
                
                // Replace ImageUrl with ImageBase64
                delete payload.ImageUrl;
                payload.ImageBase64 = base64Image; // Use RAW Base64
                console.log('[Proxy] Image successfully converted to Base64');

              } catch (downloadError) {
                console.error('[Proxy] Failed to download image:', downloadError.message);
                res.statusCode = 400;
                res.end(JSON.stringify({ error: 'Failed to download image from provided URL' }));
                return;
              }
            }
            // *** END OF NEW LOGIC ***

          } else if (req.url.endsWith('/query')) {
            action = 'QueryHunyuanTo3DProJob'; 
          }
          
          // Ensure Action is NOT in the payload body, as it's passed in the header
          if (payload.Action) {
            delete payload.Action;
          }

          const headers = getSignature(payload, action);

          const { data } = await axios.post(`https://${TENCENT_CLOUD_CONFIG.host}`, payload, {
            headers,
          });
          
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(data));

        } catch (error) {
          console.error('Tencent API Proxy Error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Proxy internal error' }));
        }
      } else if (req.url.startsWith('/api/proxy-file')) {
        const urlObj = new URL(req.url, `http://${req.headers.host}`);
        const targetUrl = urlObj.searchParams.get('url');

        if (!targetUrl) {
          res.statusCode = 400;
          res.end('Missing url parameter');
          return;
        }

        console.log(`[File Proxy] Proxying request for: ${targetUrl}`);

        try {
          const response = await axios.get(targetUrl, {
            responseType: 'stream'
          });
          
          if (response.headers['content-type']) {
            res.setHeader('Content-Type', response.headers['content-type']);
          }
          if (response.headers['content-length']) {
            res.setHeader('Content-Length', response.headers['content-length']);
          }
          
          response.data.pipe(res);
        } catch (error) {
          console.error('[File Proxy] Error:', error.message);
          res.statusCode = 500;
          res.end('Error fetching file');
        }
      } else {
        next();
      }
    });
  },
};


// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    tencentApiProxy, // Add our custom proxy plugin
  ],
  server: {
    proxy: {
      '/api/volcengine': {
        target: 'https://ark.cn-beijing.volces.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/volcengine/, '/api/v3'),
        secure: false,
      },
      '/api/history': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        secure: false,
      },
      // Hunyuan proxy is now handled by our custom plugin
    },
  },
});
