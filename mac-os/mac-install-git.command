#!/bin/bash
echo "Installazione Git..."
echo

if command -v brew >/dev/null 2>&1; then
    brew install git
else
    # Senza Homebrew, xcode-select installa git con i Command Line Tools
    xcode-select --install
fi

echo
echo "Installazione completata!"
read -n 1 -s -r -p "Premi un tasto per continuare..."
