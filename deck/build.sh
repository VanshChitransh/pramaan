#!/bin/sh
# Builds deck/pramaan-deck.pdf from deck.html, plus one PNG per slide in deck/png/ for checking (not committed).
#   sh deck/build.sh           render PDF + PNGs
set -e
cd "$(dirname "$0")"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$CHROME" --headless --disable-gpu --no-pdf-header-footer --print-to-pdf-no-header \
  --print-to-pdf="$PWD/pramaan-deck.pdf" "file://$PWD/deck.html" 2>/dev/null
mkdir -p png
pdftoppm -png -r 72 pramaan-deck.pdf png/slide
pdfinfo pramaan-deck.pdf | grep -E "Pages|Page size"
grep -o '{{[A-Z0-9_]*}}' deck.html | sort -u | tr '\n' ' ' | sed 's/^/unfilled: /'; echo
