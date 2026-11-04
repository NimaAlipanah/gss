# راهنمای سیستم طراحی (Design System)

> این سند مرجع اصلی طراحی UI/UX پروژه است و بر اساس **Material UI v6** پیاده‌سازی شده.

---

## فلسفه طراحی

این اپلیکیشن برای **آموزش و پرورش** طراحی شده و باید حس **مدرن، مینیمال و حرفه‌ای** داشته باشد.

### اصول کلیدی

1. **مینیمالیسم** - طراحی ساده و تمیز، بدون شلوغی بصری
2. **مدرن و حرفه‌ای** - استفاده از Material UI با سفارشی‌سازی کامل
3. **دسترس‌پذیری** - پشتیبانی کامل از RTL و فونت فارسی
4. **تم روشن/تاریک** - پشتیبانی کامل از هر دو حالت
5. **یکپارچگی** - همه صفحات از یک زبان بصری واحد پیروی می‌کنند

---

## فناوری‌ها

- **کتابخانه UI**: Material UI (MUI) v6
- **فونت**: Vazirmatn (فارسی و انگلیسی)
- **آیکون‌ها**: @mui/icons-material (SVG مونوکروم)
- **نمودارها**: Recharts
- **اکسپورت Excel**: xlsx + file-saver

---

## پالت رنگ

### رنگ اصلی (Primary) - Sky Blue

| حالت | رنگ | Hex | کاربرد |
|------|-----|-----|--------|
| Light Mode | main | `#0284c7` | دکمه‌ها، لینک‌ها |
| Light Mode | dark | `#0369a1` | Hover |
| Light Mode | light | `#38bdf8` | Accent |
| Dark Mode | main | `#0ea5e9` | دکمه‌ها، لینک‌ها |
| Dark Mode | dark | `#0284c7` | Hover |
| Dark Mode | light | `#7dd3fc` | Accent |

### رنگ‌های سیستمی (Semantic)

| رنگ | Light Mode | Dark Mode | کاربرد |
|-----|------------|-----------|--------|
| Success | `#16a34a` | `#22c55e` | موفقیت، تایید |
| Warning | `#d97706` | `#f59e0b` | هشدار |
| Error | `#dc2626` | `#ef4444` | خطا |

### پس‌زمینه‌ها

| عنصر | Light Mode | Dark Mode |
|------|------------|-----------|
| صفحه (default) | `#f8fafc` | `#0f172a` |
| کارت (paper) | `#ffffff` | `#1e293b` |

### متن

| سطح | Light Mode | Dark Mode |
|-----|------------|-----------|
| اصلی (primary) | `rgba(0,0,0,0.87)` | `#f1f5f9` |
| ثانویه (secondary) | `rgba(0,0,0,0.6)` | `#94a3b8` |
| غیرفعال (disabled) | `rgba(0,0,0,0.38)` | `#475569` |

### حاشیه‌ها (Dividers)

| حالت | رنگ |
|------|-----|
| Light Mode | `rgba(0, 0, 0, 0.08)` |
| Dark Mode | `rgba(255, 255, 255, 0.08)` |

---

## تایپوگرافی

### فونت

```typescript
fontFamily: '"Vazirmatn", "Roboto", sans-serif'
```

فونت Vazirmatn از CDN گوگل بارگذاری می‌شود.

### سایزها (Typography Variants)

| Variant | سایز | وزن | کاربرد |
|---------|------|-----|--------|
| h4 | 2rem | 700 | عنوان صفحه |
| h5 | 1.5rem | 700 | عنوان بخش |
| h6 | 1.25rem | 600 | عنوان کارت |
| body1 | 1rem | 400 | متن معمولی |
| body2 | 0.875rem | 400 | متن کوچک‌تر |
| caption | 0.75rem | 400 | توضیحات |

---

## Border Radius

طراحی مینیمال با گوشه‌های کم‌تر برای ظاهر تمیز و حرفه‌ای:

| عنصر | مقدار | توضیح |
|------|-------|-------|
| پایه (shape.borderRadius) | `8px` | مقدار پایه |
| دکمه‌ها | `6px` | کمتر از پایه |
| کارت‌ها و Paper | `8px` | برابر با پایه |
| Input‌ها | `6px` | کمتر از پایه |
| Chip‌ها | `6px` | کمتر از پایه |
| Dialog | `8px` | برابر با پایه |
| جداول | `6px` | کمتر از پایه |

