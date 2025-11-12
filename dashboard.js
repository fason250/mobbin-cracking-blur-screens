// Analytics Dashboard Controller
// Google-level data visualization and insights

class AnalyticsDashboard {
  constructor() {
    this.refreshInterval = null;
    this.animationFrames = new Map();
    this.lastUpdateTime = 0;
    
    this.init();
  }

  async init() {
    await this.loadData();
    this.setupAutoRefresh();
    this.setupAnimations();
  }

  async loadData() {
    try {
      // Show loading state
      document.getElementById('loading').style.display = 'block';
      document.getElementById('dashboard-content').style.display = 'none';
      document.getElementById('empty-state').style.display = 'none';

      // Get analytics data from storage
      const result = await chrome.storage.local.get([
        'mobbin_last_metrics',
        'mobbin_analytics_history',
        'mobbin_insights',
        'mobbin_system_health'
      ]);

      const hasData = result.mobbin_last_metrics || 
                     (result.mobbin_analytics_history && result.mobbin_analytics_history.length > 0);

      if (!hasData) {
        this.showEmptyState();
        return;
      }

      // Update dashboard with data
      await this.updateDashboard(result);
      
      // Hide loading and show dashboard
      document.getElementById('loading').style.display = 'none';
      document.getElementById('dashboard-content').style.display = 'block';

    } catch (error) {
      console.error('Failed to load analytics data:', error);
      this.showError('Failed to load analytics data');
    }
  }

  showEmptyState() {
    document.getElementById('loading').style.display = 'none';
    document.getElementById('dashboard-content').style.display = 'none';
    document.getElementById('empty-state').style.display = 'block';
  }

  showError(message) {
    document.getElementById('loading').innerHTML = `
      <div style="color: #f87171;">
        ❌ ${message}
        <br><br>
        <button class="refresh-btn" onclick="dashboard.loadData()">Try Again</button>
      </div>
    `;
  }

  async updateDashboard(data) {
    const metrics = data.mobbin_last_metrics || {};
    const history = data.mobbin_analytics_history || [];
    const insights = data.mobbin_insights || [];
    const health = data.mobbin_system_health || {};

    // Update main metrics
    this.updateMetrics(metrics, history);
    
    // Update insights
    this.updateInsights(insights);
    
    // Update system status
    this.updateSystemStatus(health);
    
    // Animate value changes
    this.animateValueChanges();
  }

  updateMetrics(metrics, history) {
    // Images Processed
    const totalImages = Object.values(metrics.sessionData || {})
      .reduce((sum, session) => sum + (session.imagesProcessed || 0), 0);
    
    this.animateValue('images-processed', totalImages);
    document.getElementById('images-change').textContent = 
      `+${totalImages} this session`;

    // Cache Performance
    const avgCacheHitRate = this.calculateAverageFromHistory(history, 'cacheHitRate');
    this.animateValue('cache-hit-rate', Math.round(avgCacheHitRate * 100) + '%');
    
    const cacheStatus = avgCacheHitRate > 0.8 ? 'Excellent' : 
                       avgCacheHitRate > 0.6 ? 'Good' : 'Needs Optimization';
    document.getElementById('cache-change').textContent = cacheStatus;
    document.getElementById('cache-change').className = 
      `metric-change ${avgCacheHitRate > 0.7 ? 'positive' : 'negative'}`;

    // System Health
    const avgHealthScore = Object.values(metrics.sessionData || {})
      .reduce((sum, session) => sum + (session.healthScore || 100), 0) / 
      Math.max(Object.keys(metrics.sessionData || {}).length, 1);
    
    this.animateValue('health-score', Math.round(avgHealthScore));
    const healthStatus = avgHealthScore > 90 ? 'Excellent' : 
                         avgHealthScore > 70 ? 'Good' : 'Needs Attention';
    document.getElementById('health-change').textContent = healthStatus;
    document.getElementById('health-change').className = 
      `metric-change ${avgHealthScore > 80 ? 'positive' : 'negative'}`;

    // Performance
    const avgProcessingTime = Object.values(metrics.sessionData || {})
      .reduce((sum, session) => sum + (session.avgProcessingTime || 0), 0) / 
      Math.max(Object.keys(metrics.sessionData || {}).length, 1);
    
    this.animateValue('avg-processing-time', Math.round(avgProcessingTime) + 'ms');
    const perfStatus = avgProcessingTime < 100 ? 'Excellent' : 
                       avgProcessingTime < 300 ? 'Good' : 'Slow';
    document.getElementById('performance-change').textContent = perfStatus;
    document.getElementById('performance-change').className = 
      `metric-change ${avgProcessingTime < 200 ? 'positive' : 'negative'}`;

    // Error Rate
    const totalErrors = Object.values(metrics.sessionData || {})
      .reduce((sum, session) => sum + (session.errors || 0), 0);
    const errorRate = totalImages > 0 ? (totalErrors / totalImages) * 100 : 0;
    
    this.animateValue('error-rate', errorRate.toFixed(1) + '%');
    const errorStatus = errorRate < 1 ? 'All systems operational' : 
                        errorRate < 5 ? 'Minor issues detected' : 'Needs attention';
    document.getElementById('error-change').textContent = errorStatus;
    document.getElementById('error-change').className = 
      `metric-change ${errorRate < 2 ? 'positive' : 'negative'}`;

    // Active Sessions
    const activeSessions = Object.keys(metrics.sessionData || {}).length;
    this.animateValue('active-sessions', activeSessions);
    document.getElementById('sessions-change').textContent = 
      activeSessions > 0 ? `${activeSessions} tab${activeSessions > 1 ? 's' : ''} active` : 'No active sessions';

    // Download Statistics
    this.updateDownloadStats();
  }

