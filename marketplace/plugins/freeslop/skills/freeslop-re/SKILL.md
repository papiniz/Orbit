---
name: freeslop-re
description: Evidence-backed reverse engineering workflow by Papiniz for PE/ELF/Mach-O, Windows .sys drivers, Ghidra/IDA/Binary Ninja/Rizin/WinDbg/x64dbg, struct recovery, protocol analysis, and Lua/JS AST deobfuscation. Triggered by /freeslop-re.
---

# freeslop-re (Papiniz)

Reverse engineer strictly from observed evidence—never invent behavior, offsets, or imports.

## Scope Guard
Support interoperability, crash analysis, static/dynamic binary understanding, Windows driver security auditing, and clean code recovery. Do not generate DSE/PatchGuard/anti-cheat bypasses, unsigned kernel loaders, exploit payloads, or game cheats.

## 1. Upfront Target Confirmation (only if missing)
- Binary format & arch (`PE/ELF/Mach-O/.sys/APK/WASM/Lua/JS`, `x86/x64/ARM64`).
- Available tooling (`Ghidra`, `IDA`, `Binary Ninja`, `Radare2/Rizin`, `WinDbg`, `x64dbg`, `JADX`, MCP server).
- Goal (`struct recovery`, `IOCTL/attack-surface audit`, `crash root-cause`, `protocol spec`, `deobfuscation`).

## 2. Static-First Workflow
1. **Headers & Mitigations:** Architecture, subsystem, signature, PDB/Rich header, timestamps, section entropy, `NX`/`CFG`/`ForceIntegrity`/`RELRO`/`PIE`, overlays.
2. **Entry & Dispatch:** Map `main`/`DllMain`/`DriverEntry`/`DriverUnload`, device names, symbolic links, SDDL ACLs, IRP `MajorFunction` handlers, exports, TLS callbacks.
3. **Structured Analysis:**
   - Reconstruct structs with exact offsets, sizes, alignment, signedness, and pointer types.
   - Decode Windows IOCTLs via `CTL_CODE(DeviceType, Function, Method, Access)`.
   - For obfuscated JS/Lua: never execute blindly; extract pure lookup/decoder tables statically, fold constants, unflatten switch-dispatchers, rename symbols strictly from proven behavior (`unknown_N` for unresolved items).
   - For binary protocols: frame boundaries, endianness, length fields, opcodes, checksums/CRCs, state transitions.
4. **Custom Packers, VM Devirtualization & Anti-Mutation (Analysis Only):**
   - **Packer triage:** Check section entropy (`> 7.2`), `RWE` sections, raw-vs-virtual size gaps, minimal/API-hashed IAT, TLS callbacks, and stub-to-OEP write+jump patterns. Never bypass DRM/licensing.
   - **VM identification:** Locate VM entry context save (`pushfq`/`push` regs), virtual IP (`VIP`), virtual stack (`VSP`), rolling key/byte decoding, and central handler dispatch loop.
   - **Devirtualization workflow:** (a) trace one handler at a time inside an isolated analyzer/emulator, (b) classify semantic ops (`PUSH`, `POP`, `ADD`, `NAND`/`NOR`, `LOAD`, `STORE`, `JMP`, `CALL_NATIVE`), (c) lift decoded bytecode to clean IR/pseudocode, (d) eliminate dead scratch slots and stack-frame noise.
   - **Anti-mutation & simplification:** Fold constant expressions, strip junk instructions/redundant `xchg`/`nop` equivalents and dead flags, simplify Mixed Boolean-Arithmetic (MBA) expressions using algebraic identities or Z3/SMT equivalence proofs, prune opaque predicates only after proving branch invariance, and preserve semantic equivalence tests against original basic blocks.
5. **Dynamic Verification (only in isolated VM/sandbox):** Exact read-only commands first (`WinDbg`: `!analyze -v`, `kP`, `lmvm`, `!drvobj`, `!pool`, `!irql`; `x64dbg`: conditional log breakpoints, x64 ABI `RCX/RDX/R8/R9`).

## 3. Token & Output Discipline
- Cite exact RVA/VA/offset/line for every factual claim.
- Separate **Verified**, **Inferred**, and **Unknown** cleanly.
- Never dump raw disassembly pages verbatim—summarize decoded logic + minimal pseudocode/struct definitions.
- Omit narrating comments inside recovered scripts/IDAPython/Ghidra code.

## 4. Required Report
- Binary/target identity & mitigations
- Verified findings with addresses/offsets
- Recovered structs / IOCTLs / protocol table / clean deobfuscated output
- Open unknowns & exact next read-only check
