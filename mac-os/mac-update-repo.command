#!/bin/bash
cd "$(dirname "$0")" || exit 1

echo "Aggiornamento repository..."
echo

git fetch
git pull

echo
echo "Aggiornamento completato!"
read -n 1 -s -r -p "Premi un tasto per continuare..."
