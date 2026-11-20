import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

// Enable JSON body parsing with generous limit for multi-turn chat + financial context
app.use(express.json({ limit: '2mb' }));

// Supported active Gemini models (non-paid-only text models for universal compatibility)
const SUPPORTED_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
]);

const DEFAULT_MODEL = 'gemini-4-hydrogen';

function resolveModel(requestedModel) {
  if (typeof requestedModel === 'string' && SUPPORTED_MODELS.has(requestedModel.trim())) {
    return requestedModel.trim();
  }
  return DEFAULT_MODEL;
}

function cleanEnvValue(val) {
  if (!val || typeof val !== 'string') return '';
  let cleaned = val.trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned;
}

// Helper to get fresh API key from server environment
function getApiKey() {
  const envKey = cleanEnvValue(process.env.GEMINI_API_KEY);
  if (envKey && envKey !== 'MY_GEMINI_API_KEY') {
    return envKey;
  }
  try {
    const envPath = path.join(__dirname, '.env');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      const line = content
        .split(/\r?\n/)
        .find((l) => /^\s*GEMINI_API_KEY\s*=/.test(l));
      if (line) {
        const raw = line.slice(line.indexOf('=') + 1);
        const fileKey = cleanEnvValue(raw);
        if (fileKey && fileKey !== 'MY_GEMINI_API_KEY') {
          return fileKey;
        }
      }
    }
  } catch (e) {
    console.warn('Unable to read .env file:', e.message);
  }
  return '';
}

function getGenAI() {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Normalize multi-turn messages so Gemini always receives valid alternating user/model turns starting with user
function buildGeminiContents(messages) {
  const normalized = [];

  for (const m of messages) {
    if (!m || m.isError || m.isGreeting) continue;
    const text = typeof m.content === 'string' ? m.content.trim() : '';
    if (!text) continue;

    const role = m.role === 'assistant' || m.role === 'model' ? 'model' : 'user';

    // Gemini multi-turn history must start with a 'user' turn
    if (normalized.length === 0 && role !== 'user') {
      continue;
    }

    // Merge consecutive messages with the same role
    if (normalized.length > 0 && normalized[normalized.length - 1].role === role) {
      normalized[normalized.length - 1].parts[0].text += `\n\n${text}`;
    } else {
      normalized.push({
        role,
        parts: [{ text }],
      });
    }
  }

  return normalized;
}

function parseGeminiError(err) {
  const rawMessage = err?.message || 'Terjadi kendala saat menghubungi layanan Gemini AI.';
  let status = Number(err?.status || err?.code) || 500;
  let reason = '';
  let apiStatus = '';
  let detailMessage = rawMessage;

  try {
    const jsonMatch = rawMessage.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      const errObj = parsed.error || parsed;
      if (errObj.code) status = Number(errObj.code) || status;
      if (errObj.status) apiStatus = String(errObj.status);
      if (errObj.message) detailMessage = String(errObj.message);
      if (Array.isArray(errObj.details)) {
        for (const d of errObj.details) {
          if (d?.reason) reason = String(d.reason);
        }
      }
    }
  } catch (_) {}

  const combined = `${reason} ${apiStatus} ${detailMessage}`.toUpperCase();

  if (
    combined.includes('API_KEY_INVALID') ||
    combined.includes('API KEY NOT VALID') ||
    combined.includes('PERMISSION_DENIED') ||
    status === 403
  ) {
    return {
      httpStatus: status === 403 ? 403 : 401,
      code: 'API_KEY_INVALID',
      retryable: false,
      message:
        'API key Gemini tidak valid atau tidak memiliki izin akses. Silakan periksa atau pilih API key yang valid di panel Settings > Secrets.',
    };
  }

  if (combined.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      httpStatus: 429,
      code: 'RESOURCE_EXHAUSTED',
      retryable: true,
      message:
        'Batas kuota atau laju permintaan Gemini API sementara terlampaui (429). Silakan tunggu sebentar lalu coba lagi, atau gunakan API key dengan billing aktif di panel Settings > Secrets.',
    };
  }

  if (combined.includes('NOT_FOUND') || status === 404) {
    return {
      httpStatus: 404,
      code: 'MODEL_NOT_FOUND',
      retryable: false,
      message: 'Model Gemini yang dipilih tidak tersedia saat ini. Silakan coba model lain.',
    };
  }

  if (
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    combined.includes('UNAVAILABLE') ||
    combined.includes('OVERLOADED') ||
    combined.includes('FETCH FAILED') ||
    combined.includes('ECONNRESET') ||
    combined.includes('ETIMEDOUT')
  ) {
    return {
      httpStatus: 503,
      code: 'SERVICE_UNAVAILABLE',
      retryable: true,
      message:
        'Layanan Gemini AI sedang sibuk atau mengalami gangguan jaringan sementara. Silakan coba beberapa saat lagi.',
    };
  }

  return {
    httpStatus: status >= 400 && status < 600 ? status : 500,
    code: 'GEMINI_ERROR',
    retryable: false,
    message: detailMessage,
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateWithRetry(ai, modelName, contents, systemInstruction) {
  const maxAttempts = 2;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          systemInstruction,
        },
      });

      const text = response?.text;
      if (text && text.trim()) {
        return text;
      }
      throw new Error('Model mengembalikan respons kosong.');
    } catch (err) {
      lastError = err;
      const parsed = parseGeminiError(err);
      if (!parsed.retryable || attempt === maxAttempts) {
        throw err;
      }
      const backoffMs = 600 * Math.pow(2, attempt - 1);
      await sleep(backoffMs);
    }
  }

  throw lastError;
}

