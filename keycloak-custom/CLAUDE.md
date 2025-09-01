# CLAUDE.md

This file provides guidance to Claude Code when working with the AMKI Keycloak customization project.

## Project Overview

This is a comprehensive Keycloak customization project for AMKI (English vocabulary learning application) that provides:
- **Custom Theme**: React-based UI using Keycloakify framework
- **Custom SPI**: Java-based Service Provider Interface for backend extensions  
- **Containerized Deployment**: Docker-based development and production environment
- **Korean Localization**: Full support for Korean language users

## Architecture

### Component Structure
```
keycloak-custom/
├── theme/                   # Keycloakify React theme (Node.js/TypeScript)
│   ├── src/login/          # Login page customizations
│   ├── src/account/        # Account management pages  
│   ├── package.json        # NPM dependencies & scripts
│   └── vite.config.ts      # Vite build configuration
├── spi/                    # Keycloak SPI (Java/Maven)
│   ├── src/main/java/      # Event listeners and custom logic
│   ├── pom.xml             # Maven dependencies
│   └── META-INF/services/  # SPI registration
├── docker/                 # Container orchestration
│   ├── docker-compose.yml  # Multi-service development setup
│   ├── Dockerfile.keycloak # Custom Keycloak image
│   ├── Dockerfile.theme    # Theme builder container
│   └── Dockerfile.spi      # SPI builder container
└── scripts/               # Build and deployment automation
    ├── build.sh           # Full project build
    └── dev.sh             # Development environment management
```

## Technology Stack

### Frontend Theme (Keycloakify)
- **Framework**: React 18 + TypeScript
- **Build Tool**: Vite 4.4.5  
- **Keycloakify**: v10.0.0 (Keycloak 23.0.4 compatible)
- **Styling**: Emotion CSS-in-JS
- **Linting**: ESLint + TypeScript

### Backend SPI (Java)
- **Java Version**: 17+
- **Build Tool**: Maven 3.9+
- **Keycloak APIs**: Event Listener SPI
- **Custom Features**: AMKI service integration, user event tracking

### Infrastructure
- **Container Platform**: Docker + Docker Compose
- **Database**: PostgreSQL 15 (dedicated for Keycloak)
- **Keycloak Version**: 23.0.4
- **Networking**: Custom Docker network for service isolation

## Development Workflow

### Prerequisites
- Node.js 18+, npm 9+
- Java 17+, Maven 3.9+
- Docker & Docker Compose

### Quick Start Commands
```bash
# Full project build
./scripts/build.sh

# Start development environment  
./scripts/dev.sh

# Access Keycloak admin
# URL: http://localhost:8080/auth
# Credentials: admin / admin123
```

### Theme Development
```bash
cd theme
npm install
npm run dev                    # Development server
npm run build-keycloak-theme   # Build for Keycloak
npm run lint                   # Code linting
npm run type-check            # TypeScript validation
```

### SPI Development  
```bash
cd spi
mvn clean package             # Build JAR
mvn test                      # Run tests
```

### Docker Operations
```bash
cd docker
docker-compose up -d          # Start all services
docker-compose logs keycloak  # View Keycloak logs
docker-compose down -v        # Stop and remove volumes
```

## Key Features

### Custom Theme Features
- **AMKI Branding**: Custom logo, colors, fonts matching main application
- **Responsive Design**: Mobile-first approach with desktop optimization
- **Internationalization**: Korean/English language support
- **Enhanced UX**: Smooth animations and modern UI components
- **Login Customization**: Custom login forms integrated with AMKI design

### Custom SPI Features
- **Event Tracking**: Login/logout/registration event monitoring
- **AMKI Integration**: Direct communication with AMKI microservices
- **User Management**: Extended user profile management
- **Audit Logging**: Comprehensive user action logging
- **API Extensions**: Custom REST endpoints for AMKI-specific functionality

## Environment Configuration

