# Blender with few threads and low priority, so that tests in other folders keep the PC.  leise.sh <script> -- args
B="$LOCALAPPDATA/Programs/Blender/blender-5.3.1-windows-x64/blender.exe"
cd "$(dirname "$0")"
s=$1; shift
nice -n 15 "$B" -b --factory-startup --disable-autoexec --offline-mode -t ${T:-6} --python-exit-code 1 --python "$s" "$@" 2>&1 | grep -vE "^(Fra:|Blender |Saved:|Time:|$)|Read prefs|INFO|Info: (Baking|Deleted)|Remaining"
exit ${PIPESTATUS[0]}
