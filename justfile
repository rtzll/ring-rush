# List the recipes.
default:
    @just --list

# Install the locked dependencies.
setup:
    bun install --frozen-lockfile

# Serve the game at http://127.0.0.1:5178/.
run:
    bun run dev

# Write Ring Rush.html and dist/.
build:
    bun run build

# Format sources.
fmt:
    bun run fmt

# Type-aware lint.
lint:
    bun run lint

# Unit tests and the short Tear runs, with fixed seeds.
test:
    bun run test

# What CI runs.
check:
    bun run format:check
    bun run lint
    bun run typecheck
    bun run build
    bun run test

# Many more Tear sequences, e.g. `just stress 7`.
stress seed="42" runs="1000":
    node_modules/.bin/tear test test/controls.tear.ts --seed {{quote(seed)}} --runs 20000
    node_modules/.bin/tear test test/round.tear.ts --seed {{quote(seed)}} --runs {{quote(runs)}}

# Build, then check the deployment without publishing.
dry-run: build
    bun run dry-run
