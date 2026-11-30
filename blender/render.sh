#!/bin/zsh
# Renders both sequences in small, resumable batches, sized for an 8 GB machine.
# Stops by itself if free memory drops under 12 %. Re-run to continue.
# usage: PY=/path/to/python-with-bpy MNGM_OUT=/tmp/out ./render.sh
cd ${0:h}
: ${PY:=python3}
for job in "mobile 73" "desktop 121"; do
  kind=${job% *}; total=${job#* }
  for ((start = 0; start < total; start += 6)); do
    for attempt in 1 2 3 4; do
      free=$(memory_pressure -Q | tail -1 | grep -o '[0-9]*')
      (( free >= 12 )) && break
      echo "low memory ($free%), waiting"; sleep 60
    done
    (( free >= 12 )) || { echo "STOPPED at $kind $start: $free% memory free"; exit 1; }
    for attempt in 1 2 3; do
      nice -n 5 $PY scene.py frames $kind $start 6 > ${MNGM_OUT:-out}/log.txt 2>&1 && break
      echo "batch failed (exit $?) at $kind $start, try $attempt"
      (( attempt == 3 )) && exit 1
      sleep 30
    done
    echo "$kind $((start + 6))/$total  free $free%"
    sleep 6
  done
done
echo DONE
