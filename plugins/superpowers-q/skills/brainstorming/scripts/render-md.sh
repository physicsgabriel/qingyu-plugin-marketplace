#!/usr/bin/env bash
# Render a Markdown file as HTML in the visual companion browser.
# Usage: render-md.sh <markdown-file> [screen-dir] [output-name]
#
# If screen-dir is omitted, auto-discovers the global server's content dir
# at $HOME/.superpowers/brainstorm/content.
#
# Example:
#   render-md.sh docs/spec.md                          # push to global server
#   render-md.sh docs/spec.md /path/to/screen_dir      # push to specific server
#   render-md.sh docs/spec.md "" spec-preview           # global server, custom name

set -euo pipefail

MD_FILE="${1:?Usage: render-md.sh <markdown-file> [screen-dir] [output-name]}"

# Auto-discover global server content dir if not provided
SCREEN_DIR="${2:-}"
if [[ -z "$SCREEN_DIR" ]]; then
  SCREEN_DIR="$HOME/.superpowers/brainstorm/content"
fi

OUTPUT_NAME="${3:-md-preview}"

if [[ ! -f "$MD_FILE" ]]; then
  echo "Error: file not found: $MD_FILE" >&2
  exit 1
fi

if [[ ! -d "$SCREEN_DIR" ]]; then
  echo "Error: screen_dir not found: $SCREEN_DIR" >&2
  echo "Start the global server first: $(dirname "$0")/start-server.sh --global" >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
TEMPLATE="$SCRIPT_DIR/md-template.html"

if [[ ! -f "$TEMPLATE" ]]; then
  echo "Error: template not found: $TEMPLATE" >&2
  exit 1
fi

# Read markdown content and escape for embedding in HTML
MD_CONTENT="$(cat "$MD_FILE")"

# Split template at placeholder and reassemble with content
# The template uses %%MD_CONTENT%% as the insertion point
OUTPUT="$SCREEN_DIR/${OUTPUT_NAME}.html"

awk -v content="$MD_CONTENT" '{
  if (index($0, "%%MD_CONTENT%%") > 0) {
    print content
  } else {
    print
  }
}' "$TEMPLATE" > "$OUTPUT"

echo "{\"type\":\"md-rendered\",\"source\":\"$MD_FILE\",\"output\":\"$OUTPUT\"}"
