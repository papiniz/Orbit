---
name: unity-gc-tuner
description: Eliminate per-frame GC allocs (LINQ, boxing, strings, closures), switch to NonAlloc queries and object pooling, and verify via Profiler markers.
---

# Unity C# GC & Frame Tuner (Papiniz)

## Purpose
Eliminate per-frame GC allocs (LINQ, boxing, strings, closures), switch to NonAlloc queries and object pooling, and verify via Profiler markers.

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
