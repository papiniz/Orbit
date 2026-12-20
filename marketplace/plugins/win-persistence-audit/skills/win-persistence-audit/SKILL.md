---
name: win-persistence-audit
description: Read-only endpoint persistence inspection across Run/RunOnce keys, Startup folders, Scheduled Tasks, Services, WMI subscriptions, and Defender exclusions.
---

# Windows Persistence Auditor (Papiniz)

## Purpose
Read-only endpoint persistence inspection across Run/RunOnce keys, Startup folders, Scheduled Tasks, Services, WMI subscriptions, and Defender exclusions.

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
