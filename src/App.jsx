import { useState } from 'react';

const initialForm = {
  targetRole: 'Frontend Developer',
  tone: 'Confident and concise',
  resumeText:
    'Samara Johnson\nsamara@email.com | New York, NY | linkedin.com/in/samara\n\nExperience\nBuilt reusable UI components in React, improved page performance, collaborated with designers, and shipped customer-facing features in an agile team.\nIntegrated frontend features with APIs and supported cross-functional product delivery.\n\nSkills\nReact, JavaScript, HTML, CSS, API integration, Agile collaboration',
  jobDescription:
    'We are hiring a frontend developer with strong React, JavaScript, accessibility, performance optimization, API integration, and cross-functional collaboration experience.'
};

const STOP_WORDS = new Set([
  'about',
  'their',
  'there',
  'would',
  'which',
  'should',
  'using',
  'across',
  'other',
  'these',
  'those',
  'while',
  'where',
  'needs',
  'years',
  'include',
  'including',
  'support',
  'supports',
  'strong',
  'experience',
  'professional',
  'summary',
  'skills',
  'current',
  'resume',
  'description'
]);

const mockResult = buildSmartMockResult(initialForm);

function App() {
  const [form, setForm] = useState(initialForm);
  const [result, setResult] = useState(mockResult);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploadStatus, setUploadStatus] = useState('No file selected yet.');

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleResumeUpload = async (event) => {
    const [file] = event.target.files || [];

    if (!file) {
      return;
    }

    setUploadedFileName(file.name);
    setUploadStatus(`Reading ${file.name}...`);
    setError('');

    try {
      const text = await readResumeFile(file);
      setForm((current) => ({ ...current, resumeText: text }));
      setUploadStatus(`Loaded ${file.name} into the resume text field.`);
    } catch (uploadError) {
      try {
        if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
          setUploadStatus(`Browser parsing failed for ${file.name}. Trying server fallback...`);
          const text = await extractResumeViaServer(file);
          setForm((current) => ({ ...current, resumeText: text }));
          setUploadStatus(`Loaded ${file.name} using the server fallback.`);
          setError('');
          return;
        }
      } catch (fallbackError) {
        setUploadStatus(`Could not read ${file.name}.`);
        setError(
          fallbackError.message ||
            uploadError.message ||
            'Unable to read that file. Try a .txt or text-based .pdf resume.'
        );
        return;
      }

      setUploadStatus(`Could not read ${file.name}.`);
      setError(
        uploadError.message ||
          'Unable to read that file. Try a .txt or text-based .pdf resume.'
      );
    } finally {
      event.target.value = '';
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatus('loading');
    setError('');

    try {
      const nextResult = await tailorResume(form);
      setResult(nextResult);
      setStatus('success');
    } catch (submitError) {
      const fallback = buildSmartMockResult(form);
      setResult(fallback);
      setStatus('success');
      setError(
        submitError.message?.includes('quota') ||
          submitError.message?.includes('429') ||
          submitError.message?.includes('RESOURCE_EXHAUSTED')
          ? 'Live AI hit its current quota, so the app used smart demo tailoring instead.'
          : submitError.message || 'Something went wrong.'
      );
    }
  };

  const handleDownloadPdf = async () => {
    try {
      const pdfBytes = await buildResumePdf(result.tailoredResume, form.targetRole);
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const fileName = `${slugify(result.tailoredResume.name || 'tailored-resume')}.pdf`;

      link.href = url;
      link.download = fileName;
      link.click();
      URL.revokeObjectURL(url);
    } catch (_downloadError) {
      setError('Unable to create the resume PDF.');
    }
  };

  return (
    <div className="page-shell">
      <header className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Portfolio Project 01</p>
          <h1>Resume Tailor AI</h1>
          <p className="hero-text">
            Upload a resume, paste a job description, and generate a tailored
            version that can be downloaded as a polished PDF.
          </p>
        </div>

        <div className="hero-card">
          <p className="hero-card-label">What this version does</p>
          <ul>
            <li>Reads resume text from `.txt` and text-based `.pdf` files.</li>
            <li>Generates role-specific resume content from the job description.</li>
            <li>Creates a clean downloadable PDF of the tailored resume.</li>
          </ul>
        </div>
      </header>

      <main className="workspace">
        <section className="panel input-panel">
          <div className="panel-heading">
            <div>
              <p className="section-kicker">Input</p>
              <h2>Tailoring workspace</h2>
            </div>
            <span className={`status-pill status-${status}`}>
              {status === 'loading' ? 'Generating...' : 'Ready'}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="resume-form">
            <label>
              Target role
              <input
                name="targetRole"
                value={form.targetRole}
                onChange={updateField}
                placeholder="Frontend Developer"
              />
            </label>

            <label>
              Tone
              <input
                name="tone"
                value={form.tone}
                onChange={updateField}
                placeholder="Confident and concise"
              />
            </label>

            <label>
              Current resume text
              <div className="upload-row">
                <label className="file-picker" htmlFor="resume-upload">
                  Upload Resume
                </label>
                <input
                  id="resume-upload"
                  type="file"
                  accept=".txt,.pdf,text/plain,application/pdf"
                  className="file-input"
                  onChange={handleResumeUpload}
                />
                <span className="upload-note">
                  {uploadedFileName || 'Use a .txt or .pdf resume file'}
                </span>
              </div>
              <p className="upload-status">{uploadStatus}</p>
              <textarea
                name="resumeText"
                value={form.resumeText}
                onChange={updateField}
                rows="11"
              />
            </label>

            <label>
              Job description
              <textarea
                name="jobDescription"
                value={form.jobDescription}
                onChange={updateField}
                rows="11"
              />
            </label>

            <div className="action-row">
              <button type="submit" className="primary-button">
                Tailor Resume
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={handleDownloadPdf}
                disabled={!result?.tailoredResume}
              >
                Download PDF
              </button>
            </div>
          </form>

          {error ? <p className="error-text">{error}</p> : null}
        </section>

        <section className="panel output-panel">
          <div className="panel-heading">
            <div>
              <p className="section-kicker">Output</p>
              <h2>AI recommendations</h2>
            </div>
          </div>

          <article className="result-card">
            <h3>Fit summary</h3>
            <p>{result.summary}</p>
          </article>

          <article className="result-card">
            <h3>Rewritten bullet points</h3>
            <ul>
              {result.rewrittenBullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          </article>

          <article className="result-card split-card">
            <div>
              <h3>Missing keywords</h3>
              <ul className="chip-list">
                {result.missingKeywords.map((keyword) => (
                  <li key={keyword}>{keyword}</li>
                ))}
              </ul>
            </div>

            <div>
              <h3>Interview pitch</h3>
              <p>{result.interviewPitch}</p>
            </div>
          </article>

          <article className="result-card">
            <div className="preview-header">
              <div>
                <h3>Tailored resume preview</h3>
                <p className="preview-subtitle">
                  This content is what will be used to generate the downloadable PDF.
                </p>
              </div>
              <button type="button" className="secondary-button" onClick={handleDownloadPdf}>
                Download PDF
              </button>
            </div>

            <div className="resume-preview">
              <h2>{result.tailoredResume.name}</h2>
              <p className="resume-title">{result.tailoredResume.title}</p>
              <p className="resume-contact">{result.tailoredResume.contact}</p>

              <section>
                <h4>Professional Summary</h4>
                <p>{result.tailoredResume.professionalSummary}</p>
              </section>

              <section>
                <h4>Experience Highlights</h4>
                <ul>
                  {result.tailoredResume.experienceHighlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>

              <section>
                <h4>Key Skills</h4>
                <ul className="chip-list">
                  {result.tailoredResume.keySkills.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            </div>
          </article>
        </section>
      </main>
    </div>
  );
}

async function tailorResume(form) {
  const apiMode = import.meta.env.VITE_API_MODE || 'mock';

  if (apiMode === 'mock') {
    await new Promise((resolve) => setTimeout(resolve, 700));
    return buildMockResult(form);
  }

  const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8787';
  let response;

  try {
    response = await fetch(`${baseUrl}/api/tailor`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(form)
    });
  } catch (_networkError) {
    throw new Error(
      'Could not reach the API server. Restart `npm run dev` and `npm run server`, then try again.'
    );
  }

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || 'Unable to generate tailored resume content.');
  }

  return response.json();
}

