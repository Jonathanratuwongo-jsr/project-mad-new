import { action } from './_generated/server';
import { v } from 'convex/values';

function base64FromBytes(bytes: Uint8Array) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  let output = '';
  let i = 0;
  while (i < bytes.length) {
    const c1 = bytes[i++] ?? 0;
    const c2 = i < bytes.length ? (bytes[i++] ?? 0) : NaN;
    const c3 = i < bytes.length ? (bytes[i++] ?? 0) : NaN;

    const e1 = c1 >> 2;
    const e2 = ((c1 & 3) << 4) | ((c2 as number) >> 4);
    const e3 = ((c2 as number) & 15) << 2 | ((c3 as number) >> 6);
    const e4 = (c3 as number) & 63;

    output += alphabet.charAt(e1);
    output += alphabet.charAt(e2);
    output += Number.isNaN(c2) ? '=' : alphabet.charAt(e3);
    output += Number.isNaN(c3) ? '=' : alphabet.charAt(e4);
  }
  return output;
}

const GEMINI_MODEL_CANDIDATES = [
  // Prefer stable "latest" aliases first.
  'gemini-1.5-flash-latest',
  'gemini-1.5-pro-latest',
  // Older/alternate names some projects still have enabled.
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  // Newer families (availability depends on account/region).
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
];

async function geminiGenerateContent(apiKey: string, model: string, parts: any[], config?: { temperature?: number; maxOutputTokens?: number }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: { temperature: config?.temperature ?? 0.4, maxOutputTokens: config?.maxOutputTokens ?? 300 },
    }),
  });

  const textBody = await resp.text().catch(() => '');
  if (!resp.ok) {
    const err = new Error(`Gemini API Error (${resp.status}) model=${model}: ${textBody || resp.statusText}`);
    (err as any).status = resp.status;
    throw err;
  }
  return JSON.parse(textBody || '{}');
}

async function geminiGenerateText(apiKey: string, prompt: string) {
  let lastError: unknown;
  for (const model of GEMINI_MODEL_CANDIDATES) {
    try {
      const data: any = await geminiGenerateContent(apiKey, model, [{ text: prompt }], { temperature: 0.4, maxOutputTokens: 300 });
      const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text).filter(Boolean).join('') ?? '';
      if (text) return text;
      lastError = new Error(`Gemini returned empty text (model=${model}).`);
    } catch (e: any) {
      // If the model is not found / not supported, try next candidate.
      if (e?.status === 404) {
        lastError = e;
        continue;
      }
      throw e;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Gemini API failed for all model candidates.');
}

async function geminiGenerateVisionJson(apiKey: string, imageUrl: string, prompt: string) {
  const imgResp = await fetch(imageUrl);
  if (!imgResp.ok) {
    throw new Error(`Image fetch failed (${imgResp.status}): ${imgResp.statusText}`);
  }
  const mimeType = imgResp.headers.get('content-type') || 'image/jpeg';
  const bytes = new Uint8Array(await imgResp.arrayBuffer());
  const b64 = base64FromBytes(bytes);

  let lastError: unknown;
  let data: any | null = null;
  for (const model of GEMINI_MODEL_CANDIDATES) {
    try {
      data = await geminiGenerateContent(
        apiKey,
        model,
        [{ text: prompt }, { inline_data: { mime_type: mimeType, data: b64 } }],
        { temperature: 0.2, maxOutputTokens: 300 },
      );
      break;
    } catch (e: any) {
      if (e?.status === 404) {
        lastError = e;
        continue;
      }
      throw e;
    }
  }
  if (!data) {
    throw lastError instanceof Error ? lastError : new Error('Gemini vision failed for all model candidates.');
  }

  const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text).filter(Boolean).join('') ?? '';
  const jsonStr = String(text).replace(/```json/g, '').replace(/```/g, '').trim();
  return JSON.parse(jsonStr);
}

export const analyzeFoodImage = action({
  args: { imageUrl: v.string() },
  handler: async (ctx, args) => {
    const geminiKey = process.env.GEMINI_API_KEY;
    
    // If no API key is set, return a smart mock response
    // This allows the user to test the UI flow immediately without setting up billing
    if (!geminiKey) {
      console.warn("No AI key set in Convex env. Using mock AI response.");
      // We return a mock promise to simulate network delay
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return {
        name: "Roti Cokelat Sisa Mulus",
        description: "Roti isi cokelat lumer yang masih dalam kondisi sangat baik, cocok untuk camilan manis.",
        category: "Roti",
        allergens: "Mengandung susu, gandum, telur",
      };
    }

    try {
      const prompt =
        "Analyze this food image. Provide a JSON response with the following keys:\n" +
        "- name: A short, appealing name for the food (string)\n" +
        "- description: A short description of the food (string)\n" +
        "- category: Food category such as 'Roti', 'Makanan Berat', 'Camilan', 'Sayuran', dll (string)\n" +
        "- allergens: Allergen warnings like 'mengandung kacang, susu', etc. If none, write 'Tidak ada' (string)\n" +
        "Output strictly JSON without markdown.";

      return await geminiGenerateVisionJson(geminiKey, args.imageUrl, prompt);
    } catch (error) {
      console.error("AI Analysis failed:", error);
      throw new Error("Gagal mengenali gambar makanan. Pastikan URL gambar valid dan API Key sudah diatur.");
    }
  },
});

export const chatbot = action({
  args: {
    message: v.string(),
  },
  handler: async (_ctx, args) => {
    const geminiKey = process.env.GEMINI_API_KEY;

    if (!geminiKey) {
      return {
        reply:
          "Halo! Saya ZeroBite Assistant. Untuk jawaban AI penuh, tambahkan GEMINI_API_KEY di Convex env.",
      };
    }

    try {
      const prompt =
        "You are ZeroBite assistant. Help users on food redistribution, eligibility, food claim flow, and nearby providers. Keep answers concise and practical.\n\n" +
        `User: ${args.message}\n` +
        "Assistant:";
      const text = await geminiGenerateText(geminiKey, prompt);
      return { reply: text || 'Maaf, saya tidak bisa menjawab sekarang.' };
    } catch (error) {
      console.error('AI chatbot exception:', error);
      return {
        reply:
          'AI sedang bermasalah sementara. Coba lagi 10–20 detik, atau ganti jaringan. (Kalau pakai Gemini, kemungkinan kena limit/quota.)',
      };
    }
  },
});