> **نکته:** در نسخه‌های قبلی از border-radius بزرگتر (12-16px) استفاده می‌شد که در موبایل ظاهر نامناسبی داشت.

---

## کامپوننت‌ها

### دکمه‌ها (Buttons)

**ویژگی‌ها:**
- بدون حروف بزرگ (textTransform: none)
- وزن فونت: 600
- بدون سایه در حالت عادی
- startIcon در RTL به سمت چپ نام می‌رود (marginLeft بجای marginRight)

**انواع:**

```tsx
// دکمه اصلی (Contained Primary)
<Button variant="contained" color="primary">
  ثبت فرم
</Button>

// دکمه ثانویه (Outlined)
<Button variant="outlined">
  انصراف
</Button>

// دکمه متنی (Text)
<Button variant="text">
  مشاهده جزئیات
</Button>

// دکمه موفقیت
<Button variant="contained" color="success">
  تایید
</Button>

// دکمه خطا
<Button variant="contained" color="error">
  حذف
</Button>
```

**سایزها:**

| سایز | کاربرد |
|------|--------|
| small | دکمه‌های جدول و فرعی |
| medium | دکمه‌های معمولی |
| large | دکمه‌های اصلی فرم |

### کارت‌ها (Card / Paper)

```tsx
<Paper sx={{ p: 3 }}>
  محتوا
</Paper>

<Card>
  <CardContent>
    محتوا
  </CardContent>
</Card>
```

**ویژگی‌ها:**
- borderRadius: 16px
- سایه ملایم در Light Mode
- حاشیه نامحسوس در Dark Mode

### فیلدهای ورودی (TextField)

```tsx
<TextField
  label="کد ملی"
  fullWidth
  inputProps={{ dir: 'ltr' }}  // برای فیلدهای عددی
/>
```

**ویژگی‌ها:**
- Floating label (برچسب شناور)
- borderRadius: 10px
- Focus با رنگ primary
- پشتیبانی از RTL و LTR

### فیلد عددی با Spinner

```tsx
<NumberInput
  value={value}
  onChange={onChange}
  min={0}
  max={200}
/>
```

**ویژگی‌ها:**
- دکمه‌های + و - در دو طرف
- نگه داشتن دکمه برای افزایش/کاهش مداوم
- محدودیت min/max

### Radio Group

```tsx
<ToggleButtonGroup
  value={value}
  exclusive
  onChange={handleChange}
  fullWidth
>
  <ToggleButton value="yes">بله</ToggleButton>
  <ToggleButton value="no">خیر</ToggleButton>
</ToggleButtonGroup>
```

**ویژگی‌ها:**
- استفاده از ToggleButtonGroup برای ظاهر بهتر
- حالت selected با رنگ primary

### جدول‌ها (Table)

```tsx
<TableContainer component={Paper}>
  <Table>
    <TableHead>
      <TableRow>
        <TableCell>ستون</TableCell>
      </TableRow>
    </TableHead>
    <TableBody>
      <TableRow hover>
        <TableCell>مقدار</TableCell>
      </TableRow>
    </TableBody>
  </Table>
</TableContainer>

<TablePagination
  count={total}
  page={page}
  onPageChange={handlePageChange}
  rowsPerPage={rowsPerPage}
  onRowsPerPageChange={handleRowsPerPageChange}
  labelRowsPerPage="تعداد در صفحه:"
  labelDisplayedRows={({ from, to, count }) => `${from}-${to} از ${count}`}
/>
```

**ویژگی‌ها:**
- Header با پس‌زمینه متمایز
- Hover effect روی ردیف‌ها
- صفحه‌بندی با کنترل تعداد در صفحه
- دکمه اکسپورت Excel در header

### Chip / Badge

```tsx
// وضعیت
<Chip label="ثبت شده" color="success" size="small" />
<Chip label="در انتظار" color="warning" size="small" />
<Chip label="رد شده" color="error" size="small" />

// اطلاعات
<Chip label="9990006040" variant="outlined" size="small" />
```

### DataTable (کامپوننت جدول کانفیگی)

کامپوننت جنرال برای نمایش جداول با قابلیت‌های کامل:

