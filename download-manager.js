// Advanced Download Manager for Mobbin Screens
// Google-level local storage and batch download system

class MobbinDownloadManager {
  constructor() {
    this.downloads = new Map();
    this.downloadQueue = [];
    this.isDownloading = false;
    this.downloadHistory = [];
    this.maxConcurrentDownloads = 3;
    this.downloadFolder = 'mobbin-screens';
    
    this.init();
  }

  init() {
    this.loadDownloadHistory();
    this.setupUI();
    this.setupImageObserver();
    this.loadDownloadPreferences();
  }

  async loadDownloadHistory() {
    try {
      const result = await chrome.storage.local.get(['mobbin_download_history']);
      this.downloadHistory = result.mobbin_download_history || [];
    } catch (error) {
      console.error('Failed to load download history:', error);
    }
  }

  async saveDownloadHistory() {
    try {
      await chrome.storage.local.set({
        'mobbin_download_history': this.downloadHistory.slice(-500) // Keep last 500 downloads
      });
    } catch (error) {
      console.error('Failed to save download history:', error);
    }
  }

  setupUI() {
    // Add download buttons to images
    this.addDownloadButtons();
    
    // Add floating download panel
    this.createFloatingPanel();
    
    // Add keyboard shortcuts
    this.setupKeyboardShortcuts();
  }

  addDownloadButtons() {
    const style = document.createElement('style');
    style.textContent = `
      .mobbin-download-btn {
        position: absolute;
        top: 8px;
        right: 8px;
        background: rgba(0, 0, 0, 0.8);
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 8px;
        padding: 6px 10px;
        color: #fff;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        opacity: 0;
        transition: all 0.3s ease;
        backdrop-filter: blur(10px);
        z-index: 9999;
      }
      
      .mobbin-download-btn:hover {
        background: rgba(74, 222, 128, 0.8);
        border-color: rgba(74, 222, 128, 0.5);
        transform: translateY(-1px);
      }
      
      .mobbin-image-container {
        position: relative;
      }
      
      .mobbin-image-container:hover .mobbin-download-btn {
        opacity: 1;
      }
      
      .mobbin-download-btn.downloading {
        background: rgba(251, 191, 36, 0.8);
        border-color: rgba(251, 191, 36, 0.5);
      }
      
      .mobbin-download-btn.completed {
        background: rgba(74, 222, 128, 0.8);
        border-color: rgba(74, 222, 128, 0.5);
      }
    `;
    document.head.appendChild(style);
  }

  createFloatingPanel() {
    const panel = document.createElement('div');
    panel.id = 'mobbin-download-panel';
    panel.innerHTML = `
      <div style="
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: rgba(0, 0, 0, 0.9);
        border: 1px solid rgba(255, 255, 255, 0.2);
        border-radius: 16px;
        padding: 16px;
        backdrop-filter: blur(20px);
        z-index: 999999;
        font-family: -apple-system, system-ui;
        color: #fff;
        min-width: 280px;
        display: none;
      ">
        <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px;">
          <span style="font-size: 16px;">📥</span>
          <span style="font-weight: 600;">Download Manager</span>
          <button id="close-download-panel" style="
            margin-left: auto;
            background: none;
            border: none;
            color: #fff;
            cursor: pointer;
            font-size: 18px;
          ">×</button>
        </div>
        
        <div style="margin-bottom: 12px;">
          <div style="font-size: 12px; color: rgba(255, 255, 255, 0.7); margin-bottom: 4px;">
            Screens on page: <span id="screens-count">0</span>
          </div>
          <div style="font-size: 12px; color: rgba(255, 255, 255, 0.7);">
            Downloaded: <span id="downloaded-count">0</span>
          </div>
        </div>
        
        <div style="display: flex; gap: 8px; margin-bottom: 12px;">
          <button id="download-visible" style="
            flex: 1;
            background: rgba(74, 222, 128, 0.2);
            border: 1px solid rgba(74, 222, 128, 0.3);
            color: #4ade80;
            padding: 8px;
            border-radius: 8px;
            cursor: pointer;
            font-size: 12px;
            font-weight: 600;
          ">Download Visible</button>
          
          <button id="download-all" style="
            flex: 1;
            background: rgba(59, 130, 246, 0.2);
            border: 1px solid rgba(59, 130, 246, 0.3);
            color: #3b82f6;
            padding: 8px;
            border-radius: 8px;
            cursor: pointer;
            font-size: 12px;
            font-weight: 600;
          ">Download All</button>
        </div>
        
        <div id="download-progress" style="display: none;">
          <div style="background: rgba(255, 255, 255, 0.1); border-radius: 4px; overflow: hidden; margin-bottom: 8px;">
            <div id="progress-bar" style="
              background: linear-gradient(90deg, #4ade80, #22d3ee);
              height: 4px;
              width: 0%;
              transition: width 0.3s ease;
            "></div>
          </div>
          <div style="font-size: 11px; color: rgba(255, 255, 255, 0.7);">
            <span id="progress-text">Downloading...</span>
          </div>
        </div>
        
        <div style="font-size: 10px; color: rgba(255, 255, 255, 0.5); text-align: center;">
          Press 'D' to toggle panel | 'Shift+D' to download all
        </div>
      </div>
    `;
    
    document.body.appendChild(panel);
    this.setupPanelEvents();
  }

