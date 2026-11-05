# Starter Business Acquisition Marketplace

India-first proposed marketplace for operating businesses with indicative asking prices ₹5 lakh–₹50 lakh. See the authoritative [specification](docs/SPEC.md), [plan](docs/PLAN.md), [acceptance contract](docs/ACCEPTANCE.md), [risk register](docs/RISKS.md) and [unimplemented scope](docs/STUBS.md).

## Current state

M0 is conditionally approved. M1 is authorized and blocked before application implementation. The macOS prerequisite probe verified Prisma 7.10.1 client generation. The Docker daemon was unavailable, so PostgreSQL and Mailpit integration and the administrator MFA design remain unverified. The branch contains planning documents and an infrastructure probe. See the [M1 prerequisite report](docs/reviews/M1-PREREQUISITE-REVIEW.md#macos-prerequisite-recheck--5-november-2026).

## Reproduce the current inspection

From the repository checkout:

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

When Docker Desktop is installed on macOS but the CLI is absent from `PATH`, use `/Applications/Docker.app/Contents/Resources/bin/docker` and `/Applications/Docker.app/Contents/Resources/cli-plugins/docker-compose` for the version and daemon checks. Use the runtime's existing proxy and CA trust for network checks. The app install and start commands depend on the future M1 manifest and lockfile.

## M1 resumption

Use the existing checkout. Restore access to the Docker daemon, then boot the private PostgreSQL and Mailpit services and verify the installed authentication APIs against PostgreSQL. Finalize D04 before implementing the affected admin flows. Pin the project toolchain and dependencies, commit the lockfile, and capture security tests' failing behavior before implementing each control. Document migrations, fictional-only seeds and engineering checks as they are verified. `.env.example` contains proposed variable names and blank secrets. Keep local credentials out of Git.

No public beta until M1–M7 acceptance and legal/operational gates pass. No payments, escrow, lending, automated valuation, financial verification or legal ownership transfer are provided.
