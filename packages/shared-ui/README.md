# @integrated-systems/shared-ui

کامپوننت‌های UI مشترک برای میکروفرانت‌ها (دکمه، جدول، مودال، آیکون، فرم‌ساز، اسنک‌بار، هشدار، کارت، تب، منو، صفحه‌بندی و …).

## وابستگی

- **React 18** (peer)
- **@mui/material**, **@emotion/react**, **@emotion/styled** (peer) — فرانت میزبان باید MUI و ThemeProvider با تم مطابق **`docs/ai-guidelines/ui-desing-system.md`** (پالت، فونت Vazirmatn، تم روشن/تاریک) داشته باشد.

## استفاده

```ts
import { Button, Modal, IconButton, DataGrid, Table, FormBuilder } from '@integrated-systems/shared-ui';
```

- **Button**: `variant="primary" | "secondary" | "danger"`, اختیاری `icon`.
- **Modal**: `title`, `open`, `onClose`, `children`.
- **IconButton**: `icon`, `label`, `showLabel?`, `onClick?`, `to?` (مسیر). برای لینک SPA فرانت را با `IconButtonLinkContext.Provider value={Link}` (مثلاً Link از react-router) wrap کنید تا دکمه‌های با `to` به‌صورت لینک رندر شوند.
- **DataGrid**: `columns`, `data`, `keyExtractor`, `actions?`.
- **Table** / **TableHeaderCell** / **TableRow** / **TableCell**: برای جدول دستی.
- **FormBuilder**: `fields` (spec), `onSubmit`, `onCancel?`.
- **Snackbar**: `open`, `message`, `onClose`, `autoHideDuration?`, `anchorOrigin?`, `action?`.
- **Alert**: `severity?`, `title?`, `onClose?`, `children`.
- **Backdrop**: `open`, `onClick?`, `invisible?`, `children?`.
- **Progress**: `value?` (۰–۱۰۰ یا نامعین), `variant="linear"|"circular"`, `size?`.
- **Skeleton**: `variant?`, `width?`, `height?`, `animation?`.
- **Accordion** / **AccordionItem**: `allowMultiple?`, آیتم‌ها با `id`, `title`, `defaultExpanded?`.
- **Card** / **CardHeader** / **CardContent** / **CardActions**.
- **BottomNavigation**: `items`, `value`, `onChange`, `showLabels?`.
- **Breadcrumbs**: `items` (label, href/to), `separator?`, `renderItem?`.
- **Drawer** / **DrawerHeader** / **DrawerContent**: `open`, `onClose`, `anchor?`, `width?`, `variant?`.
- **Link**: `href`, `variant="default"|"button"`.
- **Menu**: `trigger`, `items` (label, icon?, onClick?, divider?), `anchorOrigin?`.
- **Pagination**: `page`, `totalPages`, `onPageChange`, `siblingCount?`, `showFirstLast?`.
- **SpeedDial**: `actions`, `mainIcon?`, `position?`, `direction?`.
- **Stepper**: `steps`, `activeStepIndex`, `onStepClick?`, `orientation?`.
- **Tabs**: `tabs` (id, label, icon?, content), `value?`, `onChange?`, `variant?`.
- **TextField**: `label?`, `error?`, `helperText?`, `fullWidth?`, و پراپ‌های input.
- **NumberField**: مثل TextField با `min`, `max`, `step`.
- **Checkbox**: `label?`, `error?`, `indeterminate?`.
- **Switch**: `label?`, پراپ‌های checkbox.
- **Select**: `label?`, `options` (value, label), `error?`, `placeholder?`, `fullWidth?`.
- **Slider**: `label?`, `min`, `max`, `step`, `valueLabel?`, `fullWidth?`.
- **RadioGroup**: `name`, `value`, `onChange`, `options` (value, label), `label?`, `orientation?`.
- **Rating**: `value`, `onChange?`, `max?`, `precision?`, `readOnly?`, `size?`.
- **Autocomplete**: `value`, `onChange`, `options`, `filterOptions?`, `freeSolo?`, `label?`, `error?`.
- **ButtonGroup**: `children`, `orientation?`, `attached?`.
- **FloatingActionButton**: `icon`, `onClick?`, `position?`, `variant?`, `label?`.
- **New**: برچسب «جدید»؛ `children?`, `label?`.
- **ToggleButton**: `value`, `selected`, `onChange`, `children`, `icon?`. **ToggleButtonGroup**: `value`, `onChange`, `exclusive?`, `children`, `orientation?`.
- **TransferList**: `leftItems`, `rightItems`, `onTransfer(from, ids)`, `leftTitle?`, `rightTitle?`, `selectMultiple?`.
- **Avatar**: `src?`, `alt?`, `initials?`, `size?` (sm/md/lg).
- **Badge**: `content`, `children`, `anchorOrigin?`, `max?`, `variant?`, `dot?`, `invisible?`.
- **Chip**: `label`, `icon?`, `onDelete?`, `onClick?`, `variant?` (filled/outlined), `size?`.
- **Divider**: `orientation?` (horizontal/vertical), `children?` (متن وسط), `textAlign?`.
- **Tooltip**: `title`, `children`, `placement?`, `enterDelay?`, `leaveDelay?`.

## آیکون

کامپوننت‌ها از **@mui/icons-material** استفاده می‌کنند. فرانت میزبان باید MUI را نصب کرده باشد.
