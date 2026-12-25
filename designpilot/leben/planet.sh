# All planet data: six faces at once, then the shared file.  planet.sh
cd "$(dirname "$0")"
rm -f planet/teil_*.npz
printf '%s\n' 0 1 2 3 4 5 | T=2 xargs -P 6 -I{} bash -c 'bash leise.sh planet.py -- seite {} > out/seite{}.log 2>&1 && tail -1 out/seite{}.log | cut -c1-60 || { echo "FAIL {}"; tail -5 out/seite{}.log; }'
bash leise.sh planet.py -- zusammen && rm -f planet/teil_*.npz && ls -la planet | awk '{print $5,$9}'
