"""
Rate limiting system for LLM API requests

Implements sliding window rate limiting using Redis to prevent abuse
and ensure fair usage of the LLM service.
"""

import redis.asyncio as redis
import structlog
import time
import json
from typing import Optional, Dict, Any
from datetime import datetime, timedelta

logger = structlog.get_logger(__name__)

class RateLimiter:
    """Redis-based sliding window rate limiter"""
    
    def __init__(self, redis_url: str = "redis://localhost:6379"):
        self.redis_url = redis_url
        self.redis_client: Optional[redis.Redis] = None
        
        # Rate limiting configuration
        self.limits = {
            "requests_per_minute": 30,
            "requests_per_hour": 500,
            "requests_per_day": 5000
        }
        
        # Window sizes in seconds
        self.windows = {
            "minute": 60,
            "hour": 3600,
            "day": 86400
        }
    
    async def _get_redis_client(self) -> redis.Redis:
        """Get or create Redis client"""
        if not self.redis_client:
            try:
                self.redis_client = redis.from_url(
                    self.redis_url,
                    encoding="utf-8",
                    decode_responses=True,
                    socket_timeout=5,
                    socket_connect_timeout=5,
                    retry_on_timeout=True
                )
                # Test connection
                await self.redis_client.ping()
                logger.info("Redis connection established", url=self.redis_url)
            except Exception as e:
                logger.warning("Redis connection failed, using in-memory fallback", error=str(e))
                # Fallback to in-memory storage (not production-ready)
                self._fallback_storage = {}
                return None
        
        return self.redis_client
    
    async def close(self):
        """Close Redis connection"""
        if self.redis_client:
            await self.redis_client.close()
            self.redis_client = None
    
    async def allow_request(self, client_ip: str, user_id: Optional[str] = None) -> bool:
        """
        Check if request is allowed under rate limits
        
        Args:
            client_ip: Client IP address
            user_id: Optional user ID for user-specific limits
            
        Returns:
            True if request is allowed, False if rate limited
        """
        
        # Create unique key for this client
        key_base = f"rate_limit:{client_ip}"
        if user_id:
            key_base = f"rate_limit:user:{user_id}:{client_ip}"
        
        current_time = int(time.time())
        
        try:
            redis_client = await self._get_redis_client()
            
            if redis_client:
                return await self._check_redis_limits(redis_client, key_base, current_time)
            else:
                return await self._check_fallback_limits(key_base, current_time)
                
        except Exception as e:
            logger.error("Rate limiting check failed", error=str(e))
            # On error, allow request (fail open)
            return True
    
    async def _check_redis_limits(self, redis_client: redis.Redis, key_base: str, current_time: int) -> bool:
        """Check rate limits using Redis"""
        
        pipe = redis_client.pipeline()
        
        # Check each time window
        for window_name, window_size in self.windows.items():
            window_start = current_time - window_size
            key = f"{key_base}:{window_name}"
            
            # Remove expired entries
            pipe.zremrangebyscore(key, 0, window_start)
            
            # Count current requests in window
            pipe.zcard(key)
            
            # Add current request
            pipe.zadd(key, {str(current_time): current_time})
            
            # Set expiration
            pipe.expire(key, window_size + 60)  # Extra 60s buffer
        
        # Execute pipeline
        results = await pipe.execute()
        
        # Check limits (results are grouped by window)
        for i, window_name in enumerate(self.windows.keys()):
            # Extract count from pipeline results
            count_index = (i * 4) + 1  # Each window has 4 operations
            current_count = results[count_index]
            
            limit_key = f"requests_per_{window_name}"
            if limit_key in self.limits:
                if current_count > self.limits[limit_key]:
                    logger.warning(
                        "Rate limit exceeded",
                        window=window_name,
                        current=current_count,
                        limit=self.limits[limit_key],
                        key=key_base
                    )
                    return False
        
        return True
    
    async def _check_fallback_limits(self, key_base: str, current_time: int) -> bool:
        """Fallback rate limiting using in-memory storage"""
        
        if not hasattr(self, '_fallback_storage'):
            self._fallback_storage = {}
        
        # Clean up old entries periodically
        if current_time % 60 == 0:  # Every minute
            await self._cleanup_fallback_storage(current_time)
        
        # Check each window
        for window_name, window_size in self.windows.items():
            window_start = current_time - window_size
            key = f"{key_base}:{window_name}"
            
            if key not in self._fallback_storage:
                self._fallback_storage[key] = []
            
            # Remove expired entries
            self._fallback_storage[key] = [
                ts for ts in self._fallback_storage[key] 
                if ts > window_start
            ]
            
            # Check limit
            limit_key = f"requests_per_{window_name}"
            if limit_key in self.limits:
                if len(self._fallback_storage[key]) >= self.limits[limit_key]:
                    logger.warning(
                        "Rate limit exceeded (fallback)",
                        window=window_name,
                        current=len(self._fallback_storage[key]),
                        limit=self.limits[limit_key]
                    )
                    return False
            
            # Add current request
            self._fallback_storage[key].append(current_time)
        
        return True
    
    async def _cleanup_fallback_storage(self, current_time: int):
        """Clean up expired entries in fallback storage"""
        keys_to_remove = []
        
        for key, timestamps in self._fallback_storage.items():
            # Remove entries older than 1 day
            cutoff = current_time - 86400
            filtered = [ts for ts in timestamps if ts > cutoff]
            
            if not filtered:
                keys_to_remove.append(key)
            else:
                self._fallback_storage[key] = filtered
        
        for key in keys_to_remove:
            del self._fallback_storage[key]
    
    async def get_remaining_requests(self, client_ip: str, user_id: Optional[str] = None) -> Dict[str, int]:
        """
        Get remaining requests for each time window
        
        Returns:
            Dictionary with remaining requests per window
        """
        
        key_base = f"rate_limit:{client_ip}"
        if user_id:
            key_base = f"rate_limit:user:{user_id}:{client_ip}"
        
        current_time = int(time.time())
        remaining = {}
        
        try:
            redis_client = await self._get_redis_client()
            
            for window_name, window_size in self.windows.items():
                limit_key = f"requests_per_{window_name}"
                if limit_key not in self.limits:
                    continue
                
                window_start = current_time - window_size
                key = f"{key_base}:{window_name}"
                
                if redis_client:
                    # Redis implementation
                    current_count = await redis_client.zcount(key, window_start, current_time)
                else:
                    # Fallback implementation
                    if key in self._fallback_storage:
                        current_count = len([
                            ts for ts in self._fallback_storage[key]
                            if ts > window_start
                        ])
                    else:
                        current_count = 0
                
                remaining[window_name] = max(0, self.limits[limit_key] - current_count)
        
        except Exception as e:
            logger.error("Failed to get remaining requests", error=str(e))
            # Return conservative estimates
            for window_name in self.windows.keys():
                limit_key = f"requests_per_{window_name}"
                if limit_key in self.limits:
                    remaining[window_name] = self.limits[limit_key] // 2
        
        return remaining
    
    async def get_rate_limit_info(self, client_ip: str, user_id: Optional[str] = None) -> Dict[str, Any]:
        """Get comprehensive rate limit information"""
        
        remaining = await self.get_remaining_requests(client_ip, user_id)
        current_time = datetime.utcnow()
        
        info = {
            "limits": self.limits,
            "remaining": remaining,
            "reset_times": {
                "minute": current_time + timedelta(seconds=60),
                "hour": current_time + timedelta(hours=1),
                "day": current_time + timedelta(days=1)
            },
            "current_time": current_time
        }
        
        return info
    
    def update_limits(self, new_limits: Dict[str, int]):
        """Update rate limiting configuration"""
        
        for key, value in new_limits.items():
            if key in self.limits and isinstance(value, int) and value > 0:
                self.limits[key] = value
                logger.info("Rate limit updated", limit=key, value=value)
    
    async def reset_client_limits(self, client_ip: str, user_id: Optional[str] = None):
        """Reset rate limits for a specific client (admin function)"""
        
        key_base = f"rate_limit:{client_ip}"
        if user_id:
            key_base = f"rate_limit:user:{user_id}:{client_ip}"
        
        try:
            redis_client = await self._get_redis_client()
            
            if redis_client:
                # Redis implementation
                keys_to_delete = []
                for window_name in self.windows.keys():
                    keys_to_delete.append(f"{key_base}:{window_name}")
                
                if keys_to_delete:
                    await redis_client.delete(*keys_to_delete)
            else:
                # Fallback implementation
                keys_to_delete = [
                    key for key in self._fallback_storage.keys()
                    if key.startswith(key_base)
                ]
                for key in keys_to_delete:
                    del self._fallback_storage[key]
            
            logger.info("Rate limits reset", client=key_base)
            
        except Exception as e:
            logger.error("Failed to reset rate limits", error=str(e))
    
    async def get_stats(self) -> Dict[str, Any]:
        """Get rate limiting statistics"""
        
        stats = {
            "redis_connected": self.redis_client is not None,
            "limits": self.limits,
            "windows": self.windows
        }
        
        try:
            redis_client = await self._get_redis_client()
            
            if redis_client:
                # Get Redis info
                info = await redis_client.info()
                stats["redis_info"] = {
                    "connected_clients": info.get("connected_clients", 0),
                    "used_memory": info.get("used_memory_human", "unknown"),
                    "uptime": info.get("uptime_in_seconds", 0)
                }
                
                # Count rate limit keys
                pattern = "rate_limit:*"
                keys = await redis_client.keys(pattern)
                stats["active_limits"] = len(keys)
            else:
                # Fallback stats
                stats["active_limits"] = len(getattr(self, '_fallback_storage', {}))
                stats["fallback_mode"] = True
        
        except Exception as e:
            logger.error("Failed to get rate limit stats", error=str(e))
            stats["error"] = str(e)
        
        return stats