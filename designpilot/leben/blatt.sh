#!/bin/bash
# blatt.sh <bilder|clips|probe> <breite> <spalten> id... : renders in three browsers, contact sheet of the pictures on out/blatt.jpg
cd "$(dirname "$0")"; mkdir -p out
m=$1; b=$2; s=$3; shift 3; ids=("$@"); n=${#ids[@]}; d=$([ $m = probe ] && echo out || echo abnahme)
for w in 0 1 2; do l=(); for((i=w;i<n;i+=3)); do l+=("${ids[i]}"); done; [ ${#l[@]} -gt 0 ] && (timeout ${Z:-150} node serve.mjs $m ${l[@]} 2>&1 | grep -E "ERROR|Offending|Error|FEHLER" | cut -c1-400 | head -8) & done; wait
[ $m = clips ] || ../../../venv312/Scripts/python.exe blatt.py out/blatt.jpg $b $s $(printf "$d/%s.jpg " "${ids[@]}")
