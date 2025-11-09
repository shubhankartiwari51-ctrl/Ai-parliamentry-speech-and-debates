// backend/services/aiService.js
// ------------------------------------------------------------
// ASR: Hugging Face (if available) → AssemblyAI fallback
// YT transcript via youtube-transcript-api (+ RapidAPI fallback)
// Summarization & Sentiment via Gemini
// OCR via ocr-space-api-wrapper (dynamic import)
// ------------------------------------------------------------

const axios = require('axios');
const { YoutubeTranscript } = require('youtube-transcript-api');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Gemini ----------
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const geminiModel = genAI.getGenerativeModel({
  model: process.env.GEMINI_MODEL || 'gemini-2.5-flash-preview-09-2025',
});

// ---------- HF ASR (will likely be 410 in your region) ----------
const HF_HEADERS = {
  Authorization: `Bearer ${process.env.HF_API_KEY}`,
  'Content-Type': 'application/octet-stream',
};

const HF_ASR_MODELS = [
  'facebook/wav2vec2-base-960h',
  'jonatasgrosman/wav2vec2-large-xlsr-53-english',
  'distil-whisper/distil-small.en',
  'openai/whisper-tiny.en',
  'openai/whisper-small',
];

function makeStreamOpener(url) {
  return async () => (await axios.get(url, { responseType: 'stream' })).data;
}

async function callHF(model, audioStream) {
  const url = `https://api-inference.huggingface.co/models/${model}`;
  return axios.post(url, audioStream, {
    headers: HF_HEADERS,
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
    timeout: 180000,
  });
}

async function callHF_pipeline(model, audioStream) {
  const url = `https://api-inference.huggingface.co/pipeline/automatic-speech-recognition/${model}`;
  return axios.post(url, audioStream, {
    headers: HF_HEADERS,
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
    timeout: 180000,
  });
}

async function transcribeOnceWithHF(model, openFreshStream) {
  try {
    const s1 = await openFreshStream();
    const r1 = await callHF(model, s1);
    if (r1.data?.text) return r1.data.text;
    if (Array.isArray(r1.data)) {
      const t = r1.data.map((x) => x.text || '').join(' ').trim();
      if (t) return t;
    }
    throw new Error('EMPTY_MODELS_RESPONSE');
  } catch (err) {
    const st = err.response?.status;
    if (st === 503) {
      console.warn(`${model} (/models) loading… retry in 15s`);
      await sleep(15000);
      throw Object.assign(new Error('RETRY'), { _retry: true });
    }
    if (st === 410 || st === 404) {
      console.warn(`${model} (/models) ${st}. Trying /pipeline…`);
      try {
        const s2 = await openFreshStream();
        const r2 = await callHF_pipeline(model, s2);
        if (r2.data?.text) return r2.data.text;
        if (Array.isArray(r2.data)) {
          const t = r2.data.map((x) => x.text || '').join(' ').trim();
          if (t) return t;
        }
        throw new Error('EMPTY_PIPELINE_RESPONSE');
      } catch (err2) {
        const st2 = err2.response?.status;
        if (st2 === 503) {
          console.warn(`${model} (/pipeline) loading… retry in 15s`);
          await sleep(15000);
          throw Object.assign(new Error('RETRY'), { _retry: true });
        }
        if (st2 === 410 || st2 === 404) {
          console.warn(`${model} (/pipeline) ${st2}. Endpoint unavailable.`);
          throw Object.assign(new Error('GONE'), { _gone: true });
        }
        throw err2;
      }
    }
    throw err;
  }
}

async function transcribeWithHuggingFace(openFreshStream) {
  let lastErr;
  for (const model of HF_ASR_MODELS) {
    try {
      return await transcribeOnceWithHF(model, openFreshStream);
    } catch (e1) {
      if (e1._retry) {
        try {
          return await transcribeOnceWithHF(model, openFreshStream);
        } catch (e2) {
          lastErr = e2;
        }
      } else if (e1._gone) {
        lastErr = e1;
      } else {
        lastErr = e1;
      }
    }
  }
  throw lastErr || new Error('HF transcription failed');
}

// ---------- AssemblyAI fallback (FIXED) ----------
const AAI_TOKEN = process.env.ASSEMBLYAI_API_KEY;

/**
 * Prefer passing your Cloudinary file URL directly to AssemblyAI.
 * If your URL is not publicly reachable, it falls back to uploading first.
 */
async function transcribeWithAssemblyAI(fileUrl) {
  if (!AAI_TOKEN) throw new Error('ASSEMBLYAI_API_KEY missing');

  // Try direct URL first (usually works with Cloudinary public URLs)
  try {
    const createRes = await axios.post(
      'https://api.assemblyai.com/v2/transcript',           // <-- FIXED
      { audio_url: fileUrl, speaker_labels: false, punctuate: true },
      { headers: { authorization: AAI_TOKEN } }
    );
    const id = createRes.data.id;

    for (;;) {
      const poll = await axios.get(
        `https://api.assemblyai.com/v2/transcript/${id}`,   // <-- FIXED
        { headers: { authorization: AAI_TOKEN } }
      );
      if (poll.data.status === 'completed') return poll.data.text;
      if (poll.data.status === 'error') throw new Error(poll.data.error || 'AssemblyAI failed');
      await sleep(3000);
    }
  } catch (directErr) {
    // If direct URL fails (e.g., not publicly accessible), upload then transcribe
    console.warn('AAI direct-url failed, uploading audio…:', directErr?.response?.status || directErr.message);

    const { data: uploadStream } = await axios.get(fileUrl, { responseType: 'stream' });
    const uploadRes = await axios.post(
      'https://api.assemblyai.com/v2/upload',
      uploadStream,
      { headers: { authorization: AAI_TOKEN } }
    );
    const { upload_url } = uploadRes.data;

    const createRes = await axios.post(
      'https://api.assemblyai.com/v2/transcript',           // <-- FIXED
      { audio_url: upload_url, speaker_labels: false, punctuate: true },
      { headers: { authorization: AAI_TOKEN } }
    );
    const id = createRes.data.id;

    for (;;) {
      const poll = await axios.get(
        `https://api.assemblyai.com/v2/transcript/${id}`,   // <-- FIXED
        { headers: { authorization: AAI_TOKEN } }
      );
      if (poll.data.status === 'completed') return poll.data.text;
      if (poll.data.status === 'error') throw new Error(poll.data.error || 'AssemblyAI failed');
      await sleep(3000);
    }
  }
}

