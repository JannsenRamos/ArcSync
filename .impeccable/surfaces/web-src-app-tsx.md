---
version: 1
slug: "web-src-app-tsx"
primary_target: "web/src/App.tsx"
related_targets: []
---

# Surface brief: ArcSync app (web/)

Scope: the whole single-page app in web/ (repo picker, feature request, decision, spec, audit drawer).
Mode: Operate. Audience: product managers (PRODUCT.md). Job: get a go/no-go and a size for a feature against a real codebase, then hand the spec to engineering.
Constraints: IBM Bob audit + export stay available as a secondary drawer. No unsourced stats. Not too technical, not playful, not sparse.
User chose the "Planning notice" card (IMPECCABLE'S PICK) over the rolled Card catalogue and the usual.

## Direction contract

THESIS: Every feature request gets an official decision, like a planning-permission notice: Fits / Fits with conditions / Does not fit, with a size and numbered conditions. Refuses the indigo AI-tool dashboard of glass panels and gradients.

OWN-WORLD: Official letter stock (#f4f1ea ground, white letter sheet), council navy ink (#16233b) for the top bar and text, decision-stamp green (#1f7a4d), amber (#a86a12) for conditions, refusal brick (#b8432f), warm rule grey (#c9c2b2). Public Sans throughout, one family; tabular numerals. Square-ish 4px corners, hairline rules, no shadows beyond a soft letter lift.

STORY: The PM picks a repository (or uploads a zip), sees the detected stack, writes the feature in plain words, requests a decision, reads the stamped verdict and size first, then the reasoning and conditions, checks the referenced plans (anchor files), and copies or downloads the full specification.

FIRST VIEWPORT: Navy top bar: ArcSync, repository select, detected stack chips, Audit log button at right. Below, request row (feature name, description, Request decision). Main column: the decision letter with reference line, rotated decision stamp at top right, feature title, plain-language reasoning, conditions. Right column 380px: Size box (Fibonacci number, scale track) and Plans referenced schedule.

FORM: seed: ea860e68d38fad13; list position: my rank 1 (IMPECCABLE'S PICK, user-chosen over assigned index 6, card catalogue).

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

Signature move: the decision stamp, which presses onto the letter when a result lands (scale + rotate settle, 220ms), colour and wording from the verdict.
