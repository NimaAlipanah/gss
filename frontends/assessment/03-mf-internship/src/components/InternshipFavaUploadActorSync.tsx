import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { setInternshipFavaUploadActorResolver } from '../utils/internshipFavaUploadActor';

/**
 * همگام‌سازی actor آپلود fava با SSO — legacy از window.__INTERNSHIP_FAVA_FILE__ می‌خواند.
 * در impersonation هم session.user همان هنرجوی هدف است؛ مثل ترمیم/پیش‌ثبت‌نام روی درایو همان شخص آپلود می‌شود.
 */
export function InternshipFavaUploadActorSync() {
  const { user } = useAuth();

  useEffect(() => {
    setInternshipFavaUploadActorResolver(() => {
      const id = user?.id != null ? String(user.id).trim() : '';
      const username = String(user?.username ?? '').trim();
      return id || username || undefined;
    });
    return () => setInternshipFavaUploadActorResolver(null);
  }, [user]);

  return null;
}
