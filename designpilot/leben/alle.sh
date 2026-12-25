# Several builds at once: alle.sh <script> <kind> [<kind> ...]   (N at a time, D=2 for drafts, LOOK=look for pictures)
cd "$(dirname "$0")"
s=$1; shift
printf '%s\n' "$@" | xargs -P ${N:-4} -I{} bash -c 'bash leise.sh '"$s"' -- {} '"$LOOK"' > out/{}.log 2>&1 && echo "ok   {} $(tail -1 out/{}.log | cut -c1-90)" || { echo "FAIL {}"; grep -E "Error|error|line [0-9]+" out/{}.log | tail -6; }'
