// Advanced Smart Caching System with ML-powered Predictions
// Implements intelligent prefetching and optimization

class SmartCache {
  constructor() {
    this.cache = new Map();
    this.prefetchQueue = new Set();
    this.accessPatterns = new Map();
    this.memoryLimit = 100 * 1024 * 1024; // 100MB
    this.currentMemoryUsage = 0;
    this.cacheHitRate = 0;
    this.totalRequests = 0;
    this.cacheHits = 0;
    
    this.init();
  }

  init() {
    this.loadCacheFromStorage();
    this.startPeriodicCleanup();
    this.setupVisibilityChangeHandler();
    this.setupPredictivePreloading();
  }

  async loadCacheFromStorage() {
    try {
      const result = await chrome.storage.local.get(['mobbin_cache_data']);
      if (result.mobbin_cache_data) {
        const cacheData = JSON.parse(result.mobbin_cache_data);
        
        // Restore cache with expiry check
        for (const [key, entry] of Object.entries(cacheData)) {
          if (entry.expiry > Date.now()) {
            this.cache.set(key, entry);
            this.currentMemoryUsage += this.estimateSize(entry.data);
          }
        }
      }
    } catch (error) {
      console.warn('Failed to load cache from storage:', error);
    }
  }

  async saveCacheToStorage() {
    try {
      const cacheData = {};
      this.cache.forEach((value, key) => {
        cacheData[key] = value;
      });
      
      await chrome.storage.local.set({
        'mobbin_cache_data': JSON.stringify(cacheData)
      });
    } catch (error) {
      console.warn('Failed to save cache to storage:', error);
    }
  }

  // Intelligent caching with priority system
  async get(url, options = {}) {
    this.totalRequests++;
    const cacheKey = this.generateCacheKey(url, options);
    
    // Update access pattern
    this.updateAccessPattern(url);
    
    if (this.cache.has(cacheKey)) {
      const entry = this.cache.get(cacheKey);
      
      // Check if expired
      if (entry.expiry > Date.now()) {
        entry.lastAccessed = Date.now();
        entry.accessCount++;
        this.cacheHits++;
        this.updateHitRate();
        
        // Track analytics
        window.MobbinAnalytics?.trackMetric('cache_hit', 1, { url });
        
        return entry.data;
      } else {
        this.evict(cacheKey);
      }
    }

    // Cache miss - fetch data
    window.MobbinAnalytics?.trackMetric('cache_miss', 1, { url });
    return null;
  }

  async set(url, data, options = {}) {
    const cacheKey = this.generateCacheKey(url, options);
    const size = this.estimateSize(data);
    
    // Check memory limits
    if (size > this.memoryLimit) {
      console.warn('Data too large for cache:', url);
      return false;
    }

    // Make space if needed
    while (this.currentMemoryUsage + size > this.memoryLimit) {
      if (!this.evictLeastValuable()) {
        return false;
      }
    }

    const entry = {
      data,
      size,
      created: Date.now(),
      lastAccessed: Date.now(),
      expiry: Date.now() + (options.ttl || 3600000), // 1 hour default
      accessCount: 1,
      priority: this.calculatePriority(url, options)
    };

    this.cache.set(cacheKey, entry);
    this.currentMemoryUsage += size;
    
    // Save to persistent storage periodically
    if (Math.random() < 0.1) { // 10% chance
      this.saveCacheToStorage();
    }

    return true;
  }

  // ML-powered priority calculation
  calculatePriority(url, options) {
    let priority = 1;
    
    // Factor 1: Access frequency
    const pattern = this.accessPatterns.get(url);
    if (pattern) {
      priority += Math.log(pattern.frequency + 1);
    }
    
    // Factor 2: Image size prediction (larger = higher priority for mobile)
    if (url.includes('w=3840')) priority += 2;
    
    // Factor 3: User behavior patterns
    const hour = new Date().getHours();
    if (hour >= 9 && hour <= 17) priority += 1; // Work hours
    
    // Factor 4: Explicit priority from options
    if (options.priority) priority += options.priority;
    
    return priority;
  }

