# Agent Instructions — E-Monev

## Project Sources of Truth

Before implementation, read the documents relevant to the task in `docs/` and the
API contract at `api/openapi.yaml`. Do not introduce roles, workflow states, or
domain behavior that conflicts with those files.

## Mandatory UI/UX Workflow

For every task that designs, builds, reviews, or changes frontend UI/UX:

1. Read `.opencode/skills/ui-ux-pro-max/SKILL.md` completely and follow its workflow.
2. Read `design-system/e-monev/MASTER.md` as the global UI source of truth.
3. Check `design-system/e-monev/pages/<page-name>.md`. If it exists, its rules
   override the master only for that page.
4. Read `docs/UI_UX_GUIDELINES.md` for E-monev-specific behavior and acceptance criteria.
5. Use the Next.js stack guidance from the skill when producing frontend code.

The user's explicit design decisions override generated skill recommendations:

- Font family is Inter for headings, body, forms, tables, and charts.
- Default theme is light and lightweight.
- Use semantic design tokens; do not invent ad-hoc colors per component.
- Do not use gradients, glassmorphism, decorative animation, or emoji icons.
- Workflow state must never be communicated by color alone.

## Frontend Location

Frontend code belongs in `apps/frontend`. Backend code belongs in `apps/backend`.
Keep generated API clients aligned with `api/openapi.yaml`.
