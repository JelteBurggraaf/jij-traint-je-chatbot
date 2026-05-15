#!/bin/bash
cd "$(dirname "$0")"

echo ""
echo "  ╔══════════════════════════════════════╗"
echo "  ║   Jij traint je chatbot              ║"
echo "  ╚══════════════════════════════════════╝"
echo ""

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
  echo "  → Installeren van dependencies..."
  npm install
  echo ""
fi

# Check if Ollama is running
if ! curl -s http://localhost:11434 > /dev/null 2>&1; then
  echo "  ⚠  Ollama lijkt niet te draaien."
  echo "     Start Ollama en zorg dat llama3 beschikbaar is:"
  echo "     ollama pull llama3"
  echo ""
fi

echo "  → App starten op http://localhost:5173"
echo "  → Druk Ctrl+C om te stoppen"
echo ""

npm run dev