function buildMockResult(form) {
  return buildSmartMockResult(form);
}

async function readResumeFile(file) {
  const lowerName = file.name.toLowerCase();

  if (file.type.startsWith('text/') || lowerName.endsWith('.txt')) {
    return file.text();
  }

  if (file.type === 'application/pdf' || lowerName.endsWith('.pdf')) {
    return readPdfText(file);
  }

  throw new Error('Unsupported file type');
}

async function extractResumeViaServer(file) {
  const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8787';
  const formData = new FormData();
  formData.append('resume', file);

  let response;

  try {
    response = await fetch(`${baseUrl}/api/extract-resume`, {
      method: 'POST',
      body: formData
    });
  } catch (_networkError) {
    throw new Error(
      'Could not reach the API server for PDF extraction. Restart `npm run server` and try again.'
    );
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.error || 'Server fallback could not read that PDF.');
  }

  if (!payload.text) {
    throw new Error('Server fallback did not return any resume text.');
  }

  return payload.text;
}

async function readPdfText(file) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const buffer = await file.arrayBuffer();
  const pdfData = new Uint8Array(buffer);
  const pdf = await getDocument({
    data: pdfData,
    useWorkerFetch: false,
    isEvalSupported: false
  }).promise;
  const pages = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const rows = groupPdfItemsIntoRows(textContent.items);
    const pageText = rows
      .map((row) => row.join(' ').replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');

    if (pageText) {
      pages.push(pageText);
    }
  }

  const text = pages.join('\n\n');

  if (!text) {
    throw new Error('This PDF opened, but no readable text was extracted from it.');
  }

  return text;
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

