#!/bin/bash

# AMKI BFF Service Startup Script
echo "=== AMKI BFF Service ==="
echo "Starting BFF service with .env configuration..."

# Check if .env file exists
if [ ! -f .env ]; then
    echo "Warning: .env file not found. Using environment variables or defaults."
fi

# Start the service
go run cmd/server/main.go