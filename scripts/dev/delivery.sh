#!/usr/bin/env bash
# delivery.sh — 交付报告：commit message 建议 + diff 摘要 + 验收清单 + 交接模板（纯 stdout，不写文件）
# 用法: ./scripts/dev/delivery.sh --prepare --spec <方案路径> [--prd <需求卡路径>]
# 退出码: 0 报告已输出；2 参数缺失 / spec 文件不存在 / 未找到验收标准节
# 约束: 零 git 写操作（只读 git status / git diff --stat），无推送能力
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT_DIR"

usage() {
  cat <<'EOF'
用法: ./scripts/dev/delivery.sh --prepare --spec <方案路径> [--prd <需求卡路径>]
  --prepare   生成交付报告（唯一子命令）
  --spec      必传，指向含「验收标准」节的技术方案文件
  --prd       可选，需求卡路径，报告中引用
退出码: 0 报告已输出 / 2 参数缺失、spec 不存在或未找到验收标准节
EOF
  exit "$1"
}

if [ $# -lt 1 ] || [ "$1" != "--prepare" ]; then
  usage 2
fi
shift

SPEC=""
PRD=""
while [ $# -gt 0 ]; do
  case "$1" in
    --spec)
      if [ $# -lt 2 ]; then usage 2; fi
      SPEC="$2"
      shift 2
      ;;
    --prd)
      if [ $# -lt 2 ]; then usage 2; fi
      PRD="$2"
      shift 2
      ;;
    *) usage 2 ;;
  esac
done

if [ -z "$SPEC" ]; then usage 2; fi
if [ ! -f "$SPEC" ]; then
  echo "spec 文件不存在: ${SPEC}" >&2
  usage 2
fi
if [ -n "$PRD" ] && [ ! -f "$PRD" ]; then
  echo "prd 文件不存在: ${PRD}" >&2
  usage 2
fi

# 第 0 节：文档锚点
if [ -n "$PRD" ]; then
  echo "## 文档锚点"
  echo "- 需求卡：\`${PRD}\`"
  echo "- 技术方案：\`${SPEC}\`"
  echo ""
fi

# 第 1 节：commit message 建议（按改动路径定作用域）
FE_CHANGES="$(git status --porcelain -- frontend || true)"
BE_CHANGES="$(git status --porcelain -- backend || true)"
scope="fullstack"
if [ -n "$FE_CHANGES" ] && [ -z "$BE_CHANGES" ]; then
  scope="frontend"
elif [ -z "$FE_CHANGES" ] && [ -n "$BE_CHANGES" ]; then
  scope="backend"
fi

echo "## Commit message 建议"
echo "type(${scope}): "
echo "<为什么>"
echo "- <要点 1>"
echo ""

# 第 2 节：diff 摘要
echo "## Diff 摘要"
git diff --stat || true
echo ""
echo "### untracked 文件"
git status --porcelain | awk '/^\?\?/ {print $2}' || true
echo ""

# 第 3 节：验收清单
#   - 列表项（- / * / 1.）      → 去掉原标记后加 - [ ]
#   - markdown 表格块           → 跳过表头与分隔行，每条数据行降级为「首列：其余列」，避免输出 `| --- |` 噪声
#   - 标题行（# / ### / **粗体**）→ 原样保留，做分组
#   - 其余非空行                → 加 - [ ]
CHECKLIST="$(awk '
  function flush_table(   i, p, key, rest, row) {
    if (tcount == 0) return
    if (tcount >= 3 && tlines[2] ~ /^\|[[:space:]:|-]+\|[[:space:]:|-]*$/) {
      for (i = 3; i <= tcount; i++) {
        row = tlines[i]
        sub(/^[[:space:]]*\|/, "", row)
        sub(/[[:space:]]*\|[[:space:]]*$/, "", row)
        p = index(row, "|")
        if (p > 0) {
          key = substr(row, 1, p - 1)
          rest = substr(row, p + 1)
          gsub(/^[[:space:]]+|[[:space:]]+$/, "", key)
          gsub(/^[[:space:]]+|[[:space:]]+$/, "", rest)
          print "- [ ] " key "：" rest
        } else {
          print "- [ ] " row
        }
      }
    } else {
      for (i = 1; i <= tcount; i++) print "- [ ] " tlines[i]
    }
    tcount = 0
  }
  /^#{1,3}[[:space:]].*验收标准/ { found = 1; next }
  found && /^##[[:space:]]/ { flush_table(); exit }
  !found { next }
  /^[[:space:]]*\|/ { tcount++; tlines[tcount] = $0; next }
  { flush_table() }
  /^[[:space:]]*$/ { next }
  /^#{1,6}[[:space:]]/ { print; next }
  /^\*\*[^*]+\*\*$/ { print; next }
  { sub(/^[[:space:]]*([-*+]|[0-9]+\.)[[:space:]]+/, "", $0); print "- [ ] " $0 }
  END { flush_table() }
' "$SPEC")"
if [ -z "$CHECKLIST" ]; then
  echo "spec 中未找到验收标准节" >&2
  exit 2
fi

echo "## 验收清单"
printf '%s\n' "$CHECKLIST"
echo ""

# 第 4 节：交接模板（脚本无法自动判定，必须由执行者填写，避免凭记忆口述）
cat <<'EOF'
## 交接信息（请填写）
- 服务地址：
- 启动 / 停止命令：
- 本次验证的实际环境（是否重启过、是否为新代码）：
- 提交状态（已提交 commit 号 / 未提交）：

## 遗留与非目标（请填写）
- 遗留问题（含已知失败测试、未覆盖场景）：
- 方案既定非目标：
EOF
exit 0
