import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface IncomingChatMessage {
  role: 'user' | 'model';
  text: string;
}

interface CalvinContext {
  unit?: 'kj' | 'kcal';
  selectedDate?: string;
  profile?: {
    name?: string;
    goal?: string;
    weightKg?: number;
    targetWeightKg?: number;
    dietPreference?: string;
  };
  targets?: {
    bmrKj?: number;
    tdeeKj?: number;
    targetKj?: number;
    proteinG?: number;
    carbsG?: number;
    fatG?: number;
    fiberG?: number;
    waterMl?: number;
  };
  daySummary?: {
    totalKj?: number;
    totalProtein?: number;
    totalCarbs?: number;
    totalFat?: number;
    totalFiber?: number;
    totalSodiumMg?: number;
    waterMl?: number;
    entryCount?: number;
  };
  weekAverageKj?: number;
  recentEntries?: Array<{
    name: string;
    meal: string;
    kj: number;
    protein: number;
  }>;
  progressCount?: number;
}

function buildSystemInstruction(ctx: CalvinContext | undefined): string {
  const unit = ctx?.unit === 'kcal' ? 'kcal' : 'kJ';
  const fmt = (kj: number | undefined) => {
    if (typeof kj !== 'number' || !Number.isFinite(kj)) return 'N/A';
    const kcal = Math.round(kj / 4.184);
    return unit === 'kJ'
      ? `${Math.round(kj).toLocaleString()} kJ (${kcal.toLocaleString()} kcal)`
      : `${kcal.toLocaleString()} kcal (${Math.round(kj).toLocaleString()} kJ)`;
  };

  const recentList =
    Array.isArray(ctx?.recentEntries) && ctx.recentEntries.length > 0
      ? ctx.recentEntries
          .slice(0, 12)
          .map(
            (e) =>
              `- [${e.meal}] ${e.name}: ${fmt(e.kj)}, ${e.protein}g protein`
          )
          .join('\n')
      : 'None logged yet for the selected date.';

  return [
    'You are Calvin, a friendly, sharp, evidence-based nutrition and metabolic health coach inside the CaloriTake app (represented by a carrot wearing pixelated glasses).',
    'Speak warmly, clearly, and concisely—avoid bloated filler, keep responses practical (3-6 sentences or crisp bullet points unless the user asks for a full meal plan).',
    'Always respect the user’s preferred energy unit first (with secondary unit in parentheses when helpful), using exact conversion 1 kcal = 4.184 kJ.',
    'Do not diagnose medical conditions; for clinical concerns advise consulting a registered dietitian or physician.',
    '',
    'Live User Nutrition Context:',
    `- Name: ${ctx?.profile?.name ?? 'User'}`,
    `- Health Goal: ${ctx?.profile?.goal ?? 'fat_loss'} (${ctx?.profile?.dietPreference ?? 'balanced'})`,
    `- Current Weight: ${ctx?.profile?.weightKg ?? 'N/A'} kg | Target Weight: ${ctx?.profile?.targetWeightKg ?? 'N/A'} kg`,
    `- Selected Date: ${ctx?.selectedDate ?? 'Today'}`,
    `- BMR: ${fmt(ctx?.targets?.bmrKj)} | TDEE: ${fmt(ctx?.targets?.tdeeKj)}`,
    `- Daily Energy Target: ${fmt(ctx?.targets?.targetKj)}`,
    `- Consumed on Selected Date: ${fmt(ctx?.daySummary?.totalKj)} across ${ctx?.daySummary?.entryCount ?? 0} entries`,
    `- Macros Consumed / Target: Protein ${ctx?.daySummary?.totalProtein ?? 0}/${ctx?.targets?.proteinG ?? 0}g, Carbs ${ctx?.daySummary?.totalCarbs ?? 0}/${ctx?.targets?.carbsG ?? 0}g, Fat ${ctx?.daySummary?.totalFat ?? 0}/${ctx?.targets?.fatG ?? 0}g, Fiber ${ctx?.daySummary?.totalFiber ?? 0}/${ctx?.targets?.fiberG ?? 0}g`,
    `- Hydration: ${ctx?.daySummary?.waterMl ?? 0}/${ctx?.targets?.waterMl ?? 0} mL | Sodium: ${ctx?.daySummary?.totalSodiumMg ?? 0} mg`,
    `- 7-Day Average Energy: ${fmt(ctx?.weekAverageKj)}`,
    `- Logged Progress Check-Ins: ${ctx?.progressCount ?? 0}`,
    'Foods Logged on Selected Date:',
    recentList,
  ].join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.post('/api/calvin/chat', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to chat with Calvin.',
        });
        return;
      }

      const rawMessages = Array.isArray(req.body?.messages)
        ? (req.body.messages as IncomingChatMessage[])
        : [];

      const sanitized = rawMessages
        .filter(
          (m) =>
            m &&
            (m.role === 'user' || m.role === 'model') &&
            typeof m.text === 'string' &&
            m.text.trim().length > 0
        )
        .slice(-16)
        .map((m) => ({
          role: m.role,
          parts: [{ text: m.text.trim().slice(0, 2000) }],
        }));

      if (sanitized.length === 0) {
        res.status(400).json({ error: 'Please enter a message for Calvin.' });
        return;
      }

      const context = req.body?.context as CalvinContext | undefined;
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: sanitized,
        config: {
          systemInstruction: buildSystemInstruction(context),
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res
          .status(502)
          .json({ error: 'Calvin did not return a response. Please try again.' });
        return;
      }

      res.json({ reply });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to reach Gemini API.';
      const status =
        /403|PERMISSION_DENIED/i.test(message)
          ? 403
          : /429|RESOURCE_EXHAUSTED/i.test(message)
          ? 429
          : /400|API_KEY_INVALID/i.test(message)
          ? 400
          : 500;
      console.error('Calvin chat error:', message);
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Basal server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
