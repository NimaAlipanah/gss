/**
 * آپلود/نمایش رضایت‌نامه محل کارآموزی روی سرور fava
 * — همان منطق و env پیش‌ثبت‌نام؛ bridge در window.__INTERNSHIP_FAVA_FILE__
 */
function getInternshipFavaBridge() {
  if (typeof window === "undefined") return null;
  return window.__INTERNSHIP_FAVA_FILE__ || null;
}

function resolveConsentDisplayUrl(storedUrl) {
  var raw = String(storedUrl || "").trim();
  if (!raw) return "";
  var bridge = getInternshipFavaBridge();
  if (bridge && typeof bridge.resolveDisplayUrl === "function") {
    return bridge.resolveDisplayUrl(raw);
  }
  return normalizeConsentViewUrl(raw);
}

/** مسیر مطلق از ریشهٔ سایت — برای پروکسی vite (/core-api) */
function normalizeConsentViewUrl(raw) {
  var u = String(raw || "").trim();
  if (!u) return "";
  if (/^https?:\/\//i.test(u) || u.startsWith("data:") || u.startsWith("blob:")) return u;

  if (u.includes("/file-get/")) {
    if (u.startsWith("/")) return u;
    if (u.indexOf("core-api/") === 0) return "/" + u;
    return u;
  }

  if (u.includes("users-drive/") || u.indexOf("f@#") === 0) {
    var path = u.replace(/^\/+/, "");
    if (path.indexOf("f@#") === 0) {
      path = path.replace(/^f@#DRFB#\/?/i, "");
    }
    return "/core-api/v1/idm-panel/file-get/" + path;
  }

  if (u.indexOf("core-api/") === 0) return "/" + u;
  return u.startsWith("/") ? u : "/" + u;
}

function toAbsoluteConsentUrl(src) {
  var u = normalizeConsentViewUrl(src);
  if (!u) return "";
  if (/^https?:\/\//i.test(u) || u.startsWith("data:") || u.startsWith("blob:")) return u;
  if (typeof window === "undefined") return u;
  var origin = String(window.location.origin || "").replace(/\/+$/, "");
  return origin + (u.startsWith("/") ? u : "/" + u);
}

/** URL قابل مشاهده — fava یا data: قدیمی */
function getConsentFileSource(entity) {
  if (!entity) return "";
  if (typeof entity.consentFileUrl === "string" && entity.consentFileUrl.trim()) {
    return normalizeConsentViewUrl(resolveConsentDisplayUrl(entity.consentFileUrl));
  }
  if (typeof entity.consentFileData === "string" && entity.consentFileData.trim()) {
    return entity.consentFileData.trim();
  }
  return "";
}

function consentFileIsPresent(entity) {
  return Boolean(getConsentFileSource(entity));
}

function validateConsentFileBeforeUpload(file, maxBytes) {
  file = file || {};
  maxBytes = maxBytes || 1024 * 1024;
  var allowed = ["application/pdf", "image/jpeg", "image/png"];
  var extension = String(file.name || "").split(".").pop().toLowerCase();
  var allowedExtensions = ["pdf", "jpg", "jpeg", "png"];
  if (!allowed.includes(file.type) && allowedExtensions.indexOf(extension) < 0) {
    return "فرمت فایل باید PDF، JPG یا PNG باشد";
  }
  if (Number(file.size || 0) > maxBytes) {
    return "حجم فایل رضایت‌نامه باید حداکثر ۱ مگابایت باشد";
  }
  return null;
}

function uploadInternshipConsentFile(file, personRandId) {
  var bridge = getInternshipFavaBridge();
  if (!bridge || typeof bridge.uploadFile !== "function") {
    return Promise.reject(new Error("سرویس آپلود فایل (fava) فعال نیست. env میکروفرانت کارآموزی را بررسی کنید."));
  }
  return bridge.uploadFile(file, personRandId);
}

function deleteInternshipConsentFile(storageKey, drivePath, personRandId) {
  var bridge = getInternshipFavaBridge();
  if (!bridge || typeof bridge.deleteFile !== "function") return Promise.resolve();
  var sk = String(storageKey || "").trim();
  if (!sk) return Promise.resolve();
  return bridge.deleteFile(sk, drivePath, personRandId);
}

function consentMetaFromFavaUpload(uploaded, sourceFile, favaDrivePath) {
  uploaded = uploaded || {};
  sourceFile = sourceFile || {};
  var kb = Math.max(1, Math.round(Number(sourceFile.size || 0) / 1024));
  return {
    url: String(uploaded.url || "").trim(),
    storageKey: uploaded.storageKey || "",
    name: sourceFile.name || "",
    size: sourceFile.size || 0,
    mimeType: uploaded.mimeType || sourceFile.type || "",
    favaDrivePath: favaDrivePath || "",
    sizeLabel: String(kb) + "KB",
  };
}

function formatConsentUploadError(err) {
  var bridge = getInternshipFavaBridge();
  var FileUploadError = bridge && bridge.FileUploadError;
  if (FileUploadError && err instanceof FileUploadError) return err.message;
  if (err && err.message) {
    var msg = String(err.message);
    if (/fetch|network|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|proxy error/i.test(msg)) {
      return "ارتباط با سرور فایل (fava) برقرار نشد. اتصال اینترنت و VPN را بررسی کنید.";
    }
    return msg;
  }
  return "بارگذاری فایل ناموفق بود";
}

function guessConsentMimeFromEntity(entity, src) {
  if (entity && typeof entity.consentFileMime === "string" && entity.consentFileMime) {
    return entity.consentFileMime;
  }
  var raw = String(src || "").trim();
  if (raw.indexOf("data:") === 0) {
    var part = raw.split(";")[0].replace("data:", "").trim();
    return part || "";
  }
  var lower = raw.toLowerCase();
  if (/\.(jpe?g)(\?|#|$)/.test(lower)) return "image/jpeg";
  if (/\.png(\?|#|$)/.test(lower)) return "image/png";
  if (/\.pdf(\?|#|$)/.test(lower)) return "application/pdf";
  var name = entity && entity.consentLetterName ? String(entity.consentLetterName).toLowerCase() : "";
  if (/\.pdf$/.test(name)) return "application/pdf";
  if (/\.(jpe?g|png|webp)$/.test(name)) {
    return /\.png$/.test(name) ? "image/png" : "image/jpeg";
  }
  return "";
}

function buildConsentPreviewPayload(entity) {
  var src = getConsentFileSource(entity);
  if (!src) return null;
  var previewSrc = src.indexOf("data:") === 0 ? src : toAbsoluteConsentUrl(src);
  return {
    open: true,
    src: previewSrc,
    name: String((entity && entity.consentLetterName) || "رضایت‌نامه"),
    mime: guessConsentMimeFromEntity(entity, previewSrc),
  };
}

function openConsentFileFallback(entity) {
  var payload = buildConsentPreviewPayload(entity);
  if (!payload) {
    if (typeof Actions !== "undefined") Actions.showToast("فایل رضایت‌نامه قابل مشاهده نیست", "warning");
    return;
  }
  var opened = window.open(payload.src, "_blank", "noopener,noreferrer");
  if (!opened && typeof Actions !== "undefined") {
    Actions.showToast("مرورگر باز کردن پنجره را مسدود کرد. پاپ‌آپ را مجاز کنید.", "warning");
  }
}

function downloadConsentFileFallback(entity) {
  var src = getConsentFileSource(entity);
  if (!src) {
    if (typeof Actions !== "undefined") Actions.showToast("فایل رضایت‌نامه برای دانلود موجود نیست", "warning");
    return;
  }
  if (src.indexOf("data:") === 0) {
    var a = document.createElement("a");
    a.href = src;
    a.download = String((entity && entity.consentLetterName) || "consent-file");
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }
  var absolute = toAbsoluteConsentUrl(src);
  window.open(absolute, "_blank", "noopener,noreferrer");
}

/** دکمه‌های مشاهده و دانلود — بدون نمایش URL خام */
function renderConsentFileActions(entity, handlers) {
  if (!consentFileIsPresent(entity)) return "بارگذاری نشده";
  handlers = handlers || {};
  var onView = handlers.onView || openConsentFileFallback;
  var onDownload = handlers.onDownload || downloadConsentFileFallback;
  return React.createElement(
    "div",
    { className: "flex items-center gap-2 flex-wrap" },
    React.createElement(Btn, {
      size: "sm",
      variant: "secondary",
      icon: "visibility",
      onClick: function () { onView(entity); },
    }, "مشاهده"),
    React.createElement(Btn, {
      size: "sm",
      variant: "outline",
      icon: "download",
      onClick: function () { onDownload(entity); },
    }, "دانلود")
  );
}
