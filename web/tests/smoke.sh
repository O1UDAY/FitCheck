#!/bin/bash
# Quick API check against a running dev server. Usage: bash tests/smoke.sh [base url]
B=${1:-http://localhost:3000}; J=$(mktemp); O=(-s -m 40 -H "Origin: $B" -H "Content-Type: application/json" -b $J -c $J)
c(){ printf '%-34s ' "$1 $2"; curl "${O[@]}" -X "$1" "$B/api/$2" ${3:+-d "$3"} -w ' [%{http_code} %{time_total}s]' | tail -c "${4:-260}"; echo; }
c POST auth/signup "{\"email\":\"smoke$RANDOM$RANDOM@example.test\",\"password\":\"smoke-only-pass-1\",\"name\":\"Smoke\"}"
c POST samples '{}'; c GET items; c GET profile; c GET 'places?q=Manali'; c GET trips; c GET outfits; c GET lookbooks; c GET photos; c GET tryon
