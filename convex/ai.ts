import { action } from './_generated/server';
import { v } from 'convex/values';

/**
 * Robustly extracts JSON from a string that might contain markdown or other text.
 */
function extractJson(text: string): any {
  try {
    // First try a direct parse
    return JSON.parse(text.trim());
  } catch (e) {
    // Try to find JSON block in markdown
    const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (match && match[1]) {
      try {
        return JSON.parse(match[1].trim());
      } catch (e2) {
        // Fall through
      }
    }

    // Try to find the first '{' and last '}'
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      try {
        return JSON.parse(text.substring(start, end + 1));
      } catch (e3) {
        // Fall through
      }
    }
    throw new Error('Could not parse JSON from AI response: ' + text.substring(0, 100) + '...');
  }
}

function base64FromBytes(bytes: Uint8Array) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
  let output = '';
  let i = 0;
  while (i < bytes.length) {
    const c1 = bytes[i++] ?? 0;
    const c2 = i < bytes.length ? (bytes[i++] ?? 0) : NaN;
    const c3 = i < bytes.length ? (bytes[i++] ?? 0) : NaN;

    const e1 = c1 >> 2;
    const e2 = ((c1 & 3) << 4) | (Number.isNaN(c2) ? 0 : (c2 as number) >> 4);
    const e3 = (Number.isNaN(c2) ? 0 : ((c2 as number) & 15) << 2) | (Number.isNaN(c3) ? 0 : (c3 as number) >> 6);
    const e4 = Number.isNaN(c3) ? 0 : (c3 as number) & 63;

    output += alphabet.charAt(e1);
    output += alphabet.charAt(e2);
    output += Number.isNaN(c2) ? '=' : alphabet.charAt(e3);
    output += Number.isNaN(c3) ? '=' : alphabet.charAt(e4);
  }
  return output;
}

const GEMINI_MODEL_CANDIDATES = [
  'gemini-1.5-flash',
  'gemini-2.0-flash',
  'gemini-1.5-pro',
  'gemini-1.5-flash-8b',
  'gemini-2.0-flash-lite-preview-02-05',
];

