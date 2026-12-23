# Resume Builder

A free, guided resume builder. You provide the information; it helps you turn it into an opportunity.

- Guided questions that adapt to school students, graduates, professionals and others
- Live preview, 12 templates, and control of fonts, colours, spacing and page breaks
- Writing help that only rewords what you wrote
- Resume check and job match, both estimates that run in the browser
- PDF with selectable text, Word and print
- Import from PDF or Word
- Works without an account; an optional account syncs resumes between devices

## Run it

```
npm install
npm run dev      # http://localhost:5200
npm test
npm run build
```

## Accounts

`.env` holds the Supabase project address and its publishable key. Both are public by design; row level security protects the data. Run `supabase/schema.sql` once in the Supabase SQL editor to create the tables and rules. Add the site's address to the allowed redirect URLs.

## AI writer (optional)

Without it, the built-in writing help is used. To turn it on:

1. Deploy `supabase/functions/resume-ai` as a Supabase Edge Function.
2. Store `ANTHROPIC_API_KEY` as a Supabase secret. Never put it in `.env` or in this repository.
3. Build with `VITE_AI=on`.

Signed-in people get 40 AI requests a day.