function parseResumeText(text) {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const name = lines[0] || 'Candidate Name';
  const contact = lines[1] || 'Email | Phone | LinkedIn';
  const skillsLine =
    lines.find((line) => line.toLowerCase().startsWith('skills')) || '';
  const skills = skillsLine
    .replace(/^skills[:\s-]*/i, '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  return {
    name,
    contact,
    skills: skills.length ? skills : ['Communication', 'Problem Solving', 'Analysis'],
    bullets: lines.filter((line) => line.length > 35).slice(2, 10)
  };
}

function buildSmartMockResult(form) {
  const parsedResume = parseResumeText(form.resumeText);
  const jdKeywords = extractKeywords(form.jobDescription);
  const roleKeywords = extractKeywords(`${form.targetRole} ${form.jobDescription}`);
  const resumeBullets = parsedResume.bullets.length
    ? parsedResume.bullets
    : ['Supported business operations, cross-team communication, and process improvement initiatives.'];
  const rewrittenBullets = resumeBullets
    .slice(0, 4)
    .map((bullet, index) => rewriteBullet(bullet, roleKeywords[index], form.targetRole, form.tone));
  const missingKeywords = jdKeywords
    .filter((keyword) => !includesLoosely(form.resumeText, keyword))
    .slice(0, 5);
  const keySkills = [...new Set([...parsedResume.skills, ...jdKeywords])].slice(0, 8);
  const summaryKeywords = keySkills.slice(0, 4).join(', ');

  return {
    summary: `Targeting ${form.targetRole}: this resume already shows relevant experience, and the demo engine is emphasizing ${summaryKeywords.toLowerCase()} to better match the job description.`,
    rewrittenBullets,
    missingKeywords,
    interviewPitch: `I bring experience that connects well to ${form.targetRole.toLowerCase()} work, especially around ${keySkills
      .slice(0, 3)
      .join(', ')}. I enjoy translating business needs into clear execution, collaborating across teams, and improving how work gets done.`,
    tailoredResume: {
      name: parsedResume.name,
      title: form.targetRole,
      contact: parsedResume.contact,
      professionalSummary: `${form.targetRole} candidate with hands-on experience in ${summaryKeywords.toLowerCase()} and a ${form.tone.toLowerCase()} approach to delivering measurable business value.`,
      experienceHighlights: rewrittenBullets,
      keySkills
    }
  };
}

function extractKeywords(text) {
  const phrases = [
    'business analysis',
    'data analysis',
    'stakeholder management',
    'requirements gathering',
    'process improvement',
    'financial systems',
    'oracle erp',
    'power bi',
    'sql',
    'python',
    'tableau',
    'dashboard development',
    'cross-functional collaboration',
    'testing',
    'documentation',
    'accessibility',
    'api integration',
    'performance optimization',
    'react',
    'javascript'
  ];

  const matchedPhrases = phrases.filter((phrase) => includesLoosely(text, phrase));
  const frequentWords = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 4 && !STOP_WORDS.has(word))
    .reduce((counts, word) => {
      counts.set(word, (counts.get(word) || 0) + 1);
      return counts;
    }, new Map());

  const rankedWords = [...frequentWords.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 8)
    .map(([word]) => toTitleCase(word));

  return [...new Set([...matchedPhrases.map(toTitleCase), ...rankedWords])];
}

