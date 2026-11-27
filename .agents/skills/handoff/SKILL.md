---
name: handoff
description: >-
  Provides a standardized protocol and checklist for compiling, structuring, and executing
  seamless context handoffs between agents or across chat sessions. Use when preparing a
  handoff summary, transitioning complex tasks, resuming from conversation compactions,
  or generating comprehensive state reports for successor agents or developers.
---

# Agent Handoff Protocol Skill

A rigorous, battle-tested standard for creating comprehensive context handoffs. An effective handoff ensures that any successor agent or human developer can immediately understand the system state, trust verified milestones, and execute next steps without re-running redundant discovery or introducing regressions.

---

## 1. When to Perform a Handoff

Trigger a formal handoff whenever:
1. **Task Boundary / Milestone Completion**: A major phase (e.g. database migration, backend refactor, transaction reset) has finished.
2. **Context Window Saturation**: Approaching token limits or preceding a `/compact` operation.
3. **Delegation / Escalation**: Passing work to another specialized subagent or waiting for human decisions.
4. **Session Resumption**: Closing a session or providing an end-of-turn status summary for the user.

---

## 2. Standard Handoff Schema

Every handoff report must follow this 7-section structure:

```markdown
# [Project / Task Name] Context Handoff

### 1. Executive Summary & Objective
- Concise statement (2-3 sentences) describing the core user goal and what has been achieved so far.

### 2. Environment & System Architecture State
- Active Workspace: Absolute path(s).
- OS & Runtime: OS platform, shell, container engines, running services.
- Container / Service Map: Port mappings, container names, health status.
- Database / Data State: Active schema, migration version, test data state.

### 3. Completed Milestones (Verified Proof)
- Itemized list of completed work items.
- For each item, include exact evidence:
  - Commit hashes or file paths.
  - HTTP status codes (e.g., `HTTP 200 OK`).
  - Terminal exit codes (`exit code 0`).
  - Command outputs proving success.

### 4. Key Architectural Decisions & Invariants
- Design choices made and why alternatives were rejected.
- Non-negotiable constraints (e.g. "Do not commit 33GB container layer; use shared volume sync instead").
- Credentials, tokens, or security boundaries.

### 5. Identified Gotchas & Resolved Pitfalls
- Specific bugs or errors encountered during the session and the exact fixes applied.
- Prevents successor agents from repeating the same failed debugging paths.

### 6. Remaining Work & Known Blockers
- Pending items remaining to achieve 100% completion.
- Any open questions requiring user input or external access.

### 7. Immediate Next Steps & Executable Runbook
- Exact, ordered commands for the successor agent to run next.
- Verification command to validate each next step.
```

---

## 3. High-Quality Handoff Guidelines

1. **Be Concrete with Paths and Identifiers**:
   - Never write: *"Updated the frontend scripts."*
   - Always write: *"Updated `client/src/App.tsx` and split into `CatalogView.tsx` and `MasterDataView.tsx`."*

2. **Include Negative Knowledge (What NOT to do)**:
   - Document paths that failed or caused issues so the successor agent does not repeat them (e.g., *"Do not pipe binary tar streams through PowerShell on Windows as it corrupts encoding"*).

3. **Provide Verification Receipts**:
   - Provide command proof for every claim (e.g., `bench version` output, `curl -I http://localhost:8090` -> `200 OK`).

4. **Self-Contained Runbook**:
   - The successor agent should be able to pick up from section 7 without needing to read the entire prior conversation history.

---

## 4. Handoff Template for Antigravity Artifacts

When generating an artifact for handoff, store it in the conversation artifact directory or project documentation:

```markdown
# Session Handoff: [Component Name]

> [!IMPORTANT]
> Successor agents: Read Sections 4 and 5 carefully before executing Section 7.

## Current System State
- **Workspace**: `C:\app-erp`
- **Port**: `http://localhost:8090` (Active)
- **Database**: MariaDB 10.6 on port 3306 (Migrated)

## Completed Work
1. [x] Milestone A: Verified via `npm test` (0 failures).
2. [x] Milestone B: Deployed patch to container `frappe_docker-backend-1`.

## Discovered Gotchas
- On Windows, writing UTF-8 via `Set-Content` adds a BOM (`\uFEFF`) which breaks Nginx configurations. Use `[System.IO.File]::WriteAllBytes` or strip BOM bytes (`0xEF, 0xBB, 0xBF`).

## Next Action Items
1. Run `npx prisma migrate status`
2. Test end-to-end checkout flow at `/desk`
```
