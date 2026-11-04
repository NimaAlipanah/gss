/** درخواست‌های قابل رصد: ارسال‌شده/بعد از آن، یا پیش‌نویس با instance فعال فلو (برای بررسی HQ) */
export const LOCATION_MONITORING_VISIBLE_SQL = `(
  LOWER(BTRIM(COALESCE(lr.status, ''))) <> 'cancelled'
  AND (
    lr.status <> 'draft'
    OR NULLIF(BTRIM(lr.flow_instance_id), '') IS NOT NULL
  )
)`;
