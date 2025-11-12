// Advanced Analytics & Performance Monitoring System
// Google-level telemetry and insights

class MobbinAnalytics {
  constructor() {
    this.sessionId = this.generateSessionId();
    this.startTime = performance.now();
    this.metrics = {
      imagesProcessed: 0,
      performanceTimings: [],
      errorEvents: [],
      userInteractions: [],
      memoryUsage: [],
      networkLatency: []
    };
    
    this.init();
  }

  generateSessionId() {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }

  init() {
    this.setupPerformanceMonitoring();
    this.setupErrorTracking();
    this.setupMemoryMonitoring();
    this.setupNetworkMonitoring();
    this.startPeriodicReporting();
  }

  setupPerformanceMonitoring() {
    // Web Vitals tracking
    if ('PerformanceObserver' in window) {
      const observer = new PerformanceObserver((list) => {
        list.getEntries().forEach((entry) => {
          if (entry.entryType === 'largest-contentful-paint') {
            this.trackMetric('lcp', entry.startTime);
          }
          if (entry.entryType === 'first-input') {
            this.trackMetric('fid', entry.processingStart - entry.startTime);
          }
          if (entry.entryType === 'layout-shift') {
            this.trackMetric('cls', entry.value);
          }
        });
      });
      
      observer.observe({ entryTypes: ['largest-contentful-paint', 'first-input', 'layout-shift'] });
    }
  }

  setupErrorTracking() {
    window.addEventListener('error', (event) => {
      this.trackError({
        type: 'javascript',
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        stack: event.error?.stack,
        timestamp: Date.now()
      });
    });

    window.addEventListener('unhandledrejection', (event) => {
      this.trackError({
        type: 'promise',
        message: event.reason?.message || 'Unhandled Promise Rejection',
        stack: event.reason?.stack,
        timestamp: Date.now()
      });
    });
  }

  setupMemoryMonitoring() {
    if ('memory' in performance) {
      setInterval(() => {
        const memory = performance.memory;
        this.metrics.memoryUsage.push({
          used: memory.usedJSHeapSize,
          total: memory.totalJSHeapSize,
          limit: memory.jsHeapSizeLimit,
          timestamp: Date.now()
        });
        
        // Keep only last 100 entries
        if (this.metrics.memoryUsage.length > 100) {
          this.metrics.memoryUsage.shift();
        }
      }, 30000); // Every 30 seconds
    }
  }

  setupNetworkMonitoring() {
    if ('PerformanceObserver' in window) {
      const observer = new PerformanceObserver((list) => {
        list.getEntries().forEach((entry) => {
          if (entry.name.includes('bytescale.mobbin.com')) {
            this.metrics.networkLatency.push({
              url: entry.name,
              duration: entry.duration,
              responseStart: entry.responseStart,
              requestStart: entry.requestStart,
              timestamp: Date.now()
            });
          }
        });
      });
      
      observer.observe({ entryTypes: ['resource'] });
    }
  }

  trackMetric(name, value, metadata = {}) {
    this.metrics.performanceTimings.push({
      name,
      value,
      metadata,
      timestamp: Date.now(),
      sessionId: this.sessionId
    });
  }

  trackError(error) {
    this.metrics.errorEvents.push({
      ...error,
      sessionId: this.sessionId,
      userAgent: navigator.userAgent,
      url: window.location.href
    });
    
    // Auto-report critical errors
    if (this.metrics.errorEvents.length === 1) {
      this.reportToExtension('critical_error', error);
    }
  }

  trackUserInteraction(action, target, metadata = {}) {
    this.metrics.userInteractions.push({
      action,
      target,
      metadata,
      timestamp: Date.now(),
      sessionId: this.sessionId
    });
  }

  trackImageProcessing(imageUrl, processingTime, success = true) {
    this.metrics.imagesProcessed++;
    this.trackMetric('image_processing', processingTime, {
      url: imageUrl,
      success,
      totalProcessed: this.metrics.imagesProcessed
    });
  }

  // Advanced A/B Testing Framework
  getExperimentVariant(experimentName) {
    const hash = this.simpleHash(this.sessionId + experimentName);
    const variants = ['control', 'variant_a', 'variant_b'];
    return variants[hash % variants.length];
  }

  simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }

  // Feature Flag System
  isFeatureEnabled(featureName) {
    const featureFlags = {
      'smart_preloading': true,
      'advanced_caching': true,
      'ml_image_optimization': false,
      'real_time_analytics': true
    };
    
    return featureFlags[featureName] || false;
  }

  startPeriodicReporting() {
    setInterval(() => {
      this.generateReport();
    }, 60000); // Every minute
  }

  generateReport() {
    const report = {
      sessionId: this.sessionId,
      sessionDuration: performance.now() - this.startTime,
      metrics: this.metrics,
      performance: this.getPerformanceSummary(),
      health: this.getHealthScore(),
      timestamp: Date.now()
    };

    this.reportToExtension('analytics_report', report);
  }

  getPerformanceSummary() {
    return {
      averageImageProcessingTime: this.getAverageProcessingTime(),
      memoryTrend: this.getMemoryTrend(),
      errorRate: this.getErrorRate(),
      networkLatency: this.getAverageNetworkLatency()
    };
  }

  getAverageProcessingTime() {
    const processingTimes = this.metrics.performanceTimings
      .filter(t => t.name === 'image_processing')
      .map(t => t.value);
    
    return processingTimes.length > 0 
      ? processingTimes.reduce((a, b) => a + b, 0) / processingTimes.length 
      : 0;
  }

  getMemoryTrend() {
    if (this.metrics.memoryUsage.length < 2) return 'stable';
    
    const recent = this.metrics.memoryUsage.slice(-5);
    const trend = recent[recent.length - 1].used - recent[0].used;
    
    return trend > 1000000 ? 'increasing' : trend < -1000000 ? 'decreasing' : 'stable';
  }

  getErrorRate() {
    const totalOperations = this.metrics.imagesProcessed + this.metrics.userInteractions.length;
    return totalOperations > 0 ? this.metrics.errorEvents.length / totalOperations : 0;
  }

  getAverageNetworkLatency() {
    const latencies = this.metrics.networkLatency.map(l => l.duration);
    return latencies.length > 0 
      ? latencies.reduce((a, b) => a + b, 0) / latencies.length 
      : 0;
  }

  getHealthScore() {
    const errorRate = this.getErrorRate();
    const memoryTrend = this.getMemoryTrend();
    const avgLatency = this.getAverageNetworkLatency();
    
    let score = 100;
    
    // Penalize high error rates
    score -= errorRate * 50;
    
    // Penalize memory leaks
    if (memoryTrend === 'increasing') score -= 20;
    
    // Penalize high latency
    if (avgLatency > 1000) score -= 15;
    
    return Math.max(0, Math.min(100, score));
  }

  reportToExtension(type, data) {
    if (typeof chrome !== 'undefined' && chrome.runtime) {
      chrome.runtime.sendMessage({
        type: 'mobbin_analytics',
        event: type,
        data: data
      });
    }
  }
}

// Global analytics instance
window.MobbinAnalytics = new MobbinAnalytics();
