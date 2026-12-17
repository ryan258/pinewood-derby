# Derby Lab operating guidance

- Ryan uses this as a single-user local physics workbench. Preserve direct file launch, keyboard and voice-friendly labels, low typing effort, automatic recovery and portable backups. Keep accounts, services and deployment out of scope unless requested.
- Keep the solver in physics.js independent of the UI. Make assumptions and units explicit. Label empirical estimates and distinguish measurements from predictions. Keep histories and backup versions readable when changing inputs.
- Use focused checks for touched behavior. The physics gate is `node --test physics.test.js`. Ask before a browser pass. Leave full suites and long-running tools to Ryan.
- Preserve unrelated work. Do not stage, commit, push, deploy or publish without explicit authorization for the exact action.
- GitNexus policy, decided by Ryan 2026-12-17. This overrides the generated block below, which a full `analyze` may rewrite. Before any commit, run `node .gitnexus/run.cjs detect-changes --scope all --repo .` (mandatory). If results look incomplete, re-index first with `analyze --index-only`. Report HIGH or CRITICAL risk. Impact analysis before an edit is advisory, because most symbols here resolve as UNKNOWN through the UMD module objects and classic scripts. Use it for widely shared symbols. Otherwise a text search for callers is enough.

<!-- gitnexus:start -->
# GitNexus — Code Intelligence

This project is indexed by GitNexus as **pinewood-derby** (239 symbols, 760 relationships, 13 execution flows).

> Index stale? Run `node .gitnexus/run.cjs analyze --index-only` from the project root — it auto-selects an available runner. No `.gitnexus/run.cjs` yet? Bootstrap with `npx`, `bunx`, or `pnpm dlx` — e.g. `bunx gitnexus@latest analyze` (npm 11 npx crash; #1939).

## Always Do

- **MUST run impact before editing.** Use `impact({target: "symbolName", direction: "upstream"})` or `node .gitnexus/run.cjs impact "symbolName" --direction upstream --repo .`; report callers, processes, and risk. Never substitute grep for graph analysis.
- **MUST analyze graph changes before committing.** Use `detect_changes({scope: "all"})` (MCP) or `node .gitnexus/run.cjs detect-changes --scope all --repo .` (CLI fallback). `partial: true` or `truncated: true` is not a clean check — a zero means unseen, not unaffected; re-run it. For regression review: `detect_changes({scope: "compare", base_ref: "main"})` or `node .gitnexus/run.cjs detect-changes --scope compare --base-ref "main" --repo .`.
- MUST warn on HIGH/CRITICAL `risk` pre-edit; never use `riskSharedAxes` to waive a HIGH/CRITICAL `risk` warning. Compare File/symbol: MCP File omits axes; Graph-RAG expands File.
- **MUST treat `risk: UNKNOWN` as unresolved, not as low.** An empty caller set is not evidence the symbol is unused — it can also mean the callers are not resolvable by the index (plain-object property access, dynamic dispatch, cross-language calls). `impact` pairs `UNKNOWN` with a `riskNote` saying so. Confirm with a text search before treating the symbol as safe to change or delete; do not proceed on the strength of a zero.
- **MUST use `query({search_query: "concept"})` for concepts/flows, `context({name: "symbolName"})` for a named symbol, or `impact` for blast radius, on read-only callers, dependencies, imports, or execution flow.** Graph first; text search only for empty/`UNKNOWN`/literals.
- For security review, `explain({target: "fileOrSymbol"})` lists taint findings (source→sink flows; needs `analyze --pdg`).

## Never Do

- NEVER edit a function, class, or method before MCP/CLI impact analysis.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis, and never read `UNKNOWN` as an all-clear — it means the walk could not answer, which is the one verdict that requires confirming by other means.
- NEVER rename symbols with find-and-replace — use `rename` which understands the call graph.
- NEVER commit before MCP/CLI graph change analysis.

## Resources

| Resource | Use for |
| --- | --- |
| `gitnexus://repo/pinewood-derby/context` | Codebase overview, check index freshness |
| `gitnexus://repo/pinewood-derby/clusters` | All functional areas |
| `gitnexus://repo/pinewood-derby/processes` | All execution flows |
| `gitnexus://repo/pinewood-derby/process/{name}` | Step-by-step execution trace |

## CLI

| Task | Read this skill file |
| --- | --- |
| Understand architecture / "How does X work?" | `.claude/skills/gitnexus-exploring/SKILL.md` |
| Blast radius / "What breaks if I change X?" | `.claude/skills/gitnexus-impact-analysis/SKILL.md` |
| Trace bugs / "Why is X failing?" | `.claude/skills/gitnexus-debugging/SKILL.md` |
| Rename / extract / split / refactor | `.claude/skills/gitnexus-refactoring/SKILL.md` |
| Tools, resources, schema reference | `.claude/skills/gitnexus-guide/SKILL.md` |
| Index, status, clean, wiki CLI commands | `.claude/skills/gitnexus-cli/SKILL.md` |

<!-- gitnexus:end -->
