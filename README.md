# Starter Business Acquisition Marketplace

India-first proposed marketplace for operating businesses with indicative asking prices ₹5 lakh–₹50 lakh. See the authoritative [specification](docs/SPEC.md), [plan](docs/PLAN.md), [acceptance contract](docs/ACCEPTANCE.md), [risk register](docs/RISKS.md) and [unimplemented scope](docs/STUBS.md).

## Current state

M0 documentation for review; prerequisite verification is incomplete. M1 has NOT started. There is no application, package manifest, lockfile, Compose file, schema, migration, seed or test runner. No application or security test has run. Do not interpret this repository as a functional marketplace or verified-business directory.

## Reproduce the current inspection

From `/workspace/business-marketplace`:

```sh
git status --short
git ls-files
node --version
npm --version
docker --version
docker compose version
docker info --format '{{.ServerVersion}}'
git ls-remote origin HEAD
git diff --check
```

Docker/network checks may need the managed command runner's approved sandbox escalation. Preserve the injected proxy and CA trust. Never request or print GitHub tokens merely because token variables are absent. Current runtime evidence and blockers are in PLAN. There is intentionally no install/start command at M0.

## Future development, after approval

Use the existing isolated checkout. Resolve M0 prerequisites first; then verify and pin the toolchain and dependencies, create a lockfile and local PostgreSQL/Mailpit configuration, run migrations and fictional-only seeds, and execute real authentication integration tests. Install/start scripts must be documented and tested when those files exist. `.env.example` lists proposed variable names with blank secrets; it is not runnable configuration. Keep local credentials out of Git.

No public beta until M1–M7 acceptance and legal/operational gates pass. No payments, escrow, lending, automated valuation, financial verification or legal ownership transfer are provided.
