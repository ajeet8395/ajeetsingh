# Ajeet Singh — Portfolio

My personal portfolio: experience, education, skills, projects and a contact form.

## Tech stack

- Next.js 15 (App Router), React 18, TypeScript
- Tailwind CSS, Framer Motion, next-themes (light and dark mode)
- Resend for contact form email

## Getting started

```sh
npm ci
npm run dev
```

The site runs at http://localhost:3000.

### Environment variables

Create `.env.local` in the project root:

```
RESEND_API_KEY=your_resend_api_key
```

The site works without it, but the contact form returns an error.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Type-check and create a production build |
| `npm run start` | Serve the production build |

## Project structure

```
app/                  Pages, layout and the send-email API route
components/           One component per section of the page
components/ui/        Shared UI components
public/               Images and resume
```

## Updating content

| Content | File |
|---|---|
| Intro and links | `components/hero.tsx` |
| Experience | `components/experience.tsx` |
| Education | `components/education.tsx` |
| Skills | `components/skills.tsx` |
| Projects | `components/projects.tsx` |
| Resume | `public/AjeetSingh.pdf` |
