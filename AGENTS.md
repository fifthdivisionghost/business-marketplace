# Repository instructions

Read [docs/SPEC.md](docs/SPEC.md) version 1.1 in full before any work. It is authoritative; changes require an explicit specification revision and acceptance update. Then consult PLAN, ACCEPTANCE, RISKS and STUBS.

M0 is conditionally approved and merged. M1 is authorized on `feat/m1-auth-security`. Stop for explicit human approval at the M1 gate before starting M2. Approval does not waive unresolved prerequisite blockers. Mandatory STOP gates: M0, M1, M3, M4, M5a and M5b; M7 is a separate public-release gate. M2 and M6 continue only after their own successful checks and milestone commit.

Use the existing checkout; do not create worktrees unless requested. Preserve unrelated changes and never commit secrets. Do not change environment configuration or publish without authorization.

For each milestone: use permanent SEC/FUNC/OPS IDs; write security tests first and capture meaningful failing behavior before implementation; setup failures are not red evidence. Run relevant real integration tests, lint, typecheck, build and dependency audit where applicable. Record exact commands, counts, failures, skipped/blocked checks, implementation/test locations and human review status. Never mark unwritten or unrun tests PASS. Commit only milestone changes and present the SPEC §16 review package before crossing a gate.

Enforce authorization server-side on every protected operation, use DB-backed revocable sessions and disable session.cookieCache. Admin MFA must be enforced per login method. Never expose confidential data via public DTOs, caches, logs or object URLs. Clean scan status is distinct from seller release authorization. Real scanner and interrupted-download integration tests cannot be replaced by mocks. Keep all prerelease access private until M7.

Do not invent package versions, APIs, legal conclusions or production capabilities. Verify current sources; essential inaccessible package/API checks or unavailable Docker are STOP blockers. Preserve TLS, signatures and artifact checksums. Append acceptance IDs; never renumber or reuse them. All planned paths in M0 documents are proposals, not existing implementation.
