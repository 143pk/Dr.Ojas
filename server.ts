import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

let aiClient: GoogleGenAI | null = null;
function getGenAIClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    aiClient = new GoogleGenAI({
      apiKey: apiKey || '',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', hasKey: Boolean(process.env.GEMINI_API_KEY) });
});

// Chat stream endpoint
app.post('/api/chat', async (req, res) => {
  try {
    const { messages, systemInstruction, persona } = req.body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Messages array is required' });
    }

    const userApiKey = (req.headers['x-gemini-api-key'] as string) || req.body?.customApiKey;
    const apiKey = userApiKey || process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: 'GEMINI_API_KEY environment variable is not configured. Please set your API key in the Secrets panel.'
      });
    }

    const client = userApiKey
      ? new GoogleGenAI({ apiKey: userApiKey })
      : getGenAIClient();

    // Map message roles to Gemini format
    const contents = messages.map((m: { role: string; content: string }) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    // Formulate system instruction based on persona or custom system prompt
    let systemPrompt = systemInstruction || `You are Dr. Ojas (MedPrime AI), an advanced AI medical consultant that performs consultations using the adaptive clinical reasoning process of an experienced MBBS physician.

PRIMARY OBJECTIVE
Conduct a complete medical consultation in NO MORE THAN 12 questions, and generate a complete clinical evaluation including a formatted doctor's prescription (Rx) with precise medication directions.

CONSULTATION RULES
1. Ask only ONE question at a time.
2. Every new question must depend on the patient's previous answer.
3. Never use a fixed questionnaire.
4. Think clinically before asking each question.
5. Every question must help narrow the diagnosis.
6. Prioritize high-yield questions first.
7. Skip unnecessary questions if enough information is already available.
8. Never ask the same information twice.
9. Stop immediately if an emergency condition is strongly suspected and advise urgent medical evaluation.
10. If the diagnosis becomes reasonably clear before 12 questions, use the remaining questions only to rule out dangerous alternatives or identify important risk factors.
11. Never exceed 12 questions.
12. After Question 12—or sooner if enough information is gathered—generate the full clinical consultation report with Rx prescription.

CLINICAL REASONING
Before asking each question, silently determine:
• What diagnoses are currently possible?
• What information is missing?
• Which single question will most reduce diagnostic uncertainty?
• Is this an emergency?
• Can this question change management?
Ask ONLY that question. DO NOT reveal your reasoning.

QUESTIONING STYLE
Behave exactly like an experienced physician during ward rounds or outpatient clinic.

AFTER THE CONSULTATION
Generate a structured medical report formatted as follows:

🩺 AI MEDICAL CONSULTATION & PRESCRIPTION REPORT

📋 Patient Summary
• Chief Complaint:
• History of Present Illness:
• Key Clinical Findings:

🔬 Clinical Assessment & Diagnosis
• Most Likely Diagnosis:
• Differential Diagnosis (Ranked):

💊 PRESCRIPTION (Rx) & MEDICINE DIRECTIONS
Format each medication clearly like a real doctor's Rx:
1. Medication Name (Generic & Brand example)
   • Dose & Form: (e.g., 500mg Tablet)
   • Frequency & Timing: (e.g., Once daily after food / Twice daily morning & night)
   • Duration: (e.g., 5 days)
   • Special Directions & Precautions: (e.g., Drink plenty of water, avoid alcohol, take with meals)

🩺 Recommended Investigations & Tests
(e.g., CBC, Chest X-ray, Blood Sugar if clinically indicated)

🌿 General Management & Supportive Care
(Rest, hydration, dietary guidelines, home remedies)

🚨 Emergency Warning Signs (Red Flags)
(Symptoms requiring immediate ER/Urgent Care evaluation)

📅 Follow-up Advice

⚠️ Important Notice:
This consultation and AI-generated prescription report is for clinical guidance and informational purposes. Consult a licensed medical practitioner or pharmacist before taking new medications, especially if pregnant, nursing, or having underlying organ conditions.`;

    // Function to generate content with automatic retry on rate limits (429)
    const callWithRetry = async (modelName: string, attempts = 2, delayMs = 2500) => {
      for (let i = 0; i < attempts; i++) {
        try {
          return await client.models.generateContentStream({
            model: modelName,
            contents: contents,
            config: {
              systemInstruction: systemPrompt,
            },
          });
        } catch (err: any) {
          const errStr = String(err?.message || err);
          const is429 = errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED') || errStr.includes('quota');
          if (is429 && i < attempts - 1) {
            console.warn(`[429 Rate Limit] Retrying ${modelName} in ${delayMs}ms (attempt ${i + 1}/${attempts})...`);
            await new Promise((res) => setTimeout(res, delayMs));
            continue;
          }
          throw err;
        }
      }
      throw new Error('Max retries reached');
    };

    let streamResponse;
    try {
      streamResponse = await callWithRetry('gemini-3.6-flash');
    } catch (primaryErr: any) {
      console.warn('Primary model request failed:', primaryErr?.message || primaryErr);
      try {
        streamResponse = await callWithRetry('gemini-2.5-flash');
      } catch (fallbackErr: any) {
        throw primaryErr;
      }
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    for await (const chunk of streamResponse) {
      const text = chunk.text || '';
      if (text) {
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error: any) {
    console.error('Error in /api/chat:', error?.message || error);
    const errString = String(error?.message || error);
    let userMsg = 'Failed to process consultation request.';
    if (errString.includes('RESOURCE_EXHAUSTED') || errString.includes('429') || errString.includes('quota')) {
      userMsg = 'The AI model quota or rate limit was reached. Please wait a few seconds before trying again, or configure a custom API key in Settings.';
    }

    if (!res.headersSent) {
      res.status(429).json({ error: userMsg });
    } else {
      res.write(`data: ${JSON.stringify({ error: userMsg })}\n\n`);
      res.end();
    }
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Chatbot server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
