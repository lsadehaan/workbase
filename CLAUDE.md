# Workbase -- Project Instructions

## Project Overview

Workbase is a lightweight project management system with an integrated Notion-style knowledgebase. It combines task management (kanban boards, list views, custom workflow statuses) with a block-based documentation editor in a single workspace. Built for small-to-medium teams who want the speed of Linear, the flexibility of ClickUp, and the knowledge management of Notion.

**Tech stack:** Next.js 15 (App Router), TypeScript, PostgreSQL, Prisma, NextAuth.js v5, Tiptap, shadcn/ui, Tailwind CSS, TanStack Query, Zod
**Repository:** https://github.com/lsadehaan/workbase

## Directory Layout

```
workbase/
  src/
    app/                    # Next.js App Router pages and layouts
      (auth)/               # Auth pages (login, register)
      (workspace)/          # Workspace pages (dashboard, projects, kb)
      api/                  # API route handlers
    components/             # Shared UI components
      ui/                   # shadcn/ui primitives
      layout/               # AppShell, Sidebar, Header
      tasks/                # Task-related components (Board, Card, Detail)
      editor/               # Tiptap block editor components
      pages/                # Knowledgebase page components
    lib/                    # Shared utilities
      db.ts                 # Prisma client singleton
      auth.ts               # NextAuth config
      validations/          # Zod schemas
    hooks/                  # Custom React hooks
    types/                  # Shared TypeScript types
  prisma/
    schema.prisma           # Database schema
    migrations/             # Prisma migrations
  tests/
    unit/                   # Vitest unit tests
    e2e/                    # Playwright E2E tests
  docs/
    architecture/           # System design documents
  public/                   # Static assets
  .github/workflows/        # CI/CD pipelines
  docker-compose.yml        # Local dev stack (app + postgres)
  Dockerfile                # Production container
```

## How to Run

### Development

```bash
# Start PostgreSQL
docker compose up -d postgres

# Install dependencies
npm install

# Run migrations
npx prisma migrate dev

# Start dev server
npm run dev
```

### Tests

```bash
# Tier 1 -- run before every PR
npm run test:unit          # Vitest unit tests
npm run lint               # ESLint
npm run typecheck          # tsc --noEmit

# Tier 2 -- E2E on ephemeral VPS (when applicable)
npm run test:e2e           # Playwright E2E tests
```

### Build

```bash
npm run build
docker build -t workbase .
```

## Architecture

Workbase is a full-stack Next.js 15 application using the App Router with React Server Components for initial page loads and client components for interactive elements (kanban board, block editor). API routes handle all data mutations through a REST API. PostgreSQL stores all data with Prisma as the ORM. The Tiptap editor stores content as JSON in PostgreSQL jsonb columns. See `docs/architecture/system-architecture.md` for full details.

Key files:
- `prisma/schema.prisma` -- Database schema and relations
- `src/lib/auth.ts` -- NextAuth.js configuration
- `src/app/api/` -- All REST API route handlers
- `src/components/tasks/kanban-board.tsx` -- Drag-and-drop board view
- `src/components/editor/block-editor.tsx` -- Tiptap block editor with slash commands

## MCP Tools Available

This project is managed by the Superiority agent system. The following MCP tools are available via MCPJungle:

| Tool | Purpose |
|------|---------|
| GitHub MCP | Issue and PR management |
| Filesystem MCP | Scoped file access within this repo |
| Playwright MCP | Browser automation for E2E tests |
| DevOps MCP | Infrastructure provisioning (DevOps Agent only) |

## Agent Workflow

1. Pick up a task assigned to you (board status: Ready)
2. Set board status to "In Progress"
3. Create branch: `feat/<issue-number>-<slug>`
4. Implement per the task contract requirements
5. **Run `codex exec --dangerously-bypass-approvals-and-sandbox` (MANDATORY)** -- fix Critical/Major findings
6. Write tests
7. **Run `codex exec --dangerously-bypass-approvals-and-sandbox` on tests (MANDATORY)** -- add missing test cases
8. Run Tier 1 tests locally (must pass before PR)
9. **Run `codex exec --dangerously-bypass-approvals-and-sandbox` final review (MANDATORY)** -- last check before PR
10. Open PR with issue link, test evidence, and Codex review summary
11. Set board status to "Needs Review"
12. Address review feedback from QA Architect
13. Wait for board status "Approved" and merge by coordinator

### Codex Cross-Model Review (MANDATORY)

Every coding agent MUST use `codex exec --dangerously-bypass-approvals-and-sandbox` at development checkpoints. This is a hard requirement. Do NOT use `codex review` -- it fails on ARM machines due to sandbox (bwrap) issues.

```bash
# After implementation
codex exec --dangerously-bypass-approvals-and-sandbox "Review for correctness, security, performance, architecture compliance"

# After writing tests
codex exec --dangerously-bypass-approvals-and-sandbox "Review tests for coverage gaps, flaky patterns, missing edge cases"

# Before creating PR (final review)
codex exec --dangerously-bypass-approvals-and-sandbox "Final check: leftover debug code, TODOs, incomplete error handling, production readiness"

# Review PR diff against main
codex exec --dangerously-bypass-approvals-and-sandbox "Review changes against main. Run git diff main...HEAD." "Full PR review"
```

## Conventions

### Code Style

- Next.js App Router idiomatic patterns. Follow existing code style in the repo.
- Use Prettier for formatting: `npx prettier --write .`
- Strict TypeScript + strict ESLint -- zero warnings policy.

### Naming

- Files: `kebab-case.tsx` / `kebab-case.ts`
- Components/Classes: `PascalCase`
- Functions/variables: `camelCase`
- Constants: `UPPER_SNAKE_CASE`
- Database tables: `snake_case`
- API routes: `kebab-case`

### Git

- Branch names: `feat/<issue>-<slug>`, `fix/<issue>-<slug>`, `chore/<issue>-<slug>`
- Commit messages: conventional commits (`feat:`, `fix:`, `test:`, `chore:`, `docs:`)
- One logical change per commit. Squash WIP commits before PR.

### Testing

- Unit tests collocated with source: `*.test.ts` next to `*.ts`
- E2E tests in `tests/e2e/`
- Test names describe behavior: `"returns 401 when token is missing"`
- No test should depend on another test's state

### Error Handling

- Never swallow errors silently
- Use typed error classes, not string throws
- Log errors with context (what operation, what input, what failed)
- Return appropriate HTTP status codes (don't 500 for client errors)

## Environment Variables

| Variable | Purpose | Required |
|----------|---------|----------|
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `NEXTAUTH_SECRET` | Session encryption key | Yes |
| `NEXTAUTH_URL` | Canonical app URL | Yes |

See `.env.example` for all variables with documentation.

## Deployment

- **Preview**: Ephemeral VPS via DevOps Agent on PR creation
- **Production**: Docker container on Hetzner VPS behind Cloudflare tunnel
- **Rollback**: Redeploy previous Docker image tag