// Health check endpoint
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Gemini Multi-Turn Chat Endpoint
app.post('/api/chat', async (req, res) => {
  const { messages, model, systemInstruction, financialContext } = req.body || {};

  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({
      error: 'Daftar pesan percakapan tidak boleh kosong.',
      code: 'INVALID_REQUEST',
    });
  }

  const contents = buildGeminiContents(messages);
  if (contents.length === 0) {
    return res.status(400).json({
      error: 'Tidak ada pesan pengguna yang valid untuk diproses.',
      code: 'INVALID_REQUEST',
    });
  }

  const ai = getGenAI();
  if (!ai) {
    return res.status(500).json({
      error:
        'GEMINI_API_KEY belum terkonfigurasi di server. Silakan tambahkan atau pilih API key di panel Settings > Secrets.',
      code: 'API_KEY_MISSING',
    });
  }

  const primaryModel = resolveModel(model);
  const alternateModel =
    primaryModel === 'gemini-4-hydrogen' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';

  const baseSystemInstruction =
    systemInstruction ||
    'Anda adalah Asisten Penasihat Keuangan GamMenkeu. Bantu pengguna merencanakan arus kas, menganalisis pengeluaran berdasarkan aturan 50/30/20, serta memberikan rekomendasi investasi dan penghematan secara profesional, ringkas, terstruktur, dan jelas dalam Bahasa Indonesia.';

  const fullSystemInstruction = financialContext
    ? `${baseSystemInstruction}\n\n[KONTEKS FINANSIAL SAAT INI]:\n${financialContext}`
    : baseSystemInstruction;

  const candidateModels = [primaryModel, alternateModel];
  let lastError = null;

  for (const mod of candidateModels) {
    try {
      const reply = await generateWithRetry(ai, mod, contents, fullSystemInstruction);
      return res.json({ reply, model: mod });
    } catch (err) {
      lastError = err;
      const parsed = parseGeminiError(err);
      console.error(`Gemini API error on model ${mod}:`, parsed.code, err?.message || err);

      // Don't bother trying alternate model if API key itself is invalid or unauthorized
      if (parsed.code === 'API_KEY_INVALID') {
        return res.status(parsed.httpStatus).json({
          error: parsed.message,
          code: parsed.code,
        });
      }
    }
  }

  const finalError = parseGeminiError(lastError);
  return res.status(finalError.httpStatus).json({
    error: finalError.message,
    code: finalError.code,
  });
});

// Serve static files from current directory
app.use(express.static(__dirname));

// Send index.html for any remaining route
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);
});
