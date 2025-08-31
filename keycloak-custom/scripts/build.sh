#!/bin/bash

# AMKI Keycloak Custom Build Script

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo "🔨 Building AMKI Keycloak Customizations..."

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check prerequisites
echo "📋 Checking prerequisites..."

if ! command_exists node; then
    echo "❌ Node.js is required but not installed."
    exit 1
fi

if ! command_exists npm; then
    echo "❌ npm is required but not installed."
    exit 1
fi

if ! command_exists mvn; then
    echo "❌ Maven is required but not installed."
    exit 1
fi

if ! command_exists docker; then
    echo "❌ Docker is required but not installed."
    exit 1
fi

echo "✅ All prerequisites are available."

# Build Keycloakify Theme
echo "🎨 Building Keycloakify theme..."
cd "$PROJECT_ROOT/theme"

if [ ! -d "node_modules" ]; then
    echo "📦 Installing npm dependencies..."
    npm install
fi

echo "🏗️ Building theme..."
npm run build-keycloak-theme

echo "✅ Theme built successfully."

# Build SPI
echo "⚙️ Building Keycloak SPI..."
cd "$PROJECT_ROOT/spi"

echo "🏗️ Building SPI with Maven..."
mvn clean package -DskipTests

echo "✅ SPI built successfully."

# Build Docker images
echo "🐳 Building Docker images..."
cd "$PROJECT_ROOT/docker"

echo "🏗️ Building theme builder image..."
docker build -t amki/keycloak-theme-builder:latest -f Dockerfile.theme ..

echo "🏗️ Building SPI builder image..."
docker build -t amki/keycloak-spi-builder:latest -f Dockerfile.spi ..

echo "🏗️ Building custom Keycloak image..."
docker build -t amki/keycloak-custom:latest -f Dockerfile.keycloak ..

echo "✅ All Docker images built successfully."

echo ""
echo "🎉 Build completed successfully!"
echo ""
echo "📖 Next steps:"
echo "   1. Run: cd docker && docker-compose up -d"
echo "   2. Access Keycloak at: http://localhost:8080/auth"
echo "   3. Login with admin/admin123"
echo "   4. Configure realm and test custom theme"
echo ""