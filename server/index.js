import express from 'express';
import multer from 'multer';

const app = express();
const port = Number(process.env.PORT || 8787);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }
});

app.use((request, response, next) => {
  response.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
  response.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (request.method === 'OPTIONS') {
    return response.sendStatus(204);
  }

  return next();
});

app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_request, response) => {
  response.json({ ok: true });
});

app.post('/api/extract-resume', upload.single('resume'), async (request, response) => {
  const file = request.file;

  if (!file) {
    return response.status(400).json({
      error: 'Please upload a resume file.'
    });
  }

  try {
    const fileName = file.originalname.toLowerCase();
    let extractedText = '';

    if (file.mimetype.startsWith('text/') || fileName.endsWith('.txt')) {
      extractedText = file.buffer.toString('utf8');
    } else if (file.mimetype === 'application/pdf' || fileName.endsWith('.pdf')) {
      extractedText = await readPdfBuffer(file.buffer);
    } else {
      return response.status(400).json({
        error: 'Unsupported file type. Use .txt or .pdf.'
      });
    }

    if (!extractedText.trim()) {
      return response.status(422).json({
        error: 'The uploaded file did not contain readable text.'
      });
    }

    return response.json({
      text: extractedText
    });
  } catch (error) {
    return response.status(500).json({
      error: error.message || 'Unable to extract text from the uploaded resume.'
    });
  }
});

app.post('/api/tailor', async (request, response) => {
  const { targetRole, tone, resumeText, jobDescription } = request.body ?? {};

  if (!resumeText || !jobDescription) {
    return response.status(400).json({
      error: 'Resume text and job description are required.'
    });
  }

  if (!process.env.AI_API_KEY) {
    const geminiApiKey = process.env.GEMINI_API_KEY || process.env.AI_API_KEY;

    if (!geminiApiKey) {
      return response.status(500).json({
        error: 'Missing GEMINI_API_KEY. Use mock mode or configure your server environment.'
      });
    }
  }

  const prompt = [
    'You are an expert career coach and resume editor.',
    `Target role: ${targetRole || 'Not provided'}`,
    `Preferred tone: ${tone || 'Not provided'}`,
    `Resume text:\n${resumeText}`,
    `Job description:\n${jobDescription}`,
    'Create a tailored version of the resume that is realistic, ATS-friendly, and ready to export as a clean one-page PDF.',
    'Preserve factual integrity. Improve wording, emphasis, and keyword alignment, but do not invent employers, degrees, dates, or achievements that are not supported by the provided resume.',
    'Return strict JSON with keys: summary, rewrittenBullets, missingKeywords, interviewPitch, tailoredResume.',
    'rewrittenBullets and missingKeywords must be arrays of strings.',
    'tailoredResume must be an object with keys: name, title, contact, professionalSummary, experienceHighlights, keySkills.',
    'experienceHighlights and keySkills must be arrays of strings.'
  ].join('\n\n');

  try {
    const geminiApiKey = process.env.GEMINI_API_KEY || process.env.AI_API_KEY;
    const model = process.env.GEMINI_MODEL || process.env.AI_MODEL || 'gemini-2.0-flash';
    const aiResponse = await fetch(
      `${process.env.AI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta'}/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiApiKey
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            responseJsonSchema: {
              type: 'object',
              additionalProperties: false,
              properties: {
                summary: { type: 'string' },
                rewrittenBullets: {
                  type: 'array',
                  items: { type: 'string' }
                },
                missingKeywords: {
                  type: 'array',
                  items: { type: 'string' }
                },
                interviewPitch: { type: 'string' },
                tailoredResume: {
                  type: 'object',
                  additionalProperties: false,
                  properties: {
                    name: { type: 'string' },
                    title: { type: 'string' },
                    contact: { type: 'string' },
                    professionalSummary: { type: 'string' },
                    experienceHighlights: {
                      type: 'array',
                      items: { type: 'string' }
                    },
                    keySkills: {
                      type: 'array',
                      items: { type: 'string' }
                    }
                  },
                  required: [
                    'name',
                    'title',
                    'contact',
                    'professionalSummary',
                    'experienceHighlights',
                    'keySkills'
                  ]
                }
              },
              required: [
                'summary',
                'rewrittenBullets',
                'missingKeywords',
                'interviewPitch',
                'tailoredResume'
              ]
            }
          }
        })
      }
    );

    if (!aiResponse.ok) {
      const errorPayload = await aiResponse.text();
      return response.status(502).json({
        error: `AI request failed: ${errorPayload}`
      });
    }

    const payload = await aiResponse.json();
    const outputText = payload.candidates?.[0]?.content?.parts?.find((part) => part.text)?.text;

    if (!outputText) {
      return response.status(502).json({
        error: 'AI response did not include structured output.'
      });
    }

    return response.json(JSON.parse(outputText));
  } catch (error) {
    return response.status(500).json({
      error: error.message || 'Unexpected server error.'
    });
  }
});

app.listen(port, () => {
  console.log(`Resume Tailor API listening on http://localhost:${port}`);
});

async function readPdfBuffer(buffer) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await getDocument({
    data: new Uint8Array(buffer),
    useWorkerFetch: false,
    isEvalSupported: false
  }).promise;
  const pages = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const pageText = groupPdfItemsIntoRows(textContent.items)
      .map((row) => row.join(' ').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');

    if (pageText) {
      pages.push(pageText);
    }
  }

  return pages.join('\n\n');
}

function groupPdfItemsIntoRows(items) {
  const rows = [];

  items.forEach((item) => {
    if (!('str' in item) || !item.str?.trim()) {
      return;
    }

    const y = Math.round(item.transform?.[5] ?? 0);
    const existingRow = rows.find((row) => Math.abs(row.y - y) <= 2);

    if (existingRow) {
      existingRow.items.push(item);
      return;
    }

    rows.push({ y, items: [item] });
  });

  return rows
    .sort((left, right) => right.y - left.y)
    .map((row) =>
      row.items
        .sort((left, right) => (left.transform?.[4] ?? 0) - (right.transform?.[4] ?? 0))
        .map((item) => item.str)
    );
}