```tsx
import { DataTable, Column } from '@/components/DataTable'

interface User {
  id: string
  name: string
  status: 'active' | 'inactive'
}

const columns: Column<User>[] = [
  {
    id: 'name',
    label: 'نام',
    sortable: true,
    filterable: true,
    render: (row) => <Typography fontWeight={500}>{row.name}</Typography>,
  },
  {
    id: 'status',
    label: 'وضعیت',
    align: 'center',
    getValue: (row) => row.status === 'active' ? 1 : 0,
    exportValue: (row) => row.status === 'active' ? 'فعال' : 'غیرفعال',
    render: (row) => (
      <Chip
        label={row.status === 'active' ? 'فعال' : 'غیرفعال'}
        color={row.status === 'active' ? 'success' : 'default'}
        size="small"
      />
    ),
  },
]

<DataTable
  columns={columns}
  data={users}
  getRowId={(row) => row.id}
  config={{
    pagination: true,
    defaultRowsPerPage: 10,
    rowsPerPageOptions: [5, 10, 25, 50],
    sortable: true,
    defaultSortColumn: 'name',
    defaultSortDirection: 'asc',
    filterable: true,
    filterPlaceholder: 'جستجو...',
    exportable: true,
    exportFileName: 'users',
    exportSheetName: 'کاربران',
    expandable: true,
    showRowNumber: false,
    hover: true,
    striped: false,
    dense: false,
    emptyMessage: 'داده‌ای یافت نشد',
  }}
  renderExpandedRow={(row) => <UserDetails user={row} />}
  headerActions={<Button>عملیات</Button>}
/>
```

**تنظیمات Column:**

| پراپرتی | نوع | توضیح |
|---------|-----|-------|
| `id` | string | شناسه یکتا |
| `label` | string | برچسب هدر |
| `minWidth` | number | حداقل عرض |
| `width` | number | عرض ثابت |
| `align` | 'left' \| 'center' \| 'right' | تراز |
| `sortable` | boolean | قابل مرتب‌سازی |
| `filterable` | boolean | قابل فیلتر |
| `hidden` | boolean | مخفی (فقط در اکسل) |
| `render` | (row, index) => ReactNode | رندر سفارشی |
| `getValue` | (row) => string \| number | مقدار برای sort/filter |
| `exportValue` | (row) => string \| number | مقدار برای اکسل |

**تنظیمات Config:**

| پراپرتی | پیش‌فرض | توضیح |
|---------|---------|-------|
| `pagination` | true | صفحه‌بندی |
| `defaultRowsPerPage` | 10 | تعداد پیش‌فرض در صفحه |
| `rowsPerPageOptions` | [5,10,25,50,100] | گزینه‌های تعداد |
| `sortable` | true | مرتب‌سازی |
| `defaultSortColumn` | null | ستون پیش‌فرض sort |
| `defaultSortDirection` | 'asc' | جهت پیش‌فرض sort |
| `filterable` | true | فیلتر جستجو |
| `filterPlaceholder` | 'جستجو...' | متن placeholder |
| `exportable` | true | خروجی Excel |
| `exportFileName` | 'data' | نام فایل |
| `exportSheetName` | 'Sheet1' | نام شیت |
| `expandable` | false | ردیف قابل گسترش |
| `showRowNumber` | false | شماره ردیف |
| `striped` | false | ردیف‌های راه‌راه |
| `hover` | true | افکت hover |
| `dense` | false | جدول فشرده |
| `stickyHeader` | false | هدر چسبان |
| `maxHeight` | - | حداکثر ارتفاع |
| `emptyMessage` | 'داده‌ای یافت نشد' | پیام خالی |
| `loadingMessage` | 'در حال بارگذاری...' | پیام لودینگ |

### Dialog / Modal

```tsx
<Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
  <DialogTitle>
    عنوان
    <IconButton onClick={handleClose} sx={{ position: 'absolute', left: 8, top: 8 }}>
      <CloseIcon />
    </IconButton>
  </DialogTitle>
  <DialogContent dividers>
    محتوا
  </DialogContent>
  <DialogActions>
    <Button onClick={handleClose}>انصراف</Button>
    <Button variant="contained" onClick={handleSubmit}>تایید</Button>
  </DialogActions>
</Dialog>
```

**ویژگی‌ها:**
- borderRadius: 8px (کمتر برای ظاهر مینیمال)
- حاشیه‌های divider بین بخش‌ها
- دکمه بستن در گوشه

**Responsive (موبایل):**
- در موبایل (زیر 600px) مدال تقریباً تمام عرض صفحه را می‌گیرد
- margin: 8px از لبه‌ها
- width: calc(100% - 16px)

### Alert

