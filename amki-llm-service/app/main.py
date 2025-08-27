"""
AMKI LLM Service - FastAPI Implementation

Independent LLM service for word definition generation with PII detection,
rate limiting, and comprehensive logging.
"""

from fastapi import FastAPI, HTTPException, Depends, BackgroundTasks, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from pydantic import BaseModel, ValidationError
from typing import List, Optional, Dict, Any
import httpx
import json
import re
import asyncio
import structlog
from datetime import datetime
import os
from contextlib import asynccontextmanager

from .models import WordDefinitionRequest, WordDefinitionResponse, HealthResponse
from .llm_client import OllamaClient
from .pii_detector import PIIDetector
from .rate_limiter import RateLimiter
from .metrics import MetricsCollector

# Configure structured logging
logger = structlog.get_logger(__name__)

# Environment configuration
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "gpt-oss:20b")
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379")
SERVICE_PORT = int(os.getenv("SERVICE_PORT", "8083"))
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO")

# Global instances
ollama_client: Optional[OllamaClient] = None
pii_detector: Optional[PIIDetector] = None
rate_limiter: Optional[RateLimiter] = None
metrics: Optional[MetricsCollector] = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan management"""
    global ollama_client, pii_detector, rate_limiter, metrics
    
    try:
        # Initialize services
        logger.info("Initializing LLM service components")
        
        ollama_client = OllamaClient(OLLAMA_BASE_URL, OLLAMA_MODEL)
        pii_detector = PIIDetector()
        rate_limiter = RateLimiter(redis_url=REDIS_URL)
        metrics = MetricsCollector()
        
        # Test Ollama connection
        await ollama_client.health_check()
        logger.info("LLM service startup complete", 
                   ollama_url=OLLAMA_BASE_URL, 
                   model=OLLAMA_MODEL)
        
        yield
        
    except Exception as e:
        logger.error("Failed to initialize LLM service", error=str(e))
        raise
    finally:
        # Cleanup
        if ollama_client:
            await ollama_client.close()
        if rate_limiter:
            await rate_limiter.close()
        logger.info("LLM service shutdown complete")

# Create FastAPI app
app = FastAPI(
    title="AMKI LLM Service",
    description="Secure word definition generation with PII protection",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

# Add security middleware
app.add_middleware(
    TrustedHostMiddleware, 
    allowed_hosts=["localhost", "127.0.0.1", "192.168.0.202"]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8081", "http://localhost:8082", "http://192.168.0.202:8081", "http://192.168.0.202:8082"],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint"""
    try:
        # Check Ollama connection
        if not ollama_client:
            raise HTTPException(status_code=503, detail="LLM client not initialized")
        
        ollama_status = await ollama_client.health_check()
        
        return HealthResponse(
            status="healthy",
            timestamp=datetime.utcnow(),
            ollama_status=ollama_status,
            model=OLLAMA_MODEL,
            version="1.0.0"
        )
    except Exception as e:
        logger.error("Health check failed", error=str(e))
        raise HTTPException(status_code=503, detail=f"Service unhealthy: {str(e)}")

def get_client_ip(request: Request) -> str:
    return request.client.host

@app.post("/v1/generate-definition", response_model=WordDefinitionResponse)
async def generate_definition(
    request: WordDefinitionRequest,
    background_tasks: BackgroundTasks,
    client_ip: str = Depends(get_client_ip)
):
    """Generate comprehensive word definition with PII protection"""
    
    # Rate limiting check
    if not await rate_limiter.allow_request(client_ip):
        logger.warning("Rate limit exceeded", client_ip=client_ip, word=request.word)
        raise HTTPException(status_code=429, detail="Rate limit exceeded")
    
    # PII detection
    pii_detected = pii_detector.detect_pii(request.word)
    if pii_detected:
        logger.warning("PII detected in request", 
                      client_ip=client_ip, 
                      word="[REDACTED]", 
                      pii_types=pii_detected)
        raise HTTPException(status_code=400, detail="PII detected in input")
    
    try:
        # Generate definition using Ollama
        definition = await ollama_client.generate_definition(
            word=request.word,
            language_mode=request.language_mode,
            include_etymology=request.include_etymology,
            include_examples=request.include_examples
        )
        
        # Log successful generation
        logger.info("Definition generated successfully", 
                   word=request.word,
                   language_mode=request.language_mode,
                   client_ip=client_ip)
        
        # Update metrics in background
        background_tasks.add_task(
            metrics.record_generation,
            word=request.word,
            language_mode=request.language_mode,
            success=True
        )
        
        return definition
        
    except Exception as e:
        logger.error("Definition generation failed", 
                    word=request.word,
                    error=str(e),
                    client_ip=client_ip)
        
        # Update error metrics
        background_tasks.add_task(
            metrics.record_generation,
            word=request.word,
            language_mode=request.language_mode,
            success=False,
            error=str(e)
        )
        
        raise HTTPException(
            status_code=500, 
            detail="Failed to generate definition"
        )

@app.get("/metrics")
async def get_metrics():
    """Prometheus-compatible metrics endpoint"""
    return await metrics.get_prometheus_metrics()

@app.get("/v1/models")
async def list_models():
    """List available models"""
    return {
        "models": [OLLAMA_MODEL],
        "default": OLLAMA_MODEL
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=SERVICE_PORT,
        log_level=LOG_LEVEL.lower(),
        access_log=True
    )