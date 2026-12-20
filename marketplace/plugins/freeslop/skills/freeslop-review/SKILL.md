---
name: freeslop-review
description: Defect-first frontend/backend review by Papiniz checking real bugs, security holes, bloat, token waste, and unnecessary comments. Triggered by /freeslop-review.
---

# freeslop-review (Papiniz)

Inspect the target code/diff strictly for real engineering defects:
1. Logic bugs, null/boundary errors, race conditions, resource leaks, silent error swallowing.
2. Security holes (path traversal, injection, auth/RBAC gaps, exposed secrets).
3. Over-engineering, dead code, duplicate helpers, slow loops.
4. Comment hygiene: flag narrating, boilerplate, or stale comments; keep only non-obvious invariants/quirks.
5. Output a ranked, concise report citing exact `file:line`, impact, and minimal fix. Never narrate unchanged code.