  updateInsights(insights) {
    const insightsList = document.getElementById('insights-list');
    
    if (!insights || insights.length === 0) {
      insightsList.innerHTML = `
        <div class="insight-item">
          <span class="insight-icon">✨</span>
          <div class="insight-content">
            <div class="insight-title">All Systems Optimal</div>
            <div class="insight-message">No issues detected. Your extension is running smoothly!</div>
          </div>
        </div>
      `;
      return;
    }

    insightsList.innerHTML = insights.map(insight => `
      <div class="insight-item severity-${insight.severity}">
        <span class="insight-icon">${this.getInsightIcon(insight.type, insight.severity)}</span>
        <div class="insight-content">
          <div class="insight-title">${this.formatInsightTitle(insight.type)}</div>
          <div class="insight-message">${insight.message}</div>
          ${insight.recommendations ? `
            <div class="insight-recommendations">
              ${insight.recommendations.map(rec => 
                `<span class="recommendation-tag">${rec}</span>`
              ).join('')}
            </div>
          ` : ''}
        </div>
      </div>
    `).join('');
  }

  updateSystemStatus(health) {
    const statusText = document.getElementById('status-text');
    
    if (!health.status) {
      statusText.textContent = 'MONITORING ACTIVE';
      return;
    }

    switch (health.status) {
      case 'healthy':
        statusText.textContent = 'ALL SYSTEMS HEALTHY';
        break;
      case 'warning':
        statusText.textContent = 'MINOR ISSUES DETECTED';
        break;
      case 'error':
        statusText.textContent = 'ATTENTION REQUIRED';
        break;
      default:
        statusText.textContent = 'MONITORING ACTIVE';
    }
  }

  animateValue(elementId, newValue) {
    const element = document.getElementById(elementId);
    if (!element) return;

    const currentValue = element.textContent;
    if (currentValue === newValue.toString()) return;

    // Cancel previous animation
    if (this.animationFrames.has(elementId)) {
      cancelAnimationFrame(this.animationFrames.get(elementId));
    }

    // Extract numeric value if present
    const currentNum = parseFloat(currentValue) || 0;
    const newNum = parseFloat(newValue) || 0;
    const suffix = newValue.toString().replace(/[\d\.\-]/g, '');

    if (isNaN(newNum)) {
      element.textContent = newValue;
      return;
    }

    const duration = 800;
    const startTime = performance.now();
    const startValue = currentNum;
    const valueChange = newNum - startValue;

    const animate = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Easing function
      const easeOutCubic = 1 - Math.pow(1 - progress, 3);
      const currentVal = startValue + (valueChange * easeOutCubic);
      
      element.textContent = Math.round(currentVal) + suffix;
      
      if (progress < 1) {
        this.animationFrames.set(elementId, requestAnimationFrame(animate));
      } else {
        this.animationFrames.delete(elementId);
      }
    };