// ---------- Public services ----------
const getTranscriptFromFile = async (fileUrl) => {
  try {
    console.log('File Service: Opening stream…');
    const openFreshStream = makeStreamOpener(fileUrl);

    // 1) Try Hugging Face (may 410 in your region)
    try {
      const text = await transcribeWithHuggingFace(openFreshStream);
      console.log('HF transcription succeeded.');
      return text;
    } catch (hfErr) {
      console.warn('HF failed:', hfErr.message);
    }

    // 2) Fallback to AssemblyAI
    console.log('Trying AssemblyAI…');
    const text = await transcribeWithAssemblyAI(fileUrl);
    console.log('AssemblyAI transcription succeeded.');
    return text;
  } catch (err) {
    console.error('Error in file transcription service:', err.message);
    throw new Error('Failed to transcribe file.');
  }
};

const getTranscriptFromYouTube = async (youtubeUrl) => {
  try {
    console.log('Attempting Path A: youtube-transcript-api…');
    const transcriptData = await YoutubeTranscript.fetchTranscript(youtubeUrl);
    const text = transcriptData.map((i) => i.text).join(' ');
    console.log('Path A successful.');
    return text;
  } catch {
    console.warn('Path A failed. Trying Path B: RapidAPI + HF/AAI…');

    // RapidAPI: get downloadable MP3 for the YT video
    const step1 = {
      method: 'GET',
      url: 'https://mp3dhxpl.api.rapidapi.com/get_mp3_down_load_link',
      params: { url: youtubeUrl, quality: 'low', wait: 'false' },
      headers: {
        'X-RapidAPI-Key': process.env.RAPIDAPI_KEY,
        'X-RapidAPI-Host': 'mp3dhxpl.api.rapidapi.com',
      },
    };

    const s1 = await axios.request(step1);
    const progressUrl = s1.data?.progress_url;
    if (!progressUrl) throw new Error('RapidAPI step1 did not return progress_url');

    let mp3Link = null;
    for (let i = 0; i < 10; i++) {
      const s2 = await axios.request({ method: 'GET', url: progressUrl, headers: step1.headers });
      if (s2.data?.status === 'ready') { mp3Link = s2.data.download_link; break; }
      if (s2.data?.status === 'failed') throw new Error('RapidAPI step2 failed');
      await sleep(5000);
    }
    if (!mp3Link) throw new Error('Timed out waiting for MP3 link');

    // Try HF first; if 410, AssemblyAI
    try {
      const openFreshStream = makeStreamOpener(mp3Link);
      const text = await transcribeWithHuggingFace(openFreshStream);
      console.log('YT Path B → HF successful.');
      return text;
    } catch {
      console.log('YT Path B → HF failed, trying AssemblyAI…');
      return await transcribeWithAssemblyAI(mp3Link);
    }
  }
};

const getTextFromImage = async (imageUrl) => {
  try {
    const ocrSpaceModule = await import('ocr-space-api-wrapper');
    const ocrSpace =
      ocrSpaceModule.default?.ocrSpace ||
      ocrSpaceModule.default ||
      ocrSpaceModule.ocrSpace ||
      ocrSpaceModule;

    if (typeof ocrSpace !== 'function') throw new Error('ocrSpace import failed');

    const res = await ocrSpace(imageUrl, { apiKey: process.env.OCR_SPACE_API_KEY });
    const text = res?.ParsedResults?.[0]?.ParsedText;
    if (!text) throw new Error('Invalid/empty OCR.space response');
    return text;
  } catch (err) {
    console.error('Error in OCR service:', err.message);
    throw new Error('Failed to scan text from image.');
  }
};

const getSummary = async (text) => {
  const prompt =
    `You are an expert assistant. Summarize the following text in a neutral, professional tone.\n\n` +
    `TEXT:\n${text}\n\nSUMMARY:`;
  const result = await geminiModel.generateContent(prompt);
  const response = await result.response;
  return response.text();
};

const getSentiment = async (text) => {
  const prompt =
    `Analyze the sentiment of the following text. Respond with only ONE word: POSITIVE, NEGATIVE, or NEUTRAL.\n\n` +
    `TEXT:\n${text}\n\nSENTIMENT:`;
  const result = await geminiModel.generateContent(prompt);
  const response = await result.response;
  return response.text().toUpperCase().trim();
};

module.exports = {
  getTranscriptFromFile,
  getTranscriptFromYouTube,
  getTextFromImage,
  getSummary,
  getSentiment,
};
