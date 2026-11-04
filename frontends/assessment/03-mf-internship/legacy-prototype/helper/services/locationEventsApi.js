/** API گردش کار ثبت محل کارورزی */
function fetchLocationEvents(registrationId) {
  if (!registrationId) return Promise.reject(new Error('شناسه درخواست نامعتبر است'));
  return fetch('/api/v1/internship/location-registrations/' + encodeURIComponent(registrationId) + '/events', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  }).then(function (res) {
    return res.json().catch(function () { return {}; }).then(function (body) {
      if (!res.ok || body.ok === false) {
        throw new Error((body && body.message) || res.statusText || 'خطا در دریافت گردش کار');
      }
      return body.data || { events: [] };
    });
  });
}

function openLocationPrint(registrationId) {
  if (typeof window === 'undefined' || !registrationId) return;
  window.dispatchEvent(new CustomEvent('internship:open-location-print', {
    detail: { registrationId: String(registrationId) },
  }));
}

function openLocationDetailPrint(printData) {
  if (typeof window === 'undefined' || !printData) return;
  window.dispatchEvent(new CustomEvent('internship:open-location-detail-print', {
    detail: { printData: printData },
  }));
}

function openIntroductionLetterPrint(registrationId) {
  if (typeof window === 'undefined' || !registrationId) return;
  window.dispatchEvent(new CustomEvent('internship:open-introduction-letter-print', {
    detail: { registrationId: String(registrationId) },
  }));
}