function rewriteBullet(bullet, keyword, targetRole, tone) {
  const cleanBullet = bullet.replace(/^[-•]\s*/, '').trim();
  const emphasis = keyword ? ` with added emphasis on ${keyword}` : '';
  const tonePhrase = tone ? `${tone.toLowerCase()} communication` : 'clear communication';

  return `${cleanBullet.replace(/\.$/, '')}, aligned to ${targetRole.toLowerCase()} priorities${emphasis} and ${tonePhrase}.`;
}

function includesLoosely(text, keyword) {
  return text.toLowerCase().includes(keyword.toLowerCase());
}

function toTitleCase(value) {
  return value
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}


async function buildResumePdf(tailoredResume, targetRole) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([612, 792]);
  const { width, height } = page.getSize();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const margin = 56;
  const contentWidth = width - margin * 2;
  let cursorY = height - margin;

  page.drawText(tailoredResume.name, {
    x: margin,
    y: cursorY,
    size: 24,
    font: fontBold,
    color: rgb(0.08, 0.11, 0.16)
  });
  cursorY -= 24;

  page.drawText(tailoredResume.title || targetRole, {
    x: margin,
    y: cursorY,
    size: 13,
    font: fontRegular,
    color: rgb(0.22, 0.37, 0.6)
  });
  cursorY -= 18;

  page.drawText(tailoredResume.contact, {
    x: margin,
    y: cursorY,
    size: 10,
    font: fontRegular,
    color: rgb(0.35, 0.38, 0.43)
  });
  cursorY -= 28;

  cursorY = drawSection(page, 'Professional Summary', tailoredResume.professionalSummary, {
    cursorY,
    margin,
    contentWidth,
    fontBold,
    fontRegular
  });

  cursorY = drawBulletSection(page, 'Experience Highlights', tailoredResume.experienceHighlights, {
    cursorY,
    margin,
    contentWidth,
    fontBold,
    fontRegular
  });

  drawBulletSection(page, 'Key Skills', tailoredResume.keySkills, {
    cursorY,
    margin,
    contentWidth,
    fontBold,
    fontRegular
  });

  return pdfDoc.save();
}

function drawSection(page, heading, body, options) {
  const { cursorY, margin, contentWidth, fontBold, fontRegular } = options;
  let nextY = cursorY;

  page.drawText(heading, {
    x: margin,
    y: nextY,
    size: 12,
    font: fontBold,
    color: rgb(0.08, 0.11, 0.16)
  });
  nextY -= 18;

  const lines = wrapText(body, fontRegular, 11, contentWidth);
  lines.forEach((line) => {
    page.drawText(line, {
      x: margin,
      y: nextY,
      size: 11,
      font: fontRegular,
      color: rgb(0.18, 0.2, 0.24)
    });
    nextY -= 14;
  });

  return nextY - 12;
}

function drawBulletSection(page, heading, items, options) {
  const { cursorY, margin, contentWidth, fontBold, fontRegular } = options;
  let nextY = cursorY;

  page.drawText(heading, {
    x: margin,
    y: nextY,
    size: 12,
    font: fontBold,
    color: rgb(0.08, 0.11, 0.16)
  });
  nextY -= 18;

  items.forEach((item) => {
    const lines = wrapText(item, fontRegular, 11, contentWidth - 16);
    lines.forEach((line, index) => {
      page.drawText(index === 0 ? `• ${line}` : `  ${line}`, {
        x: margin,
        y: nextY,
        size: 11,
        font: fontRegular,
        color: rgb(0.18, 0.2, 0.24)
      });
      nextY -= 14;
    });
    nextY -= 6;
  });

  return nextY - 8;
}

function wrapText(text, font, size, maxWidth) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let currentLine = '';

  words.forEach((word) => {
    const candidate = currentLine ? `${currentLine} ${word}` : word;

    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      currentLine = candidate;
    } else {
      if (currentLine) {
        lines.push(currentLine);
      }
      currentLine = word;
    }
  });

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export default App;
