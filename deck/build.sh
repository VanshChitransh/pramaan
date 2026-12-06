#!/bin/sh
# Builds deck/pramaan-deck.pdf from deck.html, plus one PNG per slide in deck/png/ for checking (not committed).
#   sh deck/build.sh           render PDF + PNGs
#   sh deck/build.sh --shots   first retake the demo screenshot from the live site (needs agent-browser)
set -e
cd "$(dirname "$0")"
if [ "$1" = "--shots" ]; then
  agent-browser set viewport 1440 900 2
  agent-browser set media light
  agent-browser open https://usepramaan.vercel.app
  agent-browser wait 3000
  agent-browser find role button click --name "Use the sample"
  agent-browser wait 3000
  agent-browser scrollintoview "#try"
  agent-browser screenshot assets/demo-sample.png
  echo "Screenshot retaken. Look at it, then remove the RETAKE badge (class=\"todo\") in deck.html."
fi
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$CHROME" --headless --disable-gpu --no-pdf-header-footer --print-to-pdf-no-header \
  --print-to-pdf="$PWD/pramaan-deck.pdf" "file://$PWD/deck.html" 2>/dev/null
mkdir -p png
pdftoppm -png -r 72 pramaan-deck.pdf png/slide
pdfinfo pramaan-deck.pdf | grep -E "Pages|Page size"
grep -o '{{[A-Z0-9_]*}}' deck.html | sort -u | tr '\n' ' ' | sed 's/^/unfilled: /'; echo
