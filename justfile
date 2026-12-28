# List the recipes.
default:
    @just --list

# What CI runs, with fixed seeds.
check:
    bun run typecheck
    bun run build
    bun run test

# Unit tests and the short Tear runs.
test:
    bun run test

# Many more Tear sequences from another seed, e.g. `just stress 7`.
stress seed="2" runs="1000":
    node_modules/.bin/tear test test/controls.tear.ts --seed {{seed}} --runs 20000
    node_modules/.bin/tear test test/round.tear.ts --seed {{seed}} --runs {{runs}}

# Write Ring Rush.html and dist/.
build:
    bun run build

# Serve the game at http://127.0.0.1:5178/.
run:
    bun run dev