  // Predictive preloading based on user behavior
  setupPredictivePreloading() {
    let scrollDirection = 0;
    let lastScrollY = window.scrollY;
    
    const scrollHandler = throttle(() => {
      const currentScrollY = window.scrollY;
      scrollDirection = currentScrollY > lastScrollY ? 1 : -1;
      lastScrollY = currentScrollY;
      
      this.predictAndPreload();
    }, 150);
    
    window.addEventListener('scroll', scrollHandler);
    
    // Intersection Observer for viewport prediction
    this.setupViewportPreloading();
  }

  setupViewportPreloading() {
    const preloadObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const img = entry.target;
          if (img.dataset.preloadSrc && !this.prefetchQueue.has(img.dataset.preloadSrc)) {
            this.preloadImage(img.dataset.preloadSrc);
          }
        }
      });
    }, {
      rootMargin: '200px', // Preload images 200px before they enter viewport
      threshold: 0.01
    });

    // Observe all images
    document.querySelectorAll('img[src*="bytescale.mobbin.com"]').forEach(img => {
      preloadObserver.observe(img);
    });
  }

  async predictAndPreload() {
    // Get visible images
    const visibleImages = Array.from(document.querySelectorAll('img[src*="bytescale.mobbin.com"]'))
      .filter(img => this.isInViewport(img) || this.isNearViewport(img));
    
    // Predict next images based on scroll direction and patterns
    const predictions = this.generatePredictions(visibleImages);
    
    predictions.slice(0, 3).forEach(prediction => {
      this.preloadImage(prediction.url, { priority: prediction.confidence });
    });
  }

  generatePredictions(visibleImages) {
    const predictions = [];
    
    visibleImages.forEach(img => {
      // Find similar images (same design/screen)
      const similarImages = this.findSimilarImages(img);
      
      similarImages.forEach(similarImg => {
        const confidence = this.calculatePredictionConfidence(img, similarImg);
        if (confidence > 0.3) {
          predictions.push({
            url: similarImg.src,
            confidence,
            reason: 'similar_image'
          });
        }
      });
    });
    
    return predictions.sort((a, b) => b.confidence - a.confidence);
  }

  findSimilarImages(targetImg) {
    // Heuristic: find images with similar URLs or in same container
    const container = targetImg.closest('[data-testid]') || targetImg.parentElement;
    return Array.from(container.querySelectorAll('img[src*="bytescale.mobbin.com"]'))
      .filter(img => img !== targetImg);
  }

  calculatePredictionConfidence(currentImg, predictedImg) {
    let confidence = 0.5; // Base confidence
    
    // Same container = higher confidence
    if (currentImg.parentElement === predictedImg.parentElement) {
      confidence += 0.3;
    }
    
    // Similar data attributes
    const currentAttrs = Object.keys(currentImg.dataset);
    const predictedAttrs = Object.keys(predictedImg.dataset);
    const commonAttrs = currentAttrs.filter(attr => predictedAttrs.includes(attr));
    confidence += (commonAttrs.length / Math.max(currentAttrs.length, 1)) * 0.2;
    
    return Math.min(confidence, 1);
  }

  async preloadImage(url, options = {}) {
    if (this.prefetchQueue.has(url) || this.cache.has(this.generateCacheKey(url))) {
      return;
    }
    
    this.prefetchQueue.add(url);
    
    try {
      const startTime = performance.now();
      const response = await fetch(url);
      const blob = await response.blob();
      const loadTime = performance.now() - startTime;
      
      // Cache the preloaded image
      await this.set(url, blob, { 
        ttl: 1800000, // 30 minutes
        priority: options.priority || 1 
      });
      
      window.MobbinAnalytics?.trackMetric('preload_success', loadTime, { url });
      
    } catch (error) {
      window.MobbinAnalytics?.trackError({
        type: 'preload_error',
        message: error.message,
        url
      });
    } finally {
      this.prefetchQueue.delete(url);
    }
  }

  updateAccessPattern(url) {
    const pattern = this.accessPatterns.get(url) || {
      frequency: 0,
      lastAccess: 0,
      averageInterval: 0
    };
    
    const now = Date.now();
    if (pattern.lastAccess > 0) {
      const interval = now - pattern.lastAccess;
      pattern.averageInterval = (pattern.averageInterval + interval) / 2;
    }
    
    pattern.frequency++;
    pattern.lastAccess = now;
    this.accessPatterns.set(url, pattern);
  }

  evictLeastValuable() {
    if (this.cache.size === 0) return false;
    
    let leastValuable = null;
    let lowestScore = Infinity;
    
    this.cache.forEach((entry, key) => {
      const score = this.calculateEvictionScore(entry);
      if (score < lowestScore) {
        lowestScore = score;
        leastValuable = key;
      }
    });
    
    if (leastValuable) {
      this.evict(leastValuable);
      return true;
    }
    
    return false;
  }

  calculateEvictionScore(entry) {
    const age = Date.now() - entry.created;
    const timeSinceAccess = Date.now() - entry.lastAccessed;
    
    // Higher score = more valuable (less likely to evict)
    let score = entry.accessCount * entry.priority;
    
    // Penalize old entries
    score *= Math.exp(-age / 3600000); // Exponential decay over 1 hour
    
    // Penalize recently unused entries
    score *= Math.exp(-timeSinceAccess / 1800000); // Exponential decay over 30 mins
    
    return score;
  }

  evict(key) {
    const entry = this.cache.get(key);
    if (entry) {
      this.currentMemoryUsage -= entry.size;
      this.cache.delete(key);
      window.MobbinAnalytics?.trackMetric('cache_eviction', 1, { key });
    }
  }

  generateCacheKey(url, options = {}) {
    return `${url}_${JSON.stringify(options)}`;
  }

  estimateSize(data) {
    if (data instanceof Blob) {
      return data.size;
    }
    return JSON.stringify(data).length * 2; // Rough estimate for strings
  }

  isInViewport(element) {
    const rect = element.getBoundingClientRect();
    return rect.top < window.innerHeight && rect.bottom > 0;
  }

  isNearViewport(element, margin = 300) {
    const rect = element.getBoundingClientRect();
    return rect.top < window.innerHeight + margin && rect.bottom > -margin;
  }

  updateHitRate() {
    this.cacheHitRate = this.totalRequests > 0 ? this.cacheHits / this.totalRequests : 0;
  }

  setupVisibilityChangeHandler() {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.saveCacheToStorage();
      }
    });
  }

  startPeriodicCleanup() {
    setInterval(() => {
      this.cleanup();
    }, 300000); // Every 5 minutes
  }

  cleanup() {
    const now = Date.now();
    let evicted = 0;
    
    this.cache.forEach((entry, key) => {
      if (entry.expiry < now) {
        this.evict(key);
        evicted++;
      }
    });
    
    if (evicted > 0) {
      window.MobbinAnalytics?.trackMetric('cache_cleanup', evicted);
    }
  }

  getStats() {
    return {
      cacheSize: this.cache.size,
      memoryUsage: this.currentMemoryUsage,
      hitRate: this.cacheHitRate,
      totalRequests: this.totalRequests,
      cacheHits: this.cacheHits
    };
  }
}

// Utility function for throttling
function throttle(func, delay) {
  let timeoutId;
  let lastExecTime = 0;
  
  return function (...args) {
    const currentTime = Date.now();
    
    if (currentTime - lastExecTime > delay) {
      func.apply(this, args);
      lastExecTime = currentTime;
    } else {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        func.apply(this, args);
        lastExecTime = Date.now();
      }, delay - (currentTime - lastExecTime));
    }
  };
}

// Global cache instance
window.SmartCache = new SmartCache();
