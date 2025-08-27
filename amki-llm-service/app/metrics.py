"""
Metrics collection and monitoring for LLM service

Provides Prometheus-compatible metrics and detailed analytics
for monitoring service performance and usage patterns.
"""

import structlog
import time
import json
from typing import Dict, List, Any, Optional
from datetime import datetime, timedelta
from collections import defaultdict, deque
import asyncio
import threading

logger = structlog.get_logger(__name__)

class MetricsCollector:
    """Comprehensive metrics collection system"""
    
    def __init__(self):
        self.start_time = time.time()
        
        # Thread-safe metrics storage
        self._lock = threading.Lock()
        
        # Request metrics
        self.request_count = 0
        self.success_count = 0
        self.error_count = 0
        self.pii_blocked_count = 0
        self.rate_limited_count = 0
        
        # Response time tracking
        self.response_times = deque(maxlen=1000)  # Keep last 1000 response times
        self.response_time_buckets = defaultdict(int)  # For histogram
        
        # Language mode usage
        self.language_mode_stats = defaultdict(int)
        
        # Word frequency (top 100)
        self.word_frequency = defaultdict(int)
        self.top_words = deque(maxlen=100)
        
        # Error tracking
        self.error_types = defaultdict(int)
        self.recent_errors = deque(maxlen=50)
        
        # Hourly statistics
        self.hourly_stats = defaultdict(lambda: {
            'requests': 0,
            'errors': 0,
            'avg_response_time': 0,
            'pii_blocks': 0
        })
        
        # Model performance
        self.model_stats = {
            'total_tokens_generated': 0,
            'avg_tokens_per_request': 0,
            'generation_failures': 0
        }
        
        # Client statistics
        self.client_stats = defaultdict(lambda: {
            'requests': 0,
            'errors': 0,
            'last_seen': None
        })
    
    async def record_request_start(self, client_ip: str, word: str, language_mode: str) -> str:
        """Record the start of a request"""
        request_id = f"{int(time.time() * 1000)}_{client_ip.replace('.', '')}"
        
        with self._lock:
            self.request_count += 1
            self.language_mode_stats[language_mode] += 1
            self.word_frequency[word.lower()] += 1
            
            # Update client stats
            self.client_stats[client_ip]['requests'] += 1
            self.client_stats[client_ip]['last_seen'] = datetime.utcnow()
            
            # Update hourly stats
            hour_key = datetime.utcnow().strftime('%Y-%m-%d-%H')
            self.hourly_stats[hour_key]['requests'] += 1
        
        logger.info(
            "Request started",
            request_id=request_id,
            client_ip=client_ip,
            word=word,
            language_mode=language_mode
        )
        
        return request_id
    
    async def record_generation(
        self, 
        word: str, 
        language_mode: str, 
        success: bool,
        error: Optional[str] = None,
        response_time: Optional[float] = None,
        tokens_generated: Optional[int] = None,
        client_ip: Optional[str] = None
    ):
        """Record the completion of a generation request"""
        
        with self._lock:
            if success:
                self.success_count += 1
                
                if tokens_generated:
                    self.model_stats['total_tokens_generated'] += tokens_generated
                    # Update average tokens per request
                    if self.success_count > 0:
                        self.model_stats['avg_tokens_per_request'] = (
                            self.model_stats['total_tokens_generated'] / self.success_count
                        )
            else:
                self.error_count += 1
                self.model_stats['generation_failures'] += 1
                
                if error:
                    self.error_types[error] += 1
                    self.recent_errors.append({
                        'timestamp': datetime.utcnow().isoformat(),
                        'word': word,
                        'error': error,
                        'language_mode': language_mode,
                        'client_ip': client_ip
                    })
                
                if client_ip:
                    self.client_stats[client_ip]['errors'] += 1
            
            # Record response time
            if response_time:
                self.response_times.append(response_time)
                
                # Update histogram buckets
                if response_time <= 0.1:
                    self.response_time_buckets['0.1'] += 1
                elif response_time <= 0.5:
                    self.response_time_buckets['0.5'] += 1
                elif response_time <= 1.0:
                    self.response_time_buckets['1.0'] += 1
                elif response_time <= 2.0:
                    self.response_time_buckets['2.0'] += 1
                elif response_time <= 5.0:
                    self.response_time_buckets['5.0'] += 1
                else:
                    self.response_time_buckets['inf'] += 1
            
            # Update hourly stats
            hour_key = datetime.utcnow().strftime('%Y-%m-%d-%H')
            if not success:
                self.hourly_stats[hour_key]['errors'] += 1
            
            if response_time:
                current_avg = self.hourly_stats[hour_key]['avg_response_time']
                current_count = self.hourly_stats[hour_key]['requests']
                
                if current_count > 0:
                    new_avg = ((current_avg * (current_count - 1)) + response_time) / current_count
                    self.hourly_stats[hour_key]['avg_response_time'] = new_avg
        
        # Update top words list
        await self._update_top_words()
    
    async def record_pii_block(self, client_ip: str, pii_types: List[str]):
        """Record a PII detection block"""
        
        with self._lock:
            self.pii_blocked_count += 1
            self.client_stats[client_ip]['pii_blocks'] = (
                self.client_stats[client_ip].get('pii_blocks', 0) + 1
            )
            
            # Update hourly stats
            hour_key = datetime.utcnow().strftime('%Y-%m-%d-%H')
            self.hourly_stats[hour_key]['pii_blocks'] += 1
        
        logger.warning(
            "PII block recorded",
            client_ip=client_ip,
            pii_types=pii_types
        )
    
    async def record_rate_limit(self, client_ip: str):
        """Record a rate limit hit"""
        
        with self._lock:
            self.rate_limited_count += 1
            self.client_stats[client_ip]['rate_limits'] = (
                self.client_stats[client_ip].get('rate_limits', 0) + 1
            )
        
        logger.warning("Rate limit recorded", client_ip=client_ip)
    
    async def _update_top_words(self):
        """Update top words list based on frequency"""
        
        # Get top 100 words by frequency
        sorted_words = sorted(
            self.word_frequency.items(),
            key=lambda x: x[1],
            reverse=True
        )[:100]
        
        self.top_words.clear()
        self.top_words.extend([word for word, count in sorted_words])
    
    async def get_prometheus_metrics(self) -> str:
        """Generate Prometheus-compatible metrics"""
        
        current_time = time.time()
        uptime = current_time - self.start_time
        
        # Calculate response time percentiles
        response_times_list = list(self.response_times)
        if response_times_list:
            response_times_sorted = sorted(response_times_list)
            p50 = self._percentile(response_times_sorted, 50)
            p95 = self._percentile(response_times_sorted, 95)
            p99 = self._percentile(response_times_sorted, 99)
            avg_response_time = sum(response_times_sorted) / len(response_times_sorted)
        else:
            p50 = p95 = p99 = avg_response_time = 0
        
        metrics = []
        
        # Basic counters
        metrics.append(f'llm_requests_total {self.request_count}')
        metrics.append(f'llm_requests_success_total {self.success_count}')
        metrics.append(f'llm_requests_error_total {self.error_count}')
        metrics.append(f'llm_pii_blocks_total {self.pii_blocked_count}')
        metrics.append(f'llm_rate_limits_total {self.rate_limited_count}')
        
        # Uptime
        metrics.append(f'llm_uptime_seconds {uptime}')
        
        # Response times
        metrics.append(f'llm_response_time_seconds{{quantile="0.5"}} {p50}')
        metrics.append(f'llm_response_time_seconds{{quantile="0.95"}} {p95}')
        metrics.append(f'llm_response_time_seconds{{quantile="0.99"}} {p99}')
        metrics.append(f'llm_response_time_avg_seconds {avg_response_time}')
        
        # Response time histogram
        for bucket, count in self.response_time_buckets.items():
            metrics.append(f'llm_response_time_bucket{{le="{bucket}"}} {count}')
        
        # Language mode usage
        for mode, count in self.language_mode_stats.items():
            metrics.append(f'llm_language_mode_requests{{mode="{mode}"}} {count}')
        
        # Error types
        for error_type, count in self.error_types.items():
            safe_error_type = error_type.replace('"', '\\"')
            metrics.append(f'llm_errors_by_type{{type="{safe_error_type}"}} {count}')
        
        # Model statistics
        metrics.append(f'llm_tokens_generated_total {self.model_stats["total_tokens_generated"]}')
        metrics.append(f'llm_avg_tokens_per_request {self.model_stats["avg_tokens_per_request"]}')
        metrics.append(f'llm_generation_failures_total {self.model_stats["generation_failures"]}')
        
        # Success rate
        if self.request_count > 0:
            success_rate = self.success_count / self.request_count
            metrics.append(f'llm_success_rate {success_rate}')
        
        return '\n'.join(metrics)
    
    def _percentile(self, sorted_list: List[float], percentile: int) -> float:
        """Calculate percentile from sorted list"""
        if not sorted_list:
            return 0.0
        
        index = (percentile / 100.0) * (len(sorted_list) - 1)
        lower = int(index)
        upper = min(lower + 1, len(sorted_list) - 1)
        
        weight = index - lower
        return sorted_list[lower] * (1 - weight) + sorted_list[upper] * weight
    
    async def get_detailed_stats(self) -> Dict[str, Any]:
        """Get comprehensive statistics"""
        
        current_time = datetime.utcnow()
        uptime = time.time() - self.start_time
        
        # Response time stats
        response_times_list = list(self.response_times)
        response_time_stats = {}
        
        if response_times_list:
            sorted_times = sorted(response_times_list)
            response_time_stats = {
                'min': min(sorted_times),
                'max': max(sorted_times),
                'avg': sum(sorted_times) / len(sorted_times),
                'median': self._percentile(sorted_times, 50),
                'p95': self._percentile(sorted_times, 95),
                'p99': self._percentile(sorted_times, 99),
                'count': len(sorted_times)
            }
        
        # Top words
        top_words_with_counts = []
        for word in list(self.top_words)[:20]:  # Top 20
            count = self.word_frequency.get(word, 0)
            top_words_with_counts.append({'word': word, 'count': count})
        
        # Recent hourly stats (last 24 hours)
        recent_hours = []
        for i in range(24):
            hour_time = current_time - timedelta(hours=i)
            hour_key = hour_time.strftime('%Y-%m-%d-%H')
            stats = self.hourly_stats.get(hour_key, {
                'requests': 0, 'errors': 0, 'avg_response_time': 0, 'pii_blocks': 0
            })
            recent_hours.append({
                'hour': hour_key,
                'requests': stats['requests'],
                'errors': stats['errors'],
                'avg_response_time': stats['avg_response_time'],
                'pii_blocks': stats['pii_blocks'],
                'success_rate': (
                    (stats['requests'] - stats['errors']) / stats['requests'] 
                    if stats['requests'] > 0 else 0
                )
            })
        
        # Top clients by request count
        top_clients = sorted(
            [(ip, stats) for ip, stats in self.client_stats.items()],
            key=lambda x: x[1]['requests'],
            reverse=True
        )[:10]
        
        return {
            'service': {
                'uptime_seconds': uptime,
                'start_time': datetime.fromtimestamp(self.start_time).isoformat(),
                'current_time': current_time.isoformat()
            },
            'requests': {
                'total': self.request_count,
                'successful': self.success_count,
                'failed': self.error_count,
                'success_rate': self.success_count / max(1, self.request_count),
                'pii_blocked': self.pii_blocked_count,
                'rate_limited': self.rate_limited_count
            },
            'response_times': response_time_stats,
            'language_modes': dict(self.language_mode_stats),
            'top_words': top_words_with_counts,
            'error_types': dict(self.error_types),
            'recent_errors': list(self.recent_errors),
            'hourly_stats': recent_hours,
            'model_performance': self.model_stats,
            'top_clients': [
                {
                    'ip': ip,
                    'requests': stats['requests'],
                    'errors': stats['errors'],
                    'last_seen': stats['last_seen'].isoformat() if stats['last_seen'] else None,
                    'error_rate': stats['errors'] / max(1, stats['requests'])
                }
                for ip, stats in top_clients
            ]
        }
    
    async def reset_stats(self, keep_totals: bool = True):
        """Reset statistics (useful for testing or periodic cleanup)"""
        
        with self._lock:
            if not keep_totals:
                self.request_count = 0
                self.success_count = 0
                self.error_count = 0
                self.pii_blocked_count = 0
                self.rate_limited_count = 0
            
            # Always reset time-based and frequency data
            self.response_times.clear()
            self.response_time_buckets.clear()
            self.recent_errors.clear()
            
            # Reset hourly stats older than 48 hours
            cutoff_time = datetime.utcnow() - timedelta(hours=48)
            cutoff_key = cutoff_time.strftime('%Y-%m-%d-%H')
            
            keys_to_remove = [
                key for key in self.hourly_stats.keys()
                if key < cutoff_key
            ]
            
            for key in keys_to_remove:
                del self.hourly_stats[key]
            
            # Reset client stats for inactive clients (no activity in 7 days)
            cutoff_time = datetime.utcnow() - timedelta(days=7)
            
            clients_to_remove = [
                ip for ip, stats in self.client_stats.items()
                if stats.get('last_seen') and stats['last_seen'] < cutoff_time
            ]
            
            for client_ip in clients_to_remove:
                del self.client_stats[client_ip]
        
        logger.info("Metrics reset completed", keep_totals=keep_totals)