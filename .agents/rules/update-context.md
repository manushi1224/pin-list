---
trigger: always_on
description: Keep context.md updated after completing work for a prompt.
---

# Update `context.md` After Completing Prompt Work

Whenever you finish executing a user prompt that modifies the repository (code, routes, components, database/storage SQL, configuration, dependencies, or feature status), you MUST update `context.md` at the repository root before sending your final response.

## Guidelines

1. **When to update:**
   - Update `context.md` after any prompt that adds, edits, renames, or deletes project files, features, routes, API endpoints, server actions, schema/storage definitions, environment variables, or dependencies.
   - Skip updating `context.md` for read-only prompts (pure questions, explanations, or inspections that make no project changes).

2. **What to update:**
   - Keep existing sections accurate (Directory Structure, Database & Storage, Auth, Feature Status, Tech Stack, Design System & Conventions).
   - Move newly implemented items from **Planned / Placeholder** to **Implemented** when applicable.
   - Append a concise one-line entry with the current date (`YYYY-MM-DD`) under **Recent Changes** summarizing what was completed.

3. **Keep it concise:**
   - Document high-level architecture, file roles, conventions, and status—do not paste raw code dumps or redundant logs.
   - Ensure `context.md` reflects the true current state of the codebase.
