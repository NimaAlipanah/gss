/**
 * مشاهده/دانلود فرم مرجع رضایت‌نامه ستاد (محل کارورزی)
 */
function getConsentTemplateBridge() {
  if (typeof window === "undefined") return null;
  return window.__INTERNSHIP_CONSENT_TEMPLATE_API__ || null;
}

function consentTemplateIsAvailable(template) {
  if (!template || typeof template !== "object") return false;
  if (typeof template.url === "string" && template.url.trim()) return true;
  if (typeof template.dataUrl === "string" && template.dataUrl.trim()) return true;
  return false;
}

function getConsentTemplateSource(template) {
  if (!consentTemplateIsAvailable(template)) return "";
  if (typeof template.url === "string" && template.url.trim()) {
    return resolveConsentDisplayUrl(String(template.url).trim());
  }
  return String(template.dataUrl || "").trim();
}

function toConsentTemplateEntity(template) {
  if (!consentTemplateIsAvailable(template)) return null;
  return {
    consentLetterName: String(template.name || "فرم رضایت‌نامه ستاد"),
    consentFileUrl: typeof template.url === "string" && template.url.trim()
      ? String(template.url).trim()
      : "",
    consentFileData: typeof template.dataUrl === "string" ? String(template.dataUrl).trim() : "",
    consentFileMime: String(template.mimeType || template.type || "application/pdf"),
  };
}

function openConsentLocationTemplate(template) {
  var entity = toConsentTemplateEntity(template);
  if (!entity) {
    if (typeof Actions !== "undefined") Actions.showToast("فایل مرجع رضایت‌نامه ستاد ثبت نشده است", "warning");
    return;
  }
  openConsentFileFallback(entity);
}

function downloadConsentLocationTemplate(template) {
  var entity = toConsentTemplateEntity(template);
  if (!entity) {
    if (typeof Actions !== "undefined") Actions.showToast("فایل مرجع رضایت‌نامه ستاد برای دانلود موجود نیست", "warning");
    return;
  }
  downloadConsentFileFallback(entity);
}

function buildConsentTemplatePreviewPayload(template) {
  var entity = toConsentTemplateEntity(template);
  if (!entity) return null;
  return buildConsentPreviewPayload(entity);
}

function refreshConsentLocationTemplateFromServer() {
  var bridge = getConsentTemplateBridge();
  if (!bridge || typeof bridge.fetchTemplate !== "function") {
    return Promise.resolve(null);
  }
  return bridge.fetchTemplate().then(function (data) {
    if (typeof Actions !== "undefined" && typeof Actions.syncHqConsentLocationPdfFromServer === "function") {
      Actions.syncHqConsentLocationPdfFromServer(data);
    }
    return data;
  });
}
