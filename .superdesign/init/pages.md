# Pages dependency trees (key targets)

## Expert desk `/admin`
- `pages/admin.tsx`
  - primitives: SectionCard, StatusBadge, SLABadge
  - widgets: InquiryTable
  - store: lims-store

## Expert inbox `/admin/expert/inbox`
- `pages/admin/expert/inbox.tsx`
  - ui: Button, Badge, Input, Pagination, ViewSwitcher, AdvancedDateFilter, ConfirmModal, toast
  - lib: expert-queue
  - primitives: SectionCard, StatusBadge, SLABadge

## Expert F01 `/admin/expert/inquiry/:id`
- `pages/admin/expert/inquiry/$id.tsx`
  - DocumentUploader, CharacterCounter*, SectionCard, Modal, ConfirmModal, HRMProfileCard

## Manager dashboard `/admin/manager/dashboard`
- `pages/admin/manager/dashboard.tsx`
  - recharts, DraggableWidgetGrid, analytics lib, chart-theme

## Manager inbox `/admin/manager/inbox`
- `pages/admin/manager/inbox.tsx`

## Portal knowledge `/portal`
- `pages/portal.tsx`
  - CategoryPill, PublishedInquiryCard, ViewSwitcher, Pagination

## Portal new `/portal/new`
- `pages/portal/new.tsx`
  - MultiStepForm, FileUploadBox, similarity modal

## System settings `/admin/system/settings`
- `pages/admin/system/settings.tsx`

## Reports `/admin/manager/reports`
- `pages/admin/manager/reports.tsx` + `components/reports/ExportToolbar.tsx`

(Full recursive dumps omitted for payload budget; open page file + shells when generating a specific target.)
