#!/usr/bin/env bash
set -euo pipefail
# Run from samples/hr-rust-loco. Needs rustup, cargo, PostgreSQL, Node/npm,
# 'cargo install loco', and 'cargo install sea-orm-cli'.
cd "$(dirname "$0")"
if [[ -e Cargo.toml ]]; then
  echo "A Loco application is already present; refusing to overwrite it." >&2
  exit 1
fi
mkdir -p .bootstrap-work
cd .bootstrap-work
loco new --name hr_rust_loco --db postgres --bg async --assets clientside --allow-in-git-repo
# Keep hand-maintained sample assets before merging a fresh generated scaffold.
cp -R hr_rust_loco/. ../
cd ..
rm -rf .bootstrap-work
echo "Loco scaffold generated. Configure config/development.yaml and DATABASE_URL."
echo "Next: cargo loco db migrate; cargo loco generate scaffold departments name:string!"
echo "Next: cargo loco generate scaffold employees name:string! department:references salary_cents:big_int!"
echo "Adapt application code from reference/ and run cargo test."
