#!/bin/sh
i=0
until npx prisma migrate deploy; do
  i=$((i + 1))
  if [ "$i" -gt 30 ]; then
    exit 1
  fi
  echo "waiting for database"
  sleep 2
done
exec node dist/main.js
