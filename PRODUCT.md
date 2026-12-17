# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary: product managers planning a feature against a codebase they did not write. They describe a feature in plain language and need to know, before committing, whether it fits the existing architecture, how big it is, and what it touches. They are not necessarily able to read the code themselves.

Secondary (inferred from README, not re-confirmed): tech leads and developers checking which files and patterns a feature affects.

## Product Purpose
Arch-Sync (ArcSync) turns a plain-language feature request into a technical specification grounded in an indexed repository: the detected tech stack, database, API endpoints and the most relevant files. Success is a spec a PM can hand to engineering without a clarification meeting, because it never proposes a framework or database the project does not use.

## Positioning
It reads the actual repository first. Retrieval weights files by architectural role (models/schemas 3.0x, routes/auth 2.5x, middleware 2.0x, config 1.8x, services/utils 1.5x) and expands domain synonyms, so the spec is anchored to real files rather than a generic template.

## Operating Context
A single session: pick a sample repository or upload a .zip of one, confirm the detected stack, write a feature name and intent, generate, then read, copy or download the spec. Built for the IBM Bob Dev Day Hackathon 2026; deployed on Vercel as a FastAPI serverless function.

## Capabilities and Constraints
- API (FastAPI, `/api/v1`): list repos, health/metadata per repo, generate spec, upload repo zip, delete uploaded repo, export IBM Bob audit session, latest audit logs.
- Generate returns: complexity (Fibonacci scale), verdict, reasoning, anchor files (tags, relevance, endpoints), full markdown spec, tech stack, database.
- Generation calls IBM watsonx (Granite) through IBM Bob; it is slow and bound by Vercel function duration.
- Uploads live in `/tmp` on Vercel and may disappear between requests.
- The IBM Bob audit trail and session export are hackathon compliance deliverables: they must stay available, as a secondary surface rather than the focus.
- Terminology: "feature intent", "grounded specification", "anchor files", "verdict", "complexity".

## Brand Commitments
Name: Arch-Sync / ArcSync. Credits IBM Bob and watsonx as the engine. No binding visual identity.

## Evidence on Hand
Sample repos under `sample_repos/`; demo video linked in README.md. The README's "40% of sprint time" and "40% more accurate retrieval" figures are unsourced: do not surface them in UI copy.

## Product Principles
1. Verdict first: a PM should get "does this fit, and how big is it" before the detail.
2. Show the grounding: every claim points back to a real file or detected fact.
3. Plain language over jargon; technical depth one step away, never hidden.
4. Compliance is present but quiet.
