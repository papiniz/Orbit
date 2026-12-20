---
name: custom-packer-triage
description: Static identification of custom packers via section entropy, RWX stubs, raw/virtual gaps, sparse/hashed IAT, TLS callbacks, and overlay layout.
---

# Custom Packer Triage (Papiniz)

## Purpose
Static identification of custom packers via section entropy, RWX stubs, raw/virtual gaps, sparse/hashed IAT, TLS callbacks, and overlay layout.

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
