// Mobbin Unblur PRO v6.5.2 - Simplified activation dialog
(function () {
  "use strict";

  const VALID_LICENSE_KEYS = [
    "9D20-A8D0-1F90-8E55",
    "0924-CE41-00C8-8639",
    "F87B-9843-B704-FDBF",
    "796E-1FE1-EC03-50F4",
    "9322-BF1B-9119-D1E0",
  ];
  const WATERMARK_ID = "94cdc612-6b0c-4ad7-b99c-500f420f8b98";
  const IMAGE_LIMIT = 50;
  const GUMROAD_URL = "https://graphio.gumroad.com/l/mobbin_Unlocker";

  let dialogShownInSession = false;

  function sha1(str) {
    try {
      const enc = new TextEncoder().encode(str);
      return crypto.subtle.digest("SHA-1", enc).then((b) =>
        Array.from(new Uint8Array(b))
          .map((x) => x.toString(16).padStart(2, "0"))
          .join("")
      );
    } catch (e) {
      return Promise.resolve(str);
    }
  }

  function toast(msg) {
    const el = document.createElement("div");
    el.style.cssText =
      "position:fixed;top:24px;right:24px;background:rgba(0,0,0,.9);color:#fff;padding:14px 18px;border-radius:12px;border:1px solid rgba(255,255,255,.15);backdrop-filter:blur(18px);z-index:999999;font:600 13px/1.4 system-ui";
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  async function getLicenseData() {
    const data = await chrome.storage.local.get(["mobbin_unblur_license"]);
    const lic = data.mobbin_unblur_license || {};
    lic.processedIds = Array.isArray(lic.processedIds) ? lic.processedIds : [];
    return lic;
  }

  async function saveLicenseData(lic) {
    await chrome.storage.local.set({ mobbin_unblur_license: lic });
  }

  async function canProcessImage(src) {
    const lic = await getLicenseData();
    if (lic.licensed) return { ok: true, lic };
    const id = await sha1(src);
    if (lic.processedIds.includes(id)) return { ok: true, lic };
    if (lic.processedIds.length >= IMAGE_LIMIT) {
      if (!dialogShownInSession) {
        showLicenseDialog();
        dialogShownInSession = true;
      }
      return { ok: false, lic };
    }
    lic.processedIds.push(id);
    await saveLicenseData(lic);
    return { ok: true, lic };
  }

  function showLicenseDialog() {
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div style="position:fixed;inset:0;background:rgba(0,0,0,.88);backdrop-filter:blur(14px);display:flex;align-items:center;justify-content:center;z-index:999999;font-family:-apple-system,Segoe UI,Inter,Arial">
        <div style="background:rgba(10,10,10,.96);border:1px solid rgba(255,255,255,.12);padding:44px;border-radius:24px;box-shadow:0 28px 90px rgba(0,0,0,.9);max-width:540px;width:94%">

          <div style="text-align:center;margin-bottom:24px">
            <div style="font-size:48px;margin-bottom:12px">❤️</div>
            <h1 style="margin:0 0 12px 0;color:#fff;font:800 28px/1.2 system-ui">Loved your first 50 screens?</h1>
            <h2 style="margin:0;color:rgba(255,255,255,.85);font:700 20px/1.3 system-ui">Unlock unlimited screens</h2>
          </div>

          <div style="margin:20px 0">
            <input id="mobbin-key" placeholder="XXXX-XXXX-XXXX-XXXX" maxlength="19" style="width:100%;padding:16px;border-radius:14px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.18);color:#fff;font:700 16px monospace;text-align:center;letter-spacing:2.5px;box-shadow:inset 0 2px 8px rgba(0,0,0,.4)" />
            <div id="mobbin-err" style="display:none;color:#ff5555;font:700 13px system-ui;margin:12px 0;padding:10px;background:rgba(255,85,85,.1);border-radius:8px;border-left:3px solid #ff5555"></div>
          </div>

          <button id="mobbin-activate" style="width:100%;padding:16px;border-radius:14px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.12);color:#fff;font:800 15px system-ui;cursor:pointer;margin-bottom:14px;transition:all .3s ease">Activate License</button>

          <button id="mobbin-get-key" style="width:100%;padding:16px;border-radius:14px;border:1px solid rgba(74,222,128,.3);background:rgba(74,222,128,.15);color:#4ade80;font:800 15px system-ui;cursor:pointer;margin-bottom:20px;transition:all .3s ease">Get Your Key Here →</button>

          <div style="padding:14px;background:rgba(255,255,255,.04);border-radius:12px;border:1px solid rgba(255,255,255,.08);text-align:center">
            <div style="color:rgba(255,255,255,.75);font:600 12px system-ui">Buy now and get <strong style="color:#fff">future updates at priority</strong></div>
          </div>

        </div>
      </div>`;
    document.body.appendChild(wrap);
    const input = wrap.querySelector("#mobbin-key");
    const btn = wrap.querySelector("#mobbin-activate");
    const getKeyBtn = wrap.querySelector("#mobbin-get-key");
    const err = wrap.querySelector("#mobbin-err");

    input.addEventListener("input", (e) => {
      let v = e.target.value.replace(/[^A-F0-9]/gi, "").toUpperCase();
      if (v.length > 16) v = v.slice(0, 16);
      e.target.value = (v.match(/.{1,4}/g) || []).join("-");
      err.style.display = "none";
    });

    btn.addEventListener("click", async () => {
      const k = input.value.trim();
      if (
        !/^([A-F0-9]{4}-){3}[A-F0-9]{4}$/.test(k) ||
        !VALID_LICENSE_KEYS.includes(k)
      ) {
        err.textContent = "❌ Invalid activation key";
        err.style.display = "block";
        return;
      }
      const lic = await getLicenseData();
      lic.licensed = true;
      lic.key = k;
      lic.activatedAt = Date.now();
      await saveLicenseData(lic);
      btn.textContent = "✨ Activated! Reloading...";
      btn.style.background = "rgba(74,222,128,.25)";
      btn.style.borderColor = "rgba(74,222,128,.4)";
      setTimeout(() => location.reload(), 1400);
    });

    getKeyBtn.addEventListener("click", () => {
      window.open(GUMROAD_URL, "_blank");
    });

    btn.addEventListener("mouseover", () => {
      btn.style.background = "rgba(255,255,255,.16)";
      btn.style.transform = "translateY(-2px)";
    });
    btn.addEventListener("mouseout", () => {
      btn.style.background = "rgba(255,255,255,.12)";
      btn.style.transform = "translateY(0)";
    });
    getKeyBtn.addEventListener("mouseover", () => {
      getKeyBtn.style.background = "rgba(74,222,128,.22)";
      getKeyBtn.style.transform = "translateY(-2px)";
    });
    getKeyBtn.addEventListener("mouseout", () => {
      getKeyBtn.style.background = "rgba(74,222,128,.15)";
      getKeyBtn.style.transform = "translateY(0)";
    });

    input.focus();
  }

  function unifiedUrl(url) {
    if (!url || !url.includes("bytescale.mobbin.com")) return url;
    const base = url.split("?")[0];
    const target = `f=webp&w=3840&q=85&fit=shrink-cover&extend-bottom=120&image=%2Fmobbin.com%2Fprod%2Fwatermark%2F1.0%2F${WATERMARK_ID}%2F3840&gravity=bottom&v=1.0`;
    return `${base}?${target}`;
  }

  function protectSetters() {
    const d = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      "src"
    );
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      get: d.get,
      set: function (value) {
        const current = d.get.call(this);
        const apply = async () => {
          if (value && value.includes("bytescale.mobbin.com")) {
            const allowed = await canProcessImage(current || value);
            if (!allowed.ok) {
              toast("Trial limit reached. Get your key for lifetime access!");
              return;
            }
          }
          d.set.call(this, value);
        };
        apply();
      },
    });

    const origSetAttr = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name, value) {
      if (
        this.tagName === "IMG" &&
        name === "src" &&
        value &&
        value.includes("bytescale.mobbin.com")
      ) {
        (async () => {
          const allowed = await canProcessImage(
            this.getAttribute("src") || value
          );
          if (!allowed.ok) {
            toast("Trial limit reached. Get your key for lifetime access!");
            return;
          }
          origSetAttr.call(this, name, value);
        })();
      } else {
        origSetAttr.call(this, name, value);
      }
    };
  }

  const originalUrls = new WeakMap();
  const processed = new WeakSet();

  async function processImage(img) {
    if (processed.has(img) || !img.src) return;
    const orig = img.src;
    const startTime = performance.now();
    
    // Try cache first
    let cachedImage = null;
    if (window.SmartCache) {
      cachedImage = await window.SmartCache.get(orig);
    }
    
    const check = await canProcessImage(orig);
    if (!check.ok) {
      // Track failure
      if (window.MobbinAnalytics) {
        window.MobbinAnalytics.trackImageProcessing(orig, performance.now() - startTime, false);
      }
      return;
    }
    
    processed.add(img);
    const nu = unifiedUrl(orig);
    
    if (nu !== orig) {
      originalUrls.set(img, orig);
      
      // Use cached image if available
      if (cachedImage) {
        const imageUrl = URL.createObjectURL(cachedImage);
        img.src = imageUrl;
        
        // Clean up object URL after image loads
        img.onload = () => URL.revokeObjectURL(imageUrl);
      } else {
        img.src = nu;
        
        // Cache the processed image
        if (window.SmartCache) {
          try {
            const response = await fetch(nu);
            const blob = await response.blob();
            await window.SmartCache.set(orig, blob);
          } catch (error) {
            console.warn('Failed to cache image:', error);
          }
        }
      }
      
      // Track successful processing
      if (window.MobbinAnalytics) {
        window.MobbinAnalytics.trackImageProcessing(orig, performance.now() - startTime, true);
      }
    }
  }

  function processAll() {
    document
      .querySelectorAll('img[src*="bytescale.mobbin.com"]')
      .forEach(processImage);
  }

  function initialize() {
    protectSetters();
    processAll();

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting && e.target.tagName === "IMG")
            processImage(e.target);
        });
      },
      { rootMargin: "60px", threshold: 0.01 }
    );
    document
      .querySelectorAll('img[src*="bytescale.mobbin.com"]')
      .forEach((n) => io.observe(n));

    let t;
    window.addEventListener(
      "scroll",
      () => {
        clearTimeout(t);
        t = setTimeout(() => {
          processAll();
        }, 300);
      },
      { passive: true }
    );

    new MutationObserver((muts) => {
      muts.forEach((m) => {
        m.addedNodes.forEach((node) => {
          if (node.nodeType === 1) {
            if (
              node.tagName === "IMG" &&
              node.src?.includes("bytescale.mobbin.com")
            )
              processImage(node);
            node
              .querySelectorAll?.('img[src*="bytescale.mobbin.com"]')
              .forEach(processImage);
          }
        });
      });
    }).observe(document.body || document.documentElement, {
      childList: true,
      subtree: true,
    });

    setInterval(processAll, 700);

    document.addEventListener("MobbinUnblur_AutoRun", () => processAll());
  }

  initialize();
})();