### Key Environment Variables
| Variable | Description | Default |
|----------|-------------|---------|
| `KC_DB_URL` | PostgreSQL connection string | `jdbc:postgresql://postgres:5432/keycloak` |
| `KC_DB_USERNAME` | Database username | `keycloak` |
| `KC_DB_PASSWORD` | Database password | `keycloak_password` |
| `KEYCLOAK_ADMIN` | Admin username | `admin` |
| `KEYCLOAK_ADMIN_PASSWORD` | Admin password | `admin123` |
| `KC_HTTP_RELATIVE_PATH` | Base path | `/auth` |
| `KC_SPI_EVENTS_LISTENER_AMKI_EVENT_LISTENER_ENABLED` | Enable custom SPI | `true` |

### Service Ports
- **Keycloak**: 8080 (HTTP), 8443 (HTTPS)
- **PostgreSQL**: 5432
- **Theme Dev Server**: 3000 (when running npm run dev)

## Integration with AMKI Architecture

### Role in Microservices
- **Authentication Provider**: Central SSO for all AMKI services
- **User Management**: Unified user profiles and permissions
- **Session Management**: Centralized session handling across services
- **API Gateway Integration**: Works with AMKI BFF service for token validation

### Service Dependencies
- **Database**: Uses dedicated PostgreSQL instance (separate from main AMKI DB)
- **Network**: Runs on `amki-keycloak-network` for isolation
- **Volume Management**: Persistent theme and SPI deployment via Docker volumes

## Development Best Practices

### Theme Development
- Use TypeScript for type safety
- Follow React best practices and hooks patterns  
- Implement responsive design with mobile-first approach
- Test across different screen sizes and browsers
- Maintain accessibility standards (ARIA, keyboard navigation)

### SPI Development  
- Implement proper error handling and logging
- Follow Keycloak SPI lifecycle patterns
- Use dependency injection appropriately
- Write unit tests for all business logic
- Document custom endpoints and configurations

### Container Management
- Use multi-stage builds for optimization
- Implement proper health checks
- Set up volume management for persistent data
- Configure proper networking and security

## Troubleshooting

### Common Issues

1. **Theme not loading**:
   - Verify theme build: `npm run build-keycloak-theme`
   - Check Docker volume mounting in docker-compose.yml
   - Restart Keycloak container

2. **SPI not loading**:
   - Confirm JAR placement in `/opt/keycloak/providers/`
   - Verify service registration in `META-INF/services/`
   - Check Keycloak startup logs for errors

3. **Database connection issues**:
   - Verify PostgreSQL container health
   - Check environment variables
   - Confirm network connectivity between containers

### Log Analysis
```bash
# View all service logs
./scripts/dev.sh logs

# Keycloak-specific logs  
docker-compose logs -f keycloak

# Database logs
docker-compose logs -f postgres
```

### Clean Reset
```bash
# Complete environment reset
./scripts/dev.sh clean
docker-compose down -v
docker system prune -f
```

## Deployment Strategy

### Development
- Use `./scripts/dev.sh` for local development
- Hot reload for theme changes
- Automatic SPI recompilation on Java changes

### Production  
- Build optimized containers with `./scripts/build.sh`
- Use environment-specific configurations
- Implement proper secrets management
- Set up monitoring and alerting

## Security Considerations

- Keycloak admin credentials should be changed in production
- Database passwords must be externalized using secrets
- SSL/TLS should be enabled for production deployments  
- Network isolation between services maintained
- Regular security updates for base images

## Testing Strategy

### Theme Testing
- Visual regression testing across browsers
- Accessibility compliance testing
- Mobile responsiveness validation
- User flow testing (login, registration, account management)

### SPI Testing  
- Unit tests for all provider implementations
- Integration tests with Keycloak APIs
- Event handling validation
- Performance testing under load

## Documentation References

- [Keycloakify Documentation](https://docs.keycloakify.dev/)
- [Keycloak SPI Guide](https://www.keycloak.org/docs/latest/server_development/)  
- [AMKI Main Project](../MASTER_DOCUMENTATION.md)
- [Development Guide](docs/DEVELOPMENT.md)