```tsx
<Alert severity="error" sx={{ borderRadius: 2 }}>
  پیام خطا
</Alert>

<Alert severity="success">پیام موفقیت</Alert>
<Alert severity="warning">پیام هشدار</Alert>
<Alert severity="info">پیام اطلاعاتی</Alert>
```

### Loading States

```tsx
// اسپینر
<CircularProgress size={24} />

// در دکمه
<Button disabled>
  <CircularProgress size={20} color="inherit" sx={{ ml: 1 }} />
  در حال ارسال...
</Button>

// Skeleton
<Skeleton variant="rectangular" height={200} />
<Skeleton variant="text" />
```

---

## لایه‌بندی (Layout)

### ساختار کلی

```
┌─────────────────────────────────────────────────────┐
│                    AppBar (Mobile)                  │
├────────┬────────────────────────────────────────────┤
│        │                                            │
│        │                                            │
│ Drawer │              Main Content                  │
│        │                                            │
│        │                                            │
│        ├────────────────────────────────────────────┤
│ (260px)│              User Info                     │
│        │         Theme + Logout Buttons             │
└────────┴────────────────────────────────────────────┘
```

### Sidebar (Drawer)

**ویژگی‌ها:**
- عرض: 260px
- دسکتاپ: Permanent (همیشه باز)
- موبایل: Temporary (Overlay)
- شامل:
  - Header (لوگو و نام سیستم)
  - Navigation Items
  - User Info (نام و نقش)
  - Theme Toggle + Logout

### Navigation Items

```tsx
<List>
  <ListItem disablePadding>
    <ListItemButton selected={isSelected}>
      <ListItemIcon>
        <DashboardIcon />
      </ListItemIcon>
      <ListItemText primary="داشبورد" />
    </ListItemButton>
  </ListItem>
</List>
```

### Header Actions

```tsx
<HeaderActions
  onLogout={logout}
  user={user}  // اختیاری
  showAvatar={false}  // پیش‌فرض
/>
```

شامل:
- دکمه تغییر تم (Brightness4/Brightness7)
- دکمه خروج (Logout)
- آواتار کاربر (اختیاری)

---

## صفحه گزارش‌ها

### ساختار

```
┌─────────────────────────────────────────────────────┐
│  عنوان صفحه                    [Export] [Filters]   │
├─────────────────────────────────────────────────────┤
│                                                     │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐   │
│  │ آمار ۱  │ │ آمار ۲  │ │ آمار ۳  │ │ آمار ۴  │   │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘   │
│                                                     │
│  ┌───────────────────┐ ┌───────────────────┐       │
│  │                   │ │                   │       │
│  │   Pie Chart       │ │   Bar Chart       │       │
│  │                   │ │                   │       │
│  └───────────────────┘ └───────────────────┘       │
│                                                     │
│  ┌─────────────────────────────────────────────┐   │
│  │  Table with Pagination                      │   │
│  │  ─────────────────────────────────────────  │   │
│  │  Row 1                                      │   │
│  │  Row 2                                      │   │
│  │  Row 3                                      │   │
│  │  ─────────────────────────────────────────  │   │
│  │  [<] Page 1 of 10 [>]    Rows per page: 10  │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
└─────────────────────────────────────────────────────┘
```

### FilterAccordion

```tsx
<FilterAccordion title="فیلترها" defaultExpanded={false}>
  <Grid container spacing={2}>
    <Grid item xs={12} sm={6} md={3}>
      <TextField label="جستجو" fullWidth />
    </Grid>
    {/* فیلترهای بیشتر */}
  </Grid>
</FilterAccordion>
```

### نمودارها

```tsx
import { PieChart, Pie, BarChart, Bar, ResponsiveContainer } from 'recharts'

// Pie Chart
<ResponsiveContainer width="100%" height={250}>
  <PieChart>
    <Pie data={data} dataKey="value" nameKey="name" />
  </PieChart>
</ResponsiveContainer>

// Bar Chart
<ResponsiveContainer width="100%" height={250}>
  <BarChart data={data}>
    <Bar dataKey="value" fill={theme.palette.primary.main} />
  </BarChart>
</ResponsiveContainer>
```

### اکسپورت Excel

```tsx
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'

const exportToExcel = () => {
  const ws = XLSX.utils.json_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
  saveAs(new Blob([buffer]), 'report.xlsx')
}
```

---

## صفحه فرم

### بخش‌بندی (Section)

