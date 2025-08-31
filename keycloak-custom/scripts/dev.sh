#!/bin/bash

# AMKI Keycloak Development Script

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

echo "🚀 Starting AMKI Keycloak development environment..."

# Function to show help
show_help() {
    echo "Usage: $0 [COMMAND]"
    echo ""
    echo "Commands:"
    echo "  theme     Start theme development server"
    echo "  spi       Build and test SPI"
    echo "  keycloak  Start Keycloak with current customizations"
    echo "  all       Start all services (default)"
    echo "  stop      Stop all services"
    echo "  logs      Show logs"
    echo "  clean     Clean build artifacts"
    echo ""
}

# Start theme development
start_theme_dev() {
    echo "🎨 Starting theme development server..."
    cd "$PROJECT_ROOT/theme"
    
    if [ ! -d "node_modules" ]; then
        echo "📦 Installing npm dependencies..."
        npm install
    fi
    
    echo "🔧 Starting Vite dev server..."
    npm run dev
}

# Build and test SPI
build_spi() {
    echo "⚙️ Building SPI..."
    cd "$PROJECT_ROOT/spi"
    
    echo "🧪 Running tests..."
    mvn clean test
    
    echo "🏗️ Building JAR..."
    mvn package -DskipTests
    
    echo "✅ SPI build completed."
}

# Start Keycloak
start_keycloak() {
    echo "🔐 Starting Keycloak with customizations..."
    cd "$PROJECT_ROOT/docker"
    
    echo "🐳 Starting services..."
    docker-compose up -d
    
    echo "⏳ Waiting for Keycloak to be ready..."
    timeout=300
    while [ $timeout -gt 0 ]; do
        if docker-compose exec -T keycloak curl -f http://localhost:8080/auth/health/ready > /dev/null 2>&1; then
            echo "✅ Keycloak is ready!"
            break
        fi
        echo "⏳ Waiting... ($timeout seconds remaining)"
        sleep 10
        timeout=$((timeout-10))
    done
    
    if [ $timeout -le 0 ]; then
        echo "❌ Keycloak failed to start within 5 minutes"
        exit 1
    fi
    
    echo ""
    echo "🎉 Keycloak is running!"
    echo "   Admin Console: http://localhost:8080/auth/admin"
    echo "   Username: admin"
    echo "   Password: admin123"
    echo ""
    echo "📖 To view logs: $0 logs"
    echo "📖 To stop: $0 stop"
}

# Stop services
stop_services() {
    echo "🛑 Stopping services..."
    cd "$PROJECT_ROOT/docker"
    docker-compose down
    echo "✅ Services stopped."
}

# Show logs
show_logs() {
    echo "📋 Showing logs..."
    cd "$PROJECT_ROOT/docker"
    docker-compose logs -f
}

# Clean build artifacts
clean_build() {
    echo "🧹 Cleaning build artifacts..."
    
    # Clean theme
    if [ -d "$PROJECT_ROOT/theme/dist" ]; then
        rm -rf "$PROJECT_ROOT/theme/dist"
        echo "✅ Theme build artifacts cleaned"
    fi
    
    if [ -d "$PROJECT_ROOT/theme/dist_keycloak" ]; then
        rm -rf "$PROJECT_ROOT/theme/dist_keycloak"
        echo "✅ Theme Keycloak build artifacts cleaned"
    fi
    
    # Clean SPI
    if [ -d "$PROJECT_ROOT/spi/target" ]; then
        rm -rf "$PROJECT_ROOT/spi/target"
        echo "✅ SPI build artifacts cleaned"
    fi
    
    # Clean Docker
    cd "$PROJECT_ROOT/docker"
    docker-compose down -v --remove-orphans
    docker system prune -f
    
    echo "✅ All build artifacts cleaned"
}

# Main script logic
case "${1:-all}" in
    "theme")
        start_theme_dev
        ;;
    "spi")
        build_spi
        ;;
    "keycloak")
        start_keycloak
        ;;
    "all")
        echo "🚀 Starting full development environment..."
        build_spi
        start_keycloak
        ;;
    "stop")
        stop_services
        ;;
    "logs")
        show_logs
        ;;
    "clean")
        clean_build
        ;;
    "help"|"-h"|"--help")
        show_help
        ;;
    *)
        echo "❌ Unknown command: $1"
        show_help
        exit 1
        ;;
esac