  setupPanelEvents() {
    document.getElementById('close-download-panel').addEventListener('click', () => {
      this.hideDownloadPanel();
    });

    document.getElementById('download-visible').addEventListener('click', () => {
      this.downloadVisibleImages();
    });

    document.getElementById('download-all').addEventListener('click', () => {
      this.downloadAllImages();
    });
  }

  setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      // 'D' to toggle download panel
      if (e.key.toLowerCase() === 'd' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
        if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
          e.preventDefault();
          this.toggleDownloadPanel();
        }
      }
      
      // 'Shift+D' to download all visible images
      if (e.key.toLowerCase() === 'd' && e.shiftKey) {
        e.preventDefault();
        this.downloadVisibleImages();
      }
      
      // 'Ctrl+Shift+D' to download everything
      if (e.key.toLowerCase() === 'd' && e.ctrlKey && e.shiftKey) {
        e.preventDefault();
        this.downloadAllImages();
      }
    });
  }

  setupImageObserver() {
    // Observer for new images
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === 1) {
            this.processNewImages(node);
          }
        });
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    // Initial processing
    this.processExistingImages();
  }

  processExistingImages() {
    const images = document.querySelectorAll('img[src*="bytescale.mobbin.com"]');
    images.forEach(img => this.addDownloadButtonToImage(img));
    this.updatePanelStats();
  }

  processNewImages(container) {
    const images = container.querySelectorAll?.('img[src*="bytescale.mobbin.com"]') || 
                   (container.tagName === 'IMG' && container.src?.includes('bytescale.mobbin.com') ? [container] : []);
    
    images.forEach(img => this.addDownloadButtonToImage(img));
    this.updatePanelStats();
  }

  addDownloadButtonToImage(img) {
    if (img.parentElement.querySelector('.mobbin-download-btn')) return;
    
    // Make parent container relative
    if (!img.parentElement.classList.contains('mobbin-image-container')) {
      img.parentElement.classList.add('mobbin-image-container');
      img.parentElement.style.position = 'relative';
    }

    const downloadBtn = document.createElement('button');
    downloadBtn.className = 'mobbin-download-btn';
    downloadBtn.textContent = '📥 Download';
    downloadBtn.title = 'Download this screen (Click or press D)';
    
    downloadBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.downloadImage(img, downloadBtn);
    });

    img.parentElement.appendChild(downloadBtn);
  }

  async downloadImage(img, btn = null) {
    if (!img.src || !img.src.includes('bytescale.mobbin.com')) return;

    const imageId = this.generateImageId(img.src);
    
    if (this.downloads.has(imageId)) {
      console.log('Image already downloading or downloaded');
      return;
    }

    if (btn) {
      btn.textContent = '⏳ Downloading...';
      btn.classList.add('downloading');
    }

    try {
      // Get unblurred URL
      const unblurredUrl = this.getUnblurredUrl(img.src);
      
      // Check cache first
      let imageBlob = null;
      if (window.SmartCache) {
        imageBlob = await window.SmartCache.get(img.src);
      }

      // Download if not cached
      if (!imageBlob) {
        const response = await fetch(unblurredUrl);
        if (!response.ok) throw new Error(`Download failed: ${response.status}`);
        imageBlob = await response.blob();
        
        // Cache for future use
        if (window.SmartCache) {
          await window.SmartCache.set(img.src, imageBlob);
        }
      }

      // Generate filename
      const filename = this.generateFilename(img, imageId);
      
      // Download file
      await this.saveFile(imageBlob, filename);
      
      // Update UI
      if (btn) {
        btn.textContent = '✅ Downloaded';
        btn.classList.remove('downloading');
        btn.classList.add('completed');
      }

      // Track download
      this.trackDownload(imageId, filename, img.src);
      
      // Analytics
      if (window.MobbinAnalytics) {
        window.MobbinAnalytics.trackUserInteraction('download_image', 'single', {
          filename,
          imageUrl: img.src
        });
      }

      console.log(`✅ Downloaded: ${filename}`);

    } catch (error) {
      console.error('Download failed:', error);
      
      if (btn) {
        btn.textContent = '❌ Failed';
        setTimeout(() => {
          btn.textContent = '📥 Download';
          btn.classList.remove('downloading');
        }, 2000);
      }

      // Track error
      if (window.MobbinAnalytics) {
        window.MobbinAnalytics.trackError({
          type: 'download_error',
          message: error.message,
          imageUrl: img.src
        });
      }
    } finally {
      this.downloads.delete(imageId);
      this.updatePanelStats();
    }
  }

  async downloadVisibleImages() {
    const visibleImages = this.getVisibleImages();
    if (visibleImages.length === 0) {
      this.showToast('No visible Mobbin screens found');
      return;
    }

    this.showDownloadProgress();
    await this.batchDownload(visibleImages, 'visible');
  }

  async downloadAllImages() {
    const allImages = document.querySelectorAll('img[src*="bytescale.mobbin.com"]');
    if (allImages.length === 0) {
      this.showToast('No Mobbin screens found on page');
      return;
    }

    const confirmed = confirm(`Download all ${allImages.length} Mobbin screens?`);
    if (!confirmed) return;

    this.showDownloadProgress();
    await this.batchDownload(Array.from(allImages), 'all');
  }

  async batchDownload(images, type) {
    const total = images.length;
    let completed = 0;
    let failed = 0;

    this.updateProgress(0, total, 'Starting batch download...');

    // Process in batches to avoid overwhelming the system
    for (let i = 0; i < images.length; i += this.maxConcurrentDownloads) {
      const batch = images.slice(i, i + this.maxConcurrentDownloads);
      
      const promises = batch.map(async (img) => {
        try {
          await this.downloadImage(img);
          completed++;
        } catch (error) {
          failed++;
          console.error('Batch download error:', error);
        }
        
        this.updateProgress(completed + failed, total, 
          `Downloaded: ${completed}, Failed: ${failed}`);
      });

      await Promise.all(promises);
      
      // Small delay between batches
      if (i + this.maxConcurrentDownloads < images.length) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    // Final update
    this.updateProgress(total, total, 
      `Completed! Downloaded: ${completed}, Failed: ${failed}`);

    // Analytics
    if (window.MobbinAnalytics) {
      window.MobbinAnalytics.trackUserInteraction('batch_download', type, {
        total,
        completed,
        failed
      });
    }

    setTimeout(() => {
      this.hideDownloadProgress();
      this.showToast(`Download complete! ${completed} screens saved`);
    }, 2000);
  }

  getVisibleImages() {
    const images = document.querySelectorAll('img[src*="bytescale.mobbin.com"]');
    return Array.from(images).filter(img => this.isElementVisible(img));
  }

  isElementVisible(element) {
    const rect = element.getBoundingClientRect();
    return rect.top < window.innerHeight && rect.bottom > 0 && 
           rect.left < window.innerWidth && rect.right > 0;
  }

  getUnblurredUrl(originalUrl) {
    // Use the same logic as unblur.js
    const base = originalUrl.split('?')[0];
    const watermarkId = '94cdc612-6b0c-4ad7-b99c-500f420f8b98';
    const params = `f=webp&w=3840&q=85&fit=shrink-cover&extend-bottom=120&image=%2Fmobbin.com%2Fprod%2Fwatermark%2F1.0%2F${watermarkId}%2F3840&gravity=bottom&v=1.0`;
    return `${base}?${params}`;
  }

  generateImageId(url) {
    // Create unique ID from URL
    return btoa(url).replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
  }

  generateFilename(img, imageId) {
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:]/g, '-');
    
    // Try to get meaningful name from page context
    let contextName = '';
    
    // Try to find app name or screen title
    const titleElement = img.closest('[data-testid]') || 
                        img.closest('article') || 
                        img.closest('section');
    
    if (titleElement) {
      const textContent = titleElement.textContent || '';
      const match = textContent.match(/[\w\s-]{3,30}/);
      if (match) {
        contextName = match[0].trim().replace(/\s+/g, '-').toLowerCase();
      }
    }
    
    // Fallback to page title
    if (!contextName) {
      contextName = document.title.replace(/[^a-zA-Z0-9\s-]/g, '').replace(/\s+/g, '-').toLowerCase();
    }
    
    return `mobbin-${contextName}-${timestamp}-${imageId}.webp`;
  }

  async saveFile(blob, filename) {
    // Create download link
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    
    // Cleanup
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  trackDownload(imageId, filename, originalUrl) {
    const download = {
      id: imageId,
      filename,
      originalUrl,
      timestamp: Date.now(),
      source: window.location.href
    };

    this.downloadHistory.push(download);
    this.saveDownloadHistory();
  }

  // UI Helper Methods
  toggleDownloadPanel() {
    const panel = document.getElementById('mobbin-download-panel').firstElementChild;
    const isVisible = panel.style.display !== 'none';
    
    if (isVisible) {
      this.hideDownloadPanel();
    } else {
      this.showDownloadPanel();
    }
  }

  showDownloadPanel() {
    const panel = document.getElementById('mobbin-download-panel').firstElementChild;
    panel.style.display = 'block';
    this.updatePanelStats();
  }

  hideDownloadPanel() {
    const panel = document.getElementById('mobbin-download-panel').firstElementChild;
    panel.style.display = 'none';
  }

  showDownloadProgress() {
    document.getElementById('download-progress').style.display = 'block';
    this.showDownloadPanel();
  }

  hideDownloadProgress() {
    document.getElementById('download-progress').style.display = 'none';
  }

  updateProgress(current, total, text) {
    const percentage = total > 0 ? (current / total) * 100 : 0;
    document.getElementById('progress-bar').style.width = percentage + '%';
    document.getElementById('progress-text').textContent = text;
  }

  updatePanelStats() {
    const allImages = document.querySelectorAll('img[src*="bytescale.mobbin.com"]');
    const downloadedImages = document.querySelectorAll('.mobbin-download-btn.completed');
    
    document.getElementById('screens-count').textContent = allImages.length;
    document.getElementById('downloaded-count').textContent = downloadedImages.length;
  }

  showToast(message) {
    const toast = document.createElement('div');
    toast.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: rgba(0, 0, 0, 0.9);
      color: #fff;
      padding: 12px 16px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      backdrop-filter: blur(10px);
      z-index: 999999;
      font-family: -apple-system, system-ui;
      font-size: 14px;
      font-weight: 600;
    `;
    toast.textContent = message;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
      toast.remove();
    }, 3000);
  }

  async loadDownloadPreferences() {
    try {
      const result = await chrome.storage.local.get(['mobbin_download_prefs']);
      const prefs = result.mobbin_download_prefs || {};
      
      this.maxConcurrentDownloads = prefs.maxConcurrentDownloads || 3;
      this.downloadFolder = prefs.downloadFolder || 'mobbin-screens';
    } catch (error) {
      console.error('Failed to load download preferences:', error);
    }
  }

  // Get download statistics
  getDownloadStats() {
    return {
      totalDownloads: this.downloadHistory.length,
      downloadsToday: this.downloadHistory.filter(d => 
        new Date(d.timestamp).toDateString() === new Date().toDateString()
      ).length,
      activeDownloads: this.downloads.size,
      queueLength: this.downloadQueue.length
    };
  }
}

// Initialize download manager
window.MobbinDownloadManager = new MobbinDownloadManager();

// Expose for dashboard integration
window.getDownloadStats = () => window.MobbinDownloadManager.getDownloadStats();
