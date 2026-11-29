#!/usr/bin/env bash
# Składa js/db.js z js/db.src.js + schema.sql (schemat osadzony jako TRK_DB.SQL_SCHEMA)
set -e
cd "$(dirname "$0")"
grep -q '`\|\${' schema.sql && { echo "schema.sql nie może zawierać \` ani \${"; exit 1; } || true
awk 'FNR==NR { sql = sql $0 "\n"; next }
     /\/\*__SQL_SCHEMA__\*\/'"''"'/ { sub(/\/\*__SQL_SCHEMA__\*\/'"''"'/, "String.raw`" sql "`") }
     { print }' schema.sql js/db.src.js > js/db.js
echo "js/db.js zbudowany ($(wc -l < js/db.js) linii)"
