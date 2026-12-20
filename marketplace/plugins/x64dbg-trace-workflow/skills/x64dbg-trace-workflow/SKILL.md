---
name: x64dbg-trace-workflow
description: Methodical user-mode debugging using hardware/conditional log breakpoints, x64 ABI register inspection (RCX/RDX/R8/R9), and call-stack snapshots.
---

# x64dbg Dynamic Trace Workflow (Papiniz)

## Purpose
Methodical user-mode debugging using hardware/conditional log breakpoints, x64 ABI register inspection (RCX/RDX/R8/R9), and call-stack snapshots.

## Execution Standards
- Work strictly from observed repository/artifact evidence; never fabricate outputs, metrics, or addresses.
- Apply the smallest clean, defect-first change that solves the real requirement.
- Keep token usage minimal (targeted reads, compact structured outputs, zero preamble).
- Omit unnecessary or narrating comments; document only non-obvious invariants or OS/hardware quirks.
- Stay within safe defensive/engineering boundaries (no exploit payloads, bypasses, or cheats).

## Completion Report
- Exact files touched or verified findings (with line/RVA references)
- Verification checks run and actual results
- Compatibility boundaries and open risks
