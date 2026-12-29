#!/usr/bin/env bash
# CI contract for dashboard-flow-gradle — the pipeline YAML is an adapter that delegates here.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/dashboard-flow-plugin"

job="${1:-}"
case "$job" in
  fast)
    ./gradlew compileKotlin compileTestKotlin ktlintCheck validatePlugins checkKotlinAbi --no-daemon --console=plain
    ;;
  test)
    ./gradlew check --no-daemon --console=plain
    ;;
  *)
    printf 'unsupported job for dashboard-flow-gradle: %s\n' "${job:-<none>}" >&2
    printf 'supported: fast | test\n' >&2
    exit 2
    ;;
esac
