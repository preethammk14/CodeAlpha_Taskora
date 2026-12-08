import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI, Type } from '@google/genai';

interface AiRequestLike extends IncomingMessage {
  body?: unknown;
  method?: string;
}

interface AiResponseLike extends ServerResponse {
  status?: (code: number) => AiResponseLike;
  json?: (payload: unknown) => void;
}

function sendJson(res: AiResponseLike, statusCode: number, payload: unknown): void {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    const next = res.status(statusCode);
    if (typeof next?.json === 'function') {
      next.json(payload);
      return;
    }
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: AiRequestLike): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > 64 * 1024) {
        reject(new Error('Request payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw) as Record<string, unknown>);
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

function clampStringArray(val: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => clampString(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export default async function handler(req: AiRequestLike, res: AiResponseLike): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    sendJson(res, 503, {
      error: 'Gemini AI is not configured on the server yet. Add GEMINI_API_KEY in your environment settings.',
    });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request body' });
    return;
  }

  const mode = clampString(body.mode, 32);
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  try {
    if (mode === 'smart-add') {
      const text = clampString(body.text, 500);
      if (!text) {
        sendJson(res, 400, { error: 'Please enter a task description to parse.' });
        return;
      }

      const members = clampStringArray(body.members, 25, 80);
      const columns = clampStringArray(body.columns, 15, 60);
      const todayIso = clampString(body.todayIso, 20) || new Date().toISOString().slice(0, 10);

      const prompt = [
        `Today's ISO date is ${todayIso}.`,
        `Available team member names: ${members.length ? members.join(', ') : 'None'}.`,
        `Available board columns: ${columns.length ? columns.join(', ') : 'To Do, In Progress, Done'}.`,
        `Parse this natural-language task request into structured fields: "${text}".`,
        `Rules:`,
        `- title: concise, actionable task title without metadata words like "high priority" or "due friday".`,
        `- priority: one of Low, Medium, High, Urgent (default Medium if unspecified).`,
        `- assigneeName: exact matching member name from the list above, or empty string if none mentioned.`,
        `- columnTitle: matching column from the list above if implied, otherwise empty string.`,
        `- dueDate: YYYY-MM-DD computed relative to ${todayIso} if a date/weekday/relative day is mentioned, else empty string.`,
        `- labels: up to 3 short topic tags.`,
        `- subtasks: up to 4 short checklist items if implied, else empty array.`,
        `- recurrence: one of none, daily, weekly, monthly.`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              priority: { type: Type.STRING, enum: ['Low', 'Medium', 'High', 'Urgent'] },
              assigneeName: { type: Type.STRING },
              columnTitle: { type: Type.STRING },
              dueDate: { type: Type.STRING },
              labels: { type: Type.ARRAY, items: { type: Type.STRING } },
              subtasks: { type: Type.ARRAY, items: { type: Type.STRING } },
              recurrence: { type: Type.STRING, enum: ['none', 'daily', 'weekly', 'monthly'] },
            },
            required: ['title', 'priority', 'labels', 'subtasks', 'recurrence'],
          },
        },
      });

      const rawText = response.text || '{}';
      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      sendJson(res, 200, { task: parsed });
      return;
    }

    if (mode === 'weekly-summary') {
      const projectName = clampString(body.projectName, 100) || 'Project';
      const metrics = (body.metrics && typeof body.metrics === 'object' ? body.metrics : {}) as Record<string, unknown>;
      const overdueTitles = clampStringArray(body.overdueTitles, 8, 120);
      const blockedTitles = clampStringArray(body.blockedTitles, 8, 120);
      const recentCompletedTitles = clampStringArray(body.recentCompletedTitles, 8, 120);
      const inProgressTitles = clampStringArray(body.inProgressTitles, 8, 120);

      const prompt = [
        `Write a crisp, factual weekly progress summary for project "${projectName}".`,
        `Metrics: total=${Number(metrics.total || 0)}, completed=${Number(metrics.completed || 0)}, completedThisWeek=${Number(metrics.completedThisWeek || 0)}, inProgress=${Number(metrics.inProgress || 0)}, overdue=${Number(metrics.overdue || 0)}, blocked=${Number(metrics.blocked || 0)}, healthScore=${Number(metrics.healthScore || 0)}/100.`,
        `Recently completed tasks: ${recentCompletedTitles.join('; ') || 'None logged this week'}.`,
        `In progress tasks: ${inProgressTitles.join('; ') || 'None'}.`,
        `Overdue tasks: ${overdueTitles.join('; ') || 'None'}.`,
        `Blocked tasks: ${blockedTitles.join('; ') || 'None'}.`,
        `Format strictly as:`,
        `1) A 2-3 sentence executive summary paragraph.`,
        `2) Three short bullet points starting with "- " covering Wins, Risks/Blockers, and Recommended Next Focus.`,
        `Keep total length under 130 words. Use plain text only (no markdown headings or bold asterisks).`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          temperature: 0.35,
        },
      });

      sendJson(res, 200, {
        summary: clampString(response.text, 1800) || 'No summary could be generated.',
      });
      return;
    }

    sendJson(res, 400, { error: 'Unsupported AI mode.' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI request failed.';
    sendJson(res, 500, { error: message });
  }
}