async function geminiGenerateContent(apiKey: string, model: string, parts: any[], config?: { temperature?: number; maxOutputTokens?: number }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: { 
        temperature: config?.temperature ?? 0.4, 
        maxOutputTokens: config?.maxOutputTokens ?? 512,
        topP: 0.8,
        topK: 40
      },
      safetySettings: [
        { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
        { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' },
        { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_ONLY_HIGH' },
        { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' },
      ],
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
      const data: any = await geminiGenerateContent(apiKey, model, [{ text: prompt }], { temperature: 0.7, maxOutputTokens: 512 });
      const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text).filter(Boolean).join('') ?? '';
      if (text) return text;
      lastError = new Error(`Gemini returned empty text (model=${model}).`);
    } catch (e: any) {
      if (e?.status === 404 || e?.status === 400) {
        lastError = e;
        continue;
      }
      throw e;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Gemini API failed for all model candidates.');
}

async function geminiGenerateVisionJson(apiKey: string, prompt: string, imageData?: { mimeType: string; b64: string }, imageUrl?: string) {
  let b64 = '';
  let mimeType = 'image/jpeg';

  if (imageUrl) {
    const imgResp = await fetch(imageUrl);
    if (!imgResp.ok) {
      throw new Error(`Gagal mengambil gambar dari URL: ${imgResp.statusText} (${imgResp.status}). Pastikan URL gambar publik.`);
    }
    mimeType = imgResp.headers.get('content-type') || 'image/jpeg';
    const bytes = new Uint8Array(await imgResp.arrayBuffer());
    b64 = base64FromBytes(bytes);
  } else if (imageData) {
    b64 = imageData.b64;
    mimeType = imageData.mimeType;
  } else {
    throw new Error('Tidak ada data gambar yang diberikan (URL atau Base64).');
  }

  let lastError: unknown;
  let data: any | null = null;
  for (const model of GEMINI_MODEL_CANDIDATES) {
    try {
      data = await geminiGenerateContent(
        apiKey,
        model,
        [{ text: prompt }, { inline_data: { mime_type: mimeType, data: b64 } }],
        { temperature: 0.1, maxOutputTokens: 512 },
      );
      break;
    } catch (e: any) {
      if (e?.status === 404 || e?.status === 400) {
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
  if (!text) {
    throw new Error('AI tidak memberikan respon teks untuk gambar ini.');
  }
  
  return extractJson(text);
}

export const analyzeFoodImage = action({
  args: { 
    imageUrl: v.optional(v.string()),
    base64Data: v.optional(v.string()),
    mimeType: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const geminiKey = process.env.GEMINI_API_KEY;
    
    if (!geminiKey) {
      console.warn("GEMINI_API_KEY tidak ditemukan di Convex env. Menggunakan mode simulasi.");
      await new Promise((resolve) => setTimeout(resolve, 1000));
      
      const mocks = [
        {
          name: "Roti Cokelat Lumer",
          description: "Roti lembut dengan isian cokelat melimpah yang masih segar.",
          category: "Roti",
          allergens: "Gandum, Susu, Telur",
        },
        {
          name: "Nasi Goreng Spesial",
          description: "Nasi goreng dengan bumbu rempah pilihan, lengkap dengan telur mata sapi.",
          category: "Makanan Berat",
          allergens: "Telur, Kedelai",
        },
      ];
      
      const seed = args.imageUrl || args.base64Data || "default";
      const hash = seed.length % mocks.length;
      return mocks[hash];
    }

    try {
      const prompt =
        "Analyze this food image. Provide a JSON response with the following keys:\n" +
        "- name: A short, appealing name for the food (string)\n" +
        "- description: A short description of the food (string)\n" +
        "- category: Food category such as 'Roti', 'Makanan Berat', 'Camilan', 'Sayuran', dll (string)\n" +
        "- allergens: Allergen warnings like 'mengandung kacang, susu', etc. If none, write 'Tidak ada' (string)\n" +
        "Output ONLY the JSON object.";

      if (args.base64Data) {
        return await geminiGenerateVisionJson(geminiKey, prompt, { 
          mimeType: args.mimeType || 'image/jpeg', 
          b64: args.base64Data 
        });
      } else if (args.imageUrl) {
        return await geminiGenerateVisionJson(geminiKey, prompt, undefined, args.imageUrl);
      } else {
        throw new Error('Harap berikan imageUrl atau base64Data.');
      }
    } catch (error) {
      console.error("AI Analysis failed:", error);
      throw new Error(`Gagal menganalisis gambar: ${error instanceof Error ? error.message : 'Unknown error'}`);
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
          "Halo! Saya ZeroBite Assistant. Maaf, fitur AI penuh belum aktif karena API Key belum diatur di Convex dashboard. Anda bisa bertanya hal umum tentang ZeroBite di sini.",
      };
    }

    try {
      // Improved system prompt for better identity and context
      const systemPrompt = 
        "You are 'ZeroBite Assistant', a specialized AI for a food redistribution and waste reduction app in Indonesia. " +
        "Your goal is to help users understand how to claim food, check eligibility, and find nearby food providers. " +
        "You must speak in a friendly, professional, and helpful tone using Indonesian (Bahasa Indonesia). " +
        "Keep your answers concise, practical, and focused on the app's services. " +
        "If you don't know something about the specific user data, explain that you are an AI and they should check their profile or contact support.";

      const fullPrompt = `${systemPrompt}\n\nConversation history:\n${args.message}\n\nAssistant:`;
      
      const text = await geminiGenerateText(geminiKey, fullPrompt);
      
      return { 
        reply: text || 'Maaf, saya sedang kesulitan merangkai kata. Bisa diulangi pertanyaannya?' 
      };
    } catch (error) {
      console.error('AI chatbot exception:', error);
      
      // More helpful error messages for the user
      let errorMessage = 'Waduh, koneksi ke otak AI saya sedang terganggu. Coba lagi sebentar lagi ya!';
      if (error instanceof Error) {
        if (error.message.includes('429')) {
          errorMessage = 'Maaf, saya sedang melayani banyak orang. Tunggu sebentar (sekitar 1 menit) lalu coba lagi ya!';
        } else if (error.message.includes('400')) {
          errorMessage = 'Maaf, pertanyaan Anda tidak dapat saya proses saat ini. Coba gunakan bahasa yang lebih sederhana.';
        }
      }
      
      return { reply: errorMessage };
    }
  },
});

