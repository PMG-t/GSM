#!/bin/bash
echo "Clonazione repository..."
echo

REPO_URL=https://github.com/PMG-t/GSM.git
git clone "$REPO_URL"

echo
echo "Clonazione completata!"
read -n 1 -s -r -p "Premi un tasto per continuare..."
