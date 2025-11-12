// Background Service Worker - Google-level Architecture
// Handles analytics collection, performance monitoring, and advanced features

class BackgroundService {
  constructor() {
    this.analyticsBuffer = [];
    this.performanceMetrics = new Map();
    this.userSessions = new Map();
    this.featureFlags = new Map();
    
    this.init();
  }

  init() {
    this.setupMessageHandlers();
    this.setupAnalyticsCollection();
    this.setupPerformanceMonitoring();
    this.loadFeatureFlags();
    this.startHealthChecks();
  }

  setupMessageHandlers() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      switch (message.type) {
        case 'mobbin_analytics':
          this.handleAnalyticsMessage(message, sender);
          break;
        case 'get_feature_flags':
          sendResponse({ flags: Object.fromEntries(this.featureFlags) });
          break;
        case 'get_performance_data':
          sendResponse({ 
            metrics: Object.fromEntries(this.performanceMetrics),
            sessions: Object.fromEntries(this.userSessions)
          });
          break;
        case 'trigger_cache_optimization':
          this.optimizeCache();
          sendResponse({ status: 'optimization_started' });
          break;
        default:
          break;
      }
      return true; // Keep message channel open for async responses
    });
  }

  handleAnalyticsMessage(message, sender) {
    const analyticsEvent = {
      ...message,
      tabId: sender.tab?.id,
      url: sender.tab?.url,
      timestamp: Date.now(),
      userAgent: sender.tab?.userAgent
    };

    this.analyticsBuffer.push(analyticsEvent);
    this.updateSessionData(sender.tab?.id, analyticsEvent);

    // Batch process analytics every 50 events or 30 seconds
    if (this.analyticsBuffer.length >= 50) {
      this.processAnalyticsBatch();
    }
  }

  updateSessionData(tabId, event) {
    if (!tabId) return;

    if (!this.userSessions.has(tabId)) {
      this.userSessions.set(tabId, {
        startTime: Date.now(),
        events: [],
        metrics: {
          imagesProcessed: 0,
          errorsEncountered: 0,
          averageProcessingTime: 0,
          cacheHitRate: 0
        }
      });
    }

    const session = this.userSessions.get(tabId);
    session.events.push(event);

    // Update session metrics
    if (event.event === 'analytics_report' && event.data) {
      const data = event.data;
      session.metrics = {
        imagesProcessed: data.metrics?.imagesProcessed || 0,
        errorsEncountered: data.metrics?.errorEvents?.length || 0,
        averageProcessingTime: data.performance?.averageImageProcessingTime || 0,
        cacheHitRate: data.performance?.cacheHitRate || 0
      };
    }
  }

  async processAnalyticsBatch() {
    const batch = [...this.analyticsBuffer];
    this.analyticsBuffer = [];

    try {
      // Aggregate metrics
      const aggregatedMetrics = this.aggregateMetrics(batch);
      
      // Store in local storage for dashboard
      await this.storeMetrics(aggregatedMetrics);
      
      // Generate insights
      const insights = this.generateInsights(aggregatedMetrics);
      
      // Store insights
      await this.storeInsights(insights);
      
      console.log('📊 Analytics batch processed:', {
        events: batch.length,
        insights: insights.length,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('Failed to process analytics batch:', error);
      // Put events back in buffer for retry
      this.analyticsBuffer.unshift(...batch);
    }
  }

  aggregateMetrics(events) {
    const metrics = {
      totalEvents: events.length,
      errorEvents: 0,
      performanceEvents: 0,
      cacheEvents: 0,
      userInteractions: 0,
      sessionData: {},
      timeRange: {
        start: Math.min(...events.map(e => e.timestamp)),
        end: Math.max(...events.map(e => e.timestamp))
      }
    };

    events.forEach(event => {
      switch (event.event) {
        case 'critical_error':
          metrics.errorEvents++;
          break;
        case 'cache_hit':
        case 'cache_miss':
        case 'cache_eviction':
          metrics.cacheEvents++;
          break;
        case 'analytics_report':
          metrics.performanceEvents++;
          if (event.data) {
            // Aggregate session data
            const tabId = event.tabId || 'unknown';
            if (!metrics.sessionData[tabId]) {
              metrics.sessionData[tabId] = {
                imagesProcessed: 0,
                errors: 0,
                avgProcessingTime: 0,
                healthScore: 0
              };
            }
            
            const session = metrics.sessionData[tabId];
            session.imagesProcessed += event.data.metrics?.imagesProcessed || 0;
            session.errors += event.data.metrics?.errorEvents?.length || 0;
            session.avgProcessingTime = event.data.performance?.averageImageProcessingTime || 0;
            session.healthScore = event.data.health || 0;
          }
          break;
        default:
          metrics.userInteractions++;
      }
    });

    return metrics;
  }

  generateInsights(metrics) {
    const insights = [];

    // Performance insights
    if (metrics.performanceEvents > 0) {
      const avgHealthScore = Object.values(metrics.sessionData)
        .reduce((sum, session) => sum + session.healthScore, 0) / 
        Object.keys(metrics.sessionData).length;

      if (avgHealthScore < 70) {
        insights.push({
          type: 'performance_warning',
          severity: 'medium',
          message: `Average health score is ${avgHealthScore.toFixed(1)}. Consider optimizing performance.`,
          actionable: true,
          recommendations: [
            'Enable smart caching',
            'Reduce concurrent image processing',
            'Clear extension data and restart'
          ]
        });
      }
    }

    // Error rate insights
    const totalOperations = Object.values(metrics.sessionData)
      .reduce((sum, session) => sum + session.imagesProcessed, 0);
    const totalErrors = Object.values(metrics.sessionData)
      .reduce((sum, session) => sum + session.errors, 0);
    
    if (totalOperations > 0) {
      const errorRate = totalErrors / totalOperations;
      if (errorRate > 0.05) { // 5% error rate threshold
        insights.push({
          type: 'error_rate_high',
          severity: 'high',
          message: `Error rate is ${(errorRate * 100).toFixed(1)}%. This may impact user experience.`,
          actionable: true,
          recommendations: [
            'Check network connectivity',
            'Verify Mobbin website changes',
            'Update extension to latest version'
          ]
        });
      }
    }

    // Cache efficiency insights
    if (metrics.cacheEvents > 50) {
      insights.push({
        type: 'cache_optimization',
        severity: 'low',
        message: 'Smart cache is actively working. Consider increasing cache size for better performance.',
        actionable: true,
        recommendations: [
          'Increase memory limit for cache',
          'Enable predictive preloading',
          'Clear old cache entries'
        ]
      });
    }

    return insights;
  }

  async storeMetrics(metrics) {
    try {
      const existing = await chrome.storage.local.get(['mobbin_analytics_history']);
      const history = existing.mobbin_analytics_history || [];
      
      history.push({
        ...metrics,
        timestamp: Date.now()
      });

      // Keep only last 100 entries
      if (history.length > 100) {
        history.splice(0, history.length - 100);
      }

      await chrome.storage.local.set({
        'mobbin_analytics_history': history,
        'mobbin_last_metrics': metrics
      });

    } catch (error) {
      console.error('Failed to store metrics:', error);
    }
  }

  async storeInsights(insights) {
    try {
      await chrome.storage.local.set({
        'mobbin_insights': insights,
        'mobbin_insights_timestamp': Date.now()
      });
    } catch (error) {
      console.error('Failed to store insights:', error);
    }
  }

  setupAnalyticsCollection() {
    // Process analytics buffer every 30 seconds
    setInterval(() => {
      if (this.analyticsBuffer.length > 0) {
        this.processAnalyticsBatch();
      }
    }, 30000);
  }

  setupPerformanceMonitoring() {
    // Monitor extension performance
    setInterval(async () => {
      try {
        // Get memory usage
        if (chrome.system && chrome.system.memory) {
          const memInfo = await chrome.system.memory.getInfo();
          this.performanceMetrics.set('system_memory', {
            available: memInfo.availableCapacity,
            total: memInfo.capacity,
            timestamp: Date.now()
          });
        }

        // Monitor active tabs
        const tabs = await chrome.tabs.query({ url: '*://*.mobbin.com/*' });
        this.performanceMetrics.set('active_tabs', {
          count: tabs.length,
          timestamp: Date.now()
        });

      } catch (error) {
        console.error('Performance monitoring error:', error);
      }
    }, 60000); // Every minute
  }

  async loadFeatureFlags() {
    try {
      const result = await chrome.storage.local.get(['mobbin_feature_flags']);
      const flags = result.mobbin_feature_flags || {};
      
      // Default feature flags
      const defaultFlags = {
        smart_caching: true,
        predictive_preloading: true,
        advanced_analytics: true,
        performance_monitoring: true,
        auto_optimization: false,
        experimental_ml_features: false
      };

      // Merge with stored flags
      Object.entries({ ...defaultFlags, ...flags }).forEach(([key, value]) => {
        this.featureFlags.set(key, value);
      });

    } catch (error) {
      console.error('Failed to load feature flags:', error);
    }
  }

  async optimizeCache() {
    console.log('🚀 Starting cache optimization...');
    
    try {
      // Get all tabs with Mobbin content
      const tabs = await chrome.tabs.query({ url: '*://*.mobbin.com/*' });
      
      for (const tab of tabs) {
        // Inject cache optimization script
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => {
            if (window.SmartCache) {
              window.SmartCache.cleanup();
              console.log('✨ Cache optimized for tab');
            }
          }
        });
      }

      console.log(`✅ Cache optimization completed for ${tabs.length} tabs`);
      
    } catch (error) {
      console.error('Cache optimization failed:', error);
    }
  }

  startHealthChecks() {
    // Run health checks every 5 minutes
    setInterval(async () => {
      await this.performHealthCheck();
    }, 300000);
    
    // Initial health check
    setTimeout(() => this.performHealthCheck(), 5000);
  }

  async performHealthCheck() {
    const health = {
      timestamp: Date.now(),
      status: 'healthy',
      issues: [],
      metrics: {
        activeSessions: this.userSessions.size,
        analyticsBufferSize: this.analyticsBuffer.length,
        featureFlagsLoaded: this.featureFlags.size > 0
      }
    };

    // Check for issues
    if (this.analyticsBuffer.length > 200) {
      health.issues.push('Analytics buffer is growing too large');
      health.status = 'warning';
    }

    if (this.userSessions.size > 50) {
      health.issues.push('Too many active sessions');
      health.status = 'warning';
    }

    // Store health status
    try {
      await chrome.storage.local.set({
        'mobbin_system_health': health
      });
    } catch (error) {
      console.error('Failed to store health status:', error);
    }

    if (health.status !== 'healthy') {
      console.warn('🔥 System health check:', health);
    }
  }
}

// Initialize background service
const backgroundService = new BackgroundService();

// Handle extension lifecycle
chrome.runtime.onInstalled.addListener((details) => {
  console.log('🚀 Mobbin Unblur PRO - Background service started');
  
  if (details.reason === 'install') {
    // Set up initial data
    chrome.storage.local.set({
      'mobbin_install_date': Date.now(),
      'mobbin_version': chrome.runtime.getManifest().version
    });
  }
});

// Clean up on tab close
chrome.tabs.onRemoved.addListener((tabId) => {
  backgroundService.userSessions.delete(tabId);
});
