# All data of the second planet: six faces at once, then the shared file.  planet2.sh
cd "$(dirname "$0")"
printf '%s\n' 0 1 2 3 4 5 | T=4 xargs -P 6 -I{} bash -c 'bash leise.sh planet2.py -- seite {} > out/zwei{}.log 2>&1 && tail -1 out/zwei{}.log | cut -c1-60 || { echo "FAIL {}"; tail -5 out/zwei{}.log; }'
bash leise.sh planet2.py -- zusammen && ls -la planet2 | awk '{print $5,$9}'
