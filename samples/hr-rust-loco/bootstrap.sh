#!/usr/bin/env bash
set -euo pipefail
# Deterministic generation of the real Loco framework project and CRUD resources.
# Run from anywhere; requires cargo, Loco CLI, SeaORM CLI and PostgreSQL.
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$here"
if [[ -e Cargo.toml ]]; then
  echo "Existing generated application detected; refusing to overwrite."
  exit 1
fi
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
loco new --name hr_rust_loco --db postgres --bg async --assets clientside
# Copy generated project, retaining tracked sample reference files.
tar -C hr_rust_loco --exclude=.git -cf - . | tar -C "$here" -xf -
cd "$here"
cargo loco generate scaffold departments name:string!
cargo loco generate scaffold employees name:string! department:references salary_cents:big_int!
# Add framework-neutral salary business logic as a compiled Rust module.
mkdir -p src/services
cp reference/salary.rs src/services/salary.rs
printf '%s\n' 'pub mod salary;' > src/services/mod.rs
# lib.rs is present in standard Loco project; append exactly once.
if [[ -f src/lib.rs ]] && ! grep -q '^pub mod services;' src/lib.rs; then
  printf '\npub mod services;\n' >> src/lib.rs
fi
echo "Loco and HR CRUD scaffolds generated. Set DB config, migrate, and run cargo check/test."
echo "IMPORTANT: salary service must still be wired into the generated controller and transaction adapter."
