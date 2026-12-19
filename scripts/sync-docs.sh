#!/usr/bin/env bash
# 공유 페이지(docs/r.html)가 쓰는 모듈을 확장프로그램 원본에서 복사한다.
# utils/markdown.js나 utils/share.js를 고친 뒤 실행하고, 결과를 함께 커밋한다.
# --check: 복사하지 않고 같은지만 확인한다(scripts/package.sh가 쓴다).
set -euo pipefail
cd "$(dirname "$0")/.."

files=(markdown.js share.js)
if [[ "${1:-}" == "--check" ]]; then
  for f in "${files[@]}"; do
    cmp -s "utils/$f" "docs/assets/$f" || { echo "docs/assets/$f가 utils/$f와 다릅니다. scripts/sync-docs.sh를 실행하세요." >&2; exit 1; }
  done
  exit 0
fi

mkdir -p docs/assets
for f in "${files[@]}"; do
  cp "utils/$f" "docs/assets/$f"
  echo "✓ docs/assets/$f"
done