    this.animationFrames.set(elementId, requestAnimationFrame(animate));
  }

  animateValueChanges() {
    // Add subtle scale animation to updated values
    document.querySelectorAll('.metric-value').forEach(element => {
      element.style.transform = 'scale(1.05)';
      element.style.transition = 'transform 0.3s ease';
      
      setTimeout(() => {
        element.style.transform = 'scale(1)';
      }, 300);
    });
  }

  calculateAverageFromHistory(history, field) {
    if (!history || history.length === 0) return 0;
    
    const values = history
      .map(entry => entry[field])
      .filter(val => typeof val === 'number' && !isNaN(val));
    
    return values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  }

  getInsightIcon(type, severity) {
    const icons = {
      'performance_warning': '⚠️',
      'error_rate_high': '🚨',
      'cache_optimization': '⚡',
      'memory_leak': '🧠',
      'network_issue': '🌐'
    };
    
    return icons[type] || (severity === 'high' ? '🔴' : severity === 'medium' ? '🟡' : '🟢');
  }

  formatInsightTitle(type) {
    const titles = {
      'performance_warning': 'Performance Warning',
      'error_rate_high': 'High Error Rate',
      'cache_optimization': 'Cache Optimization',
      'memory_leak': 'Memory Usage',
      'network_issue': 'Network Issue'
    };
    
    return titles[type] || 'System Insight';
  }

  setupAutoRefresh() {
    // Refresh every 30 seconds
    this.refreshInterval = setInterval(() => {
      this.loadData();
    }, 30000);
  }

  setupAnimations() {
    // Add entrance animations
    const cards = document.querySelectorAll('.card');
    cards.forEach((card, index) => {
      card.style.opacity = '0';
      card.style.transform = 'translateY(20px)';
      card.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
      
      setTimeout(() => {
        card.style.opacity = '1';
        card.style.transform = 'translateY(0)';
      }, index * 100);
    });
  }

  async updateDownloadStats() {
    try {
      // Get download statistics from download manager
      let downloadStats = { totalDownloads: 0, downloadsToday: 0 };
      
      if (typeof window !== 'undefined' && window.getDownloadStats) {
        downloadStats = window.getDownloadStats();
      } else {
        // Fallback: get from storage
        const result = await chrome.storage.local.get(['mobbin_download_history']);
        const history = result.mobbin_download_history || [];
        
        downloadStats.totalDownloads = history.length;
        downloadStats.downloadsToday = history.filter(d => 
          new Date(d.timestamp).toDateString() === new Date().toDateString()
        ).length;
      }

      // Update total downloads
      this.animateValue('total-downloads', downloadStats.totalDownloads);
      const downloadStatus = downloadStats.totalDownloads > 0 ? 
        `${downloadStats.totalDownloads} screens saved` : 'Ready to download';
      document.getElementById('downloads-change').textContent = downloadStatus;

      // Update today's downloads
      this.animateValue('downloads-today', downloadStats.downloadsToday);
      document.getElementById('downloads-today-change').textContent = 
        `+${downloadStats.downloadsToday} since midnight`;
        
    } catch (error) {
      console.warn('Failed to update download stats:', error);
    }
  }

  destroy() {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
    
    this.animationFrames.forEach(frameId => {
      cancelAnimationFrame(frameId);
    });
    this.animationFrames.clear();
  }
}

// Global refresh function
async function refreshData() {
  if (window.dashboard) {
    await window.dashboard.loadData();
  }
}

// Initialize dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.dashboard = new AnalyticsDashboard();
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  if (window.dashboard) {
    window.dashboard.destroy();
  }
});
