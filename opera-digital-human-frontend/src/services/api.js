// Using Vite proxy to avoid CORS
const VOLCENGINE_BASE_URL = '/api/volcengine';
const HUNYUAN_BASE_URL = '/api/hunyuan';

// API Keys
const VOLCENGINE_API_KEY = '11c89d27-e7c3-4b8d-ab4e-f07d8e9f0ff5';
// HUNYUAN_API_KEY is handled by the backend proxy (vite.config.js) using SecretId/SecretKey

/**
 * Generate Image using Volcengine Doubao model
 * @param {string} prompt
 */
export const generateImageFromText = async (prompt) => {
  const url = `${VOLCENGINE_BASE_URL}/images/generations`;

  // This payload is based on the last working curl example for model doubao-seedream-4-5-251128
  const payload = {
    model: "doubao-seedream-4-5-251128",
    prompt: prompt,
    sequential_image_generation: "disabled",
    response_format: "url",
    stream: false,
    watermark: true
  };

  console.log('[Volcengine] Sending request to generate image:', JSON.stringify(payload, null, 2));

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${VOLCENGINE_API_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorBody = await response.json();
      console.error('[Volcengine] API Error:', response.status, errorBody);
      throw new Error(`Volcengine API Error: ${response.status} - ${JSON.stringify(errorBody)}`);
    }

    const data = await response.json();
    console.log('[Volcengine] Response data:', data);

    // The correct path to the image URL is data.data[0].url
    const imageUrl = data?.data?.[0]?.url;

    if (!imageUrl) {
      console.error('[Volcengine] Image URL not found in response');
      throw new Error('Image URL not found in Volcengine response');
    }

    return imageUrl;
  } catch (error) {
    console.error('[Volcengine] Request failed:', error);
    throw error;
  }
};

/**
 * Submit a job to generate a 3D model from an image using Tencent Hunyuan.
 * @param {string} imageUrl The URL of the image to convert.
 */
export const submit3DJob = async (imageUrl) => {
  const url = `${HUNYUAN_BASE_URL}/submit`;
  // Payload for Tencent Cloud API - Flat structure for Hunyuan service
  const payload = {
    ImageUrl: imageUrl,
    // Action will be added by the Vite proxy
  };

  console.log('[Hunyuan] Submitting 3D generation job:', JSON.stringify(payload, null, 2));

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Authorization is handled by the proxy
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[Hunyuan] Submit Job API Error:', response.status, errorText);
      throw new Error(`Hunyuan Submit Job API Error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    console.log('[Hunyuan] Submit Job Response:', data);
    
    // The response from Tencent contains a `Response` object with the `JobId`
    if (data.Response && data.Response.Error) {
        throw new Error(`Tencent API Error: ${data.Response.Error.Message}`);
    }

    return data.Response; // Should contain JobId
  } catch (error) {
    console.error('[Hunyuan] Submit Job request failed:', error);
    throw error;
  }
};


/**
 * Query the status of a 3D model generation job.
 * @param {string} jobId The ID of the job to query.
 */
export const query3DJob = async (jobId) => {
  const url = `${HUNYUAN_BASE_URL}/query`;
  // Payload for Tencent Cloud API
  const payload = {
    JobId: jobId,
    // Action will be added by the Vite proxy
  };

  console.log('[Hunyuan] Querying 3D generation job status:', JSON.stringify(payload, null, 2));

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Authorization is handled by the proxy
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[Hunyuan] Query Job API Error:', response.status, errorText);
      throw new Error(`Hunyuan Query Job API Error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    console.log('[Hunyuan] Query Job Response:', data);

    if (data.Response && data.Response.Error) {
        throw new Error(`Tencent API Error: ${data.Response.Error.Message}`);
    }

    // The API returns job status and eventually the model URL inside the Response object
    return data.Response;
  } catch (error) {
    console.error('[Hunyuan] Query Job request failed:', error);
    throw error;
  }
};
