// Check if licensed and show Pro badge
chrome.storage.local.get(["mobbin_unblur_license"], (data) => {
  const lic = data.mobbin_unblur_license || {};
  if (lic.licensed) {
    document.getElementById("pro-badge").style.display = "inline-block";
    document
      .querySelectorAll(".trial-text")
      .forEach((el) => (el.style.display = "none"));
    document
      .querySelectorAll(".pro-text")
      .forEach((el) => (el.style.display = "block"));
  }
});

document.getElementById("unblur-mobbin").addEventListener("click", () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    // Trigger unblur and then reload
    chrome.scripting.executeScript(
      {
        target: { tabId: tabs[0].id },
        func: () => {
          document.dispatchEvent(new CustomEvent("MobbinUnblur_AutoRun"));
        },
      },
      () => {
        // After unblur trigger, reload the page
        setTimeout(() => {
          chrome.tabs.reload(tabs[0].id);
        }, 300);
      }
    );
  });
});

document.getElementById("download-visible").addEventListener("click", () => {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    chrome.scripting.executeScript({
      target: { tabId: tabs[0].id },
      func: () => {
        if (window.MobbinDownloadManager) {
          window.MobbinDownloadManager.downloadVisibleImages();
        } else {
          alert('Download manager not available. Please refresh the page.');
        }
      }
    });
  });
});

document.getElementById("open-dashboard").addEventListener("click", () => {
  chrome.tabs.create({ 
    url: chrome.runtime.getURL('dashboard.html'),
    active: true 
  });
});