```tsx
<Paper sx={{ p: 3, mb: 3 }}>
  <Typography variant="h6" gutterBottom sx={{ borderBottom: 1, borderColor: 'divider', pb: 1 }}>
    عنوان بخش
  </Typography>
  
  <Grid container spacing={2}>
    {/* فیلدها */}
  </Grid>
</Paper>
```

### گرید فیلدها

```tsx
// موبایل: 1 ستون، تبلت: 2 ستون، دسکتاپ: 3 ستون
<Grid container spacing={2}>
  <Grid item xs={12} sm={6} md={4}>
    <TextField label="فیلد" fullWidth />
  </Grid>
</Grid>
```

---

## تم روشن/تاریک

### پیاده‌سازی

```tsx
// context/ThemeContext.tsx
const ThemeContext = createContext<{ mode: 'light' | 'dark', toggleMode: () => void }>()

export const ThemeProvider = ({ children }) => {
  const [mode, setMode] = useState(() => localStorage.getItem('themeMode') || 'dark')
  
  const toggleMode = () => {
    const newMode = mode === 'light' ? 'dark' : 'light'
    setMode(newMode)
    localStorage.setItem('themeMode', newMode)
  }
  
  const theme = useMemo(() => getTheme(mode), [mode])
  
  return (
    <ThemeContext.Provider value={{ mode, toggleMode }}>
      <MUIThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </MUIThemeProvider>
    </ThemeContext.Provider>
  )
}
```

### استفاده

```tsx
const { mode, toggleMode } = useThemeMode()

<IconButton onClick={toggleMode}>
  {mode === 'light' ? <Brightness4 /> : <Brightness7 />}
</IconButton>
```

---

## واکنش‌گرایی (Responsive)

### Breakpoints

| نام | عرض | کاربرد |
|-----|-----|--------|
| xs | 0px | موبایل |
| sm | 600px | تبلت |
| md | 900px | تبلت بزرگ |
| lg | 1200px | دسکتاپ |
| xl | 1536px | دسکتاپ بزرگ |

### الگوهای رایج

```tsx
// Sidebar
<Drawer
  variant={{ xs: 'temporary', md: 'permanent' }}
  sx={{ display: { xs: 'none', md: 'block' } }}
/>

// گرید واکنش‌گرا
<Grid container spacing={2}>
  <Grid item xs={12} sm={6} md={4} lg={3}>...</Grid>
</Grid>

// فاصله واکنش‌گرا
<Box sx={{ p: { xs: 2, sm: 3, md: 4 } }}>...</Box>

// نمایش/مخفی
<Box sx={{ display: { xs: 'none', md: 'flex' } }}>...</Box>
<Box sx={{ display: { xs: 'flex', md: 'none' } }}>...</Box>
```

---

## دسترس‌پذیری (Accessibility)

### قوانین

1. همه فیلدها باید `label` داشته باشند
2. خطاها با Alert و `role="alert"` مشخص شوند
3. دکمه‌های آیکونی باید `aria-label` داشته باشند
4. کنتراست رنگ حداقل 4.5:1
5. Focus state واضح باشد

### نمونه‌ها

```tsx
// دکمه آیکونی
<IconButton aria-label="تغییر به حالت تاریک" onClick={toggleMode}>
  <Brightness4 />
</IconButton>

// فیلد با label
<TextField label="کد ملی" id="natcode" />

// خطا
<Alert severity="error" role="alert">پیام خطا</Alert>
```

---

## چک‌لیست طراحی

هنگام ساخت هر کامپوننت جدید:

- [ ] از MUI components استفاده شده؟
- [ ] از پالت رنگ theme استفاده شده؟
- [ ] در هر دو حالت Light/Dark تست شده؟
- [ ] واکنش‌گرا برای موبایل/تبلت/دسکتاپ؟
- [ ] حالت hover/focus/disabled دارد؟
- [ ] حالت لودینگ دارد؟
- [ ] حالت خطا دارد؟
- [ ] RTL سازگار است؟
- [ ] Accessible است (label, aria)؟
- [ ] borderRadius مطابق با سیستم است؟

---

## منابع

- [Material UI Documentation](https://mui.com/material-ui/)
- [MUI Icons](https://mui.com/material-ui/material-icons/)
- [Vazirmatn Font](https://github.com/rastikerdar/vazirmatn)
- [Recharts](https://recharts.org/)

---

*آخرین به‌روزرسانی: اسفند ۱۴۰۴*
