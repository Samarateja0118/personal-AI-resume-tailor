# Resume Tailor AI

A portfolio-ready React + JavaScript project that helps job seekers tailor resume content to a job description using AI. It supports Gemini-powered live tailoring and a smarter local demo fallback when API quota is unavailable.

## What this project shows

- React UI composition and state management
- JavaScript API integration
- Gemini live AI integration
- Smart local demo fallback for portfolio demos
- PDF upload with browser parsing plus server-side fallback
- Downloadable tailored resume PDF generation
- Product thinking around a realistic hiring workflow

## Stack

- React
- Vite
- Express
- Plain JavaScript
- Gemini API
- `pdfjs-dist`
- `pdf-lib`

## Run locally

1. Install dependencies:

```bash
npm install
```

2. Copy environment variables:

```bash
cp .env.example .env
```

3. Start the frontend:

```bash
npm run dev
```

4. Optional: start the AI server in another terminal:

```bash
npm run server
```

By default, the app runs in `mock` mode so you can demo it immediately without configuring an API key.

## Demo mode

The smarter demo fallback:

- reads the uploaded or pasted resume text
- pulls likely keywords from the job description
- rewrites bullets based on the target role
- generates a tailored summary, skills list, and interview pitch
- keeps the app usable when Gemini rate limits or quota limits are hit

## Enable live AI responses

Update `.env`:

```env
VITE_API_MODE=live
VITE_API_BASE_URL=http://localhost:8787
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-2.0-flash
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta
```

Then run the frontend and server together. The server calls Gemini and returns:

- fit summary
- rewritten resume bullets
- missing keywords
- a short interview pitch
- a tailored resume structure used for downloadable PDF output

If Gemini rate limits are hit, the app automatically falls back to the smarter demo tailoring instead of failing completely.

## Notes

- `.env` is ignored by git and should never be committed
- use `.env.example` as the safe template for GitHub
- rotate any API keys that were ever exposed in screenshots or shared publicly

## Good next upgrades

- auth with Supabase or Firebase
- saved tailoring history
- multi-page PDF generation for longer resumes
- DOCX upload support
- scoring for ATS match percentage 
- planning on starting with ATS match percentage

