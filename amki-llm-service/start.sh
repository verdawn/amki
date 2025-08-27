#!/bin/bash

# LLM Service Startup Script

set -e

echo "🚀 Starting AMKI LLM Service..."

# Check if Python is available
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is not installed"
    exit 1
fi

# Check if pip is available
if ! command -v pip3 &> /dev/null; then
    echo "❌ pip3 is not installed"
    exit 1
fi

# Create virtual environment if it doesn't exist
if [ ! -d "venv" ]; then
    echo "📦 Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
echo "🔧 Activating virtual environment..."
source venv/bin/activate

# Install dependencies
echo "📥 Installing dependencies..."
pip install -r requirements.txt

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo "⚠️  .env file not found, copying from .env.example"
    cp .env.example .env
    echo "📝 Please edit .env file with your configuration"
fi

# Check if Ollama is running
echo "🔍 Checking Ollama service..."
if ! curl -s http://localhost:11434/api/tags >/dev/null; then
    echo "⚠️  Ollama service is not running on localhost:11434"
    echo "   Please start Ollama first: ollama serve"
fi

# Check if Redis is running (optional)
echo "🔍 Checking Redis service..."
if ! redis-cli ping >/dev/null 2>&1; then
    echo "⚠️  Redis is not running - using in-memory fallback for rate limiting"
fi

# Start the service
echo "🎯 Starting LLM service on port 8083..."
export PYTHONPATH="${PYTHONPATH}:$(pwd)"
uvicorn app.main:app --host 0.0.0.0 --port 8083 --reload