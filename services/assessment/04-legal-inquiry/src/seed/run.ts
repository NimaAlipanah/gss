import { randomUUID } from "crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import { buildNationalCode, LIMITS } from "@lims/shared";
import { CryptoService } from "../common/crypto.service";
import { AuditService } from "../common/audit.service";

const audit = new AuditService();

export async function runSeed(prisma: PrismaClient, crypto: CryptoService): Promise<void> {
  await prisma.$executeRaw`SELECT pg_advisory_lock(140413)`;
  try {
    await seed(prisma, crypto);
  } finally {
    await prisma.$executeRaw`SELECT pg_advisory_unlock(140413)`;
  }
}

async function seed(prisma: PrismaClient, crypto: CryptoService): Promise<void> {
  const people = [
    person("user_system", "system", "سامانه", "ADMIN", "NATIONAL", null, "000000001"),
    person("user_admin", "admin", "نگار سلیمانی", "ADMIN", "NATIONAL", null, "008457123"),
    person("user_director", "director", "رضا محمدی", "DIRECTOR_GENERAL", "NATIONAL", "تهران", "123450001"),
    person("user_expert", "expert", "سارا احمدی", "LEGAL_EXPERT", "NATIONAL", "تهران", "123450002"),
    person("user_expert2", "expert2", "حسین کریمی", "LEGAL_EXPERT", "PROVINCE", "اصفهان", "123450003"),
    person("user_teacher", "teacher", "فاطمه نوری", "TEACHER", "PROVINCE", "تهران", "123450004"),
    person("user_student", "student", "علی رضایی", "STUDENT", "PROVINCE", "تهران", "123450005"),
    person("user_citizen", "citizen", "مریم حسینی", "PUBLIC", "PROVINCE", "فارس", "123450006"),
    person("user_auditor", "auditor", "واحد بازرسی", "AUDITOR", "NATIONAL", null, "123450007"),
  ];
  for (const item of people) {
    const national = buildNationalCode(item.nine);
    await prisma.user.upsert({
      where: { id: item.id },
      create: {
        id: item.id,
        username: item.username,
        fullName: item.fullName,
        role: item.role,
        scope: item.scope,
        province: item.province,
        orgUnit: item.role === "ADMIN" ? "مرکز فناوری اطلاعات" : "اداره کل حقوقی",
        email: `${item.username}@medu.example`,
        personnelCode: item.username === "system" ? null : `9${item.nine.slice(0, 4)}`,
        nationalCodeEnc: crypto.encrypt(national),
        nationalCodeBlind: crypto.blindIndex(national),
        phoneEnc: crypto.encrypt(item.phone),
        phoneBlind: crypto.blindIndex(item.phone),
        active: true,
      },
      update: {
        fullName: item.fullName,
        role: item.role,
        scope: item.scope,
        province: item.province,
        active: true,
      },
    });
  }

  const categories = [
    ["cat_employment", "EMPLOYMENT", "استخدامی", null, 1],
    ["cat_admin", "ADMINISTRATIVE", "اداری", null, 2],
    ["cat_disciplinary", "DISCIPLINARY", "انضباطی", null, 3],
    ["cat_other", "OTHER", "سایر موضوعات حقوقی", null, 4],
    ["cat_transfer", null, "انتقال و مأموریت", "cat_employment", 1],
    ["cat_leave", null, "مرخصی و غیبت", "cat_admin", 1],
  ] as const;
  for (const [id, code, name, parentId, sortOrder] of categories) {
    await prisma.category.upsert({
      where: { id },
      create: { id, code, name, parentId, sortOrder, isActive: true },
      update: { name, isActive: true },
    });
  }

  const settings: Array<[string, Prisma.InputJsonValue]> = [
    ["sla.stepHours", LIMITS.stepHours],
    ["sla.totalDays", LIMITS.totalDays],
    ["sla.maxReminders", LIMITS.maxReminders],
    ["session.idleMinutes", LIMITS.sessionIdleMinutes],
    ["pargar.sendAfter", "APPROVAL"],
    ["notify.channels", ["IN_APP"]],
    ["maintenance.note", ""],
  ];
  for (const [key, value] of settings) {
    await prisma.setting.upsert({ where: { key }, create: { key, value }, update: {} });
  }

  const ago = (days: number, hours = 0) => new Date(Date.now() - (days * 24 + hours) * 3600_000);
  const answer = (text: string) => text;

  await ensureCase(prisma, crypto, {
    id: "inq_submitted",
    tracking: "INQ-1405-000101",
    title: "احتساب سابقه حق‌التدریس پیش از استخدام رسمی",
    description:
      "اینجانب فرهنگی خرید خدمت بوده‌ام و پیش از تبدیل وضعیت، چند سال حق‌التدریس داشته‌ام. خواهشمند است اعلام فرمایید آیا این مدت در سابقه خدمت رسمی قابل احتساب است و مرجع رسیدگی کدام واحد است.",
    categoryId: "cat_employment",
    submitterId: "user_teacher",
    applicantType: "TEACHER",
    province: "تهران",
    status: "SUBMITTED",
    createdAt: ago(2),
    nationalNine: "123450004",
    phone: "09120000004",
  });

  await ensureCase(prisma, crypto, {
    id: "inq_review",
    tracking: "INQ-1405-000102",
    title: "مرخصی بدون حقوق برای ادامه تحصیل فرهنگی",
    description:
      "برای ادامه تحصیل در مقطع دکتری درخواست مرخصی بدون حقوق داده‌ام. مدت مجاز، حفظ پست سازمانی و اثر آن بر رتبه‌بندی را مطابق مقررات جاری اعلام فرمایید.",
    categoryId: "cat_leave",
    submitterId: "user_teacher",
    applicantType: "TEACHER",
    province: "تهران",
    status: "IN_REVIEW",
    assignee: "user_expert",
    createdAt: ago(6),
    nationalNine: "123450004",
    phone: "09120000004",
    draft: answer("پیش‌نویس پاسخ در دست تکمیل است و پس از تطبیق با آیین‌نامه مرخصی‌ها ارسال می‌شود. این متن هنوز به حد ارسال برای تأیید نرسیده است."),
  });

  await ensureCase(prisma, crypto, {
    id: "inq_pending",
    tracking: "INQ-1405-000103",
    title: "انتقال فرهنگی به استان محل سکونت همسر",
    description:
      "همسر اینجانب کارمند رسمی دولت در استان اصفهان است و من در تهران شاغلم. شرایط انتقال به محل خدمت همسر، مدارک لازم و اولویت نسبت به سایر متقاضیان را اعلام فرمایید.",
    categoryId: "cat_transfer",
    submitterId: "user_teacher",
    applicantType: "TEACHER",
    province: "تهران",
    status: "PENDING_APPROVAL",
    assignee: "user_expert",
    createdAt: ago(4),
    stepStartedAt: ago(0, 6),
    nationalNine: "123450004",
    phone: "09120000004",
    response: {
      text: "انتقال زوجین فرهنگی، در چارچوب آیین‌نامه نقل‌وانتقال و بخشنامه‌های سالانه اداره کل امور اداری بررسی می‌شود. متقاضی باید استعلام محل سکونت همسر، حکم کارگزینی طرفین و فرم امتیازبندی منطقه را بارگذاری کند. اولویت انتقال، نافی رعایت سقف نیاز منطقه مقصد نیست و تصمیم نهایی پس از تأیید کمیته نقل‌وانتقال و این اداره کل قابل اجراست.",
      references: ["آیین‌نامه نقل‌وانتقال فرهنگیان و بخشنامه‌های سالانه امور اداری"],
      status: "SUBMITTED" as const,
    },
    workflow: [
      ["CREATE", null, "SUBMITTED", ago(4), "user_teacher"],
      ["ACCEPT", "SUBMITTED", "IN_REVIEW", ago(3), "user_expert"],
      ["SUBMIT_FOR_APPROVAL", "IN_REVIEW", "PENDING_APPROVAL", ago(0, 6), "user_expert"],
    ],
  });

  await ensureCase(prisma, crypto, {
    id: "inq_returned",
    tracking: "INQ-1405-000104",
    title: "کسر از حقوق بابت غیبت موجه پزشکی",
    description:
      "به دلیل بستری در بیمارستان سه روز غایب بوده‌ام و گواهی پزشکی ارائه کرده‌ام، اما در فیش حقوق کسر اعمال شده است. خواهشمند است تکلیف استرداد کسور و مرجع اعتراض روشن شود.",
    categoryId: "cat_admin",
    submitterId: "user_teacher",
    applicantType: "TEACHER",
    province: "تهران",
    status: "RETURNED",
    assignee: "user_expert",
    createdAt: ago(9),
    revisionCount: 1,
    nationalNine: "123450004",
    phone: "09120000004",
    response: {
      text: "کسور غیبت در صورت تأیید گواهی پزشکی توسط هسته گزینش یا کارگزینی منطقه قابل اصلاح است. لازم است تصویر گواهی و فیش حقوق پیوست شود تا نظریه نهایی صادر گردد.",
      references: ["مقررات حضور و غیاب کارکنان آموزش و پرورش"],
      status: "RETURNED" as const,
      returnNote: "گواهی پزشکی را از حیث مرجع صادرکننده و بازه زمانی دقیق‌تر تطبیق دهید و ماده مرتبط را در متن بیاورید.",
      returnReason: "NEEDS_REVISION",
    },
  });

  await ensureCase(prisma, crypto, {
    id: "inq_published",
    tracking: "INQ-1405-000105",
    title: "شرایط انضباطی غیبت دانش‌آموز در امتحان پایانی",
    description:
      "دانش‌آموزی در امتحان پایانی بدون عذر موجه غایب بوده است. آیا این غیبت مصداق تخلف انضباطی است و مرجع رسیدگی در مدرسه کدام است؟",
    categoryId: "cat_disciplinary",
    submitterId: "user_student",
    applicantType: "STUDENT",
    province: "تهران",
    status: "PUBLISHED",
    assignee: "user_expert",
    createdAt: ago(20),
    publishedAt: ago(12),
    closedAt: ago(12),
    viewCount: 42,
    usageCount: 7,
    nationalNine: "123450005",
    phone: "09120000005",
    response: {
      text: "غیبت در امتحان پایانی به‌خودی‌خود تخلف انضباطی مستقل نیست و طبق آیین‌نامه اجرایی مدارس، ابتدا عذر موجه بررسی می‌شود. اگر غیبت غیرموجه باشد، نمره آن درس صفر منظور می‌گردد و فقط در صورت تکرار یا همراهی با بی‌انضباطی دیگر، پرونده به شورای انضباطی مدرسه ارجاع می‌شود. تصمیم شورا باید کتبی، مستند و قابل اعتراض باشد.",
      references: ["آیین‌نامه اجرایی مدارس، بخش امتحانات و شوراهای مدرسه"],
      status: "APPROVED" as const,
      signed: true,
    },
  });

  await ensureCase(prisma, crypto, {
    id: "inq_published_isf",
    tracking: "INQ-1405-000106",
    title: "پرداخت فوق‌العاده رتبه‌بندی در دوره آزمایشی",
    description:
      "حکم رتبه‌بندی صادر شده اما در دوره آزمایشی فوق‌العاده مربوط در حقوق اعمال نشده است. مبنای پرداخت و زمان شروع آن را اعلام فرمایید.",
    categoryId: "cat_employment",
    submitterId: "user_teacher",
    applicantType: "TEACHER",
    province: "اصفهان",
    status: "PUBLISHED",
    assignee: "user_expert2",
    createdAt: ago(40),
    publishedAt: ago(28),
    closedAt: ago(28),
    viewCount: 18,
    usageCount: 3,
    nationalNine: "123450004",
    phone: "09120000004",
    response: {
      text: "اعمال فوق‌العاده رتبه‌بندی تابع تاریخ اجرای حکم و دستورالعمل‌های صندوق و اداره کل امور اداری است. دوره آزمایشی، مانع اصل استحقاق نیست مگر آنکه دستورالعمل سال، شروع پرداخت را به تثبیت وضعیت موکول کرده باشد. منطقه باید مابه‌التفاوت را از تاریخ استحقاق محاسبه کند.",
      references: ["دستورالعمل اجرایی رتبه‌بندی معلمان و بخشنامه‌های امور اداری"],
      status: "APPROVED" as const,
      signed: true,
    },
  });

  await ensureCase(prisma, crypto, {
    id: "inq_rejected",
    tracking: "INQ-1405-000107",
    title: "درخواست رسیدگی به اختلاف ملکی همسایه مدرسه",
    description:
      "بین مدرسه و مالک مجاور بر سر دیوار حیاط اختلاف است و خانواده دانش‌آموز خواسته این اختلاف در سامانه استعلامات حقوقی رسیدگی و رأی صادر شود.",
    categoryId: "cat_other",
    submitterId: "user_citizen",
    applicantType: "PUBLIC",
    province: "فارس",
    status: "REJECTED",
    assignee: "user_expert",
    createdAt: ago(15),
    closedAt: ago(14),
    nationalNine: "123450006",
    phone: "09120000006",
    rejectReason: "OUT_OF_SCOPE",
    rejectNote: "اختلاف ملکی ترافعی در صلاحیت مراجع قضایی است و اداره کل حقوقی رأی ماهوی صادر نمی‌کند.",
    rejectedByRole: "LEGAL_EXPERT",
  });

  await ensureCase(prisma, crypto, {
    id: "inq_expired",
    tracking: "INQ-1405-000108",
    title: "نحوه احتساب سنوات خدمت در منطقه محروم",
    description:
      "چند سال در منطقه محروم تدریس کرده‌ام و می‌خواهم بدانم این مدت در بازنشستگی با چه ضریبی محاسبه می‌شود و کدام گواهی را باید ارائه دهم.",
    categoryId: "cat_employment",
    submitterId: "user_teacher",
    applicantType: "TEACHER",
    province: "خراسان رضوی",
    status: "EXPIRED",
    assignee: "user_expert",
    createdAt: ago(45),
    closedAt: ago(15),
    nationalNine: "123450004",
    phone: "09120000004",
  });

  await ensureCase(prisma, crypto, {
    id: "inq_risk",
    tracking: "INQ-1405-000109",
    title: "ماموریت آموزشی موقت به ستاد استان",
    description:
      "ابلاغ مأموریت موقت به ستاد استان دریافت کرده‌ام اما محل پرداخت حقوق و مرجع ارزشیابی سالانه مشخص نیست. خواهشمند است ترتیب اداری آن اعلام شود.",
    categoryId: "cat_transfer",
    submitterId: "user_teacher",
    applicantType: "TEACHER",
    province: "آذربایجان شرقی",
    status: "IN_REVIEW",
    assignee: "user_expert",
    createdAt: ago(26),
    nationalNine: "123450004",
    phone: "09120000004",
    draft: "بررسی ابلاغ مأموریت و محل پرداخت در جریان است و هنوز برای تأیید مدیرکل ارسال نشده است. متن حاضر صرفاً یادداشت داخلی کارشناس است.",
  });

  await ensureCase(prisma, crypto, {
    id: "inq_dg_reject",
    tracking: "INQ-1405-000110",
    title: "صدور مجوز تدریس خصوصی در وقت اداری",
    description:
      "آیا فرهنگی می‌تواند در ساعات اداری مدرسه به تدریس خصوصی در آموزشگاه بپردازد و اداره مدرسه او را ملزم به حضور کند یا خیر؟",
    categoryId: "cat_admin",
    submitterId: "user_teacher",
    applicantType: "TEACHER",
    province: "اصفهان",
    status: "REJECTED",
    assignee: "user_expert2",
    createdAt: ago(18),
    closedAt: ago(11),
    nationalNine: "123450004",
    phone: "09120000004",
    rejectReason: "INSUFFICIENT_DOCS",
    rejectNote: "بدون ابلاغ پست، برنامه هفتگی و استعلام آموزشگاه، پاسخ قابل اتکا نیست.",
    rejectedByRole: "DIRECTOR_GENERAL",
    response: {
      text: "تدریس خصوصی در وقت اداری با الزام حضور در محل خدمت قابل جمع نیست، مگر مأموریت یا مرخصی ساعتی مصوب وجود داشته باشد.",
      references: ["قانون مدیریت خدمات کشوری، تکالیف ساعت کار کارکنان"],
      status: "REJECTED" as const,
    },
  });

  const publicAnswer = {
    publicTitle: "غیبت در امتحان پایانی و شورا",
    publicQuestion:
      "آیا غیبت دانش‌آموز در امتحان پایانی، بدون ذکر نام و مدرسه، مصداق تخلف انضباطی است و مرجع رسیدگی داخل مدرسه کدام نهاد است؟ این متن بازنویسی‌شده و بدون هویت متقاضی است.",
    publishToFaq: true,
  };
  await prisma.inquiry.updateMany({
    where: { id: "inq_published" },
    data: publicAnswer,
  });
  await prisma.inquiry.updateMany({
    where: { id: "inq_published_isf" },
    data: {
      publicTitle: "فوق‌العاده رتبه‌بندی در دوره آزمایشی",
      publicQuestion:
        "اگر حکم رتبه‌بندی در دوره آزمایشی صادر شود، فوق‌العاده مربوط از چه تاریخی در حقوق قابل محاسبه است و کدام واحد اداری مابه‌التفاوت را اعمال می‌کند؟",
      publishToFaq: true,
    },
  });
  await prisma.inquiry.updateMany({
    where: { id: "inq_pending" },
    data: {
      publicTitle: "انتقال به محل خدمت همسر",
      publicQuestion:
        "شرایط انتقال فرهنگی به استان محل خدمت همسر کارمند دولت چیست و کدام مدارک برای کمیته نقل‌وانتقال لازم است؟ متن بدون نام متقاضی نوشته شده است.",
      publishProposed: true,
    },
  });

  await ensureCase(prisma, crypto, {
    id: "inq_closed",
    tracking: "INQ-1405-000111",
    title: "ذخیره مرخصی استحقاقی استفاده‌نشده",
    description:
      "چند روز از مرخصی استحقاقی سال گذشته را استفاده نکرده‌ام. می‌خواهم بدانم این مانده ذخیره می‌شود یا سوخت می‌گردد و مرجع تأیید کدام کارگزینی است.",
    categoryId: "cat_leave",
    submitterId: "user_teacher",
    applicantType: "TEACHER",
    province: "تهران",
    status: "CLOSED",
    assignee: "user_expert",
    createdAt: ago(9),
    deliveredAt: ago(2),
    closedAt: ago(2),
    closeReason: "ANSWERED_NOT_PUBLISHED",
    publishToFaq: false,
    nationalNine: "123450004",
    phone: "09120000004",
    response: {
      text: "مانده مرخصی استحقاقی طبق مقررات استخدامی تا سقف مجاز ذخیره می‌شود و مازاد آن قابل بازخرید یا سوخت است. کارگزینی منطقه با استناد به فیش آخرین سال، مانده را در حکم سال بعد اعمال می‌کند. این پاسخ فقط برای متقاضی ابلاغ شده و در بانک عمومی منتشر نشده است.",
      references: ["مقررات مرخصی کارکنان آموزش و پرورش"],
      status: "APPROVED" as const,
      signed: true,
    },
    workflow: [
      ["CREATE", null, "SUBMITTED", ago(9), "user_teacher"],
      ["ACCEPT", "SUBMITTED", "IN_REVIEW", ago(7), "user_expert"],
      ["APPROVE", "PENDING_APPROVAL", "APPROVED", ago(2), "user_director"],
      ["CLOSE_ANSWERED", "APPROVED", "CLOSED", ago(2), "user_system"],
    ],
  });

  await ensureCase(prisma, crypto, {
    id: "inq_unpublished",
    tracking: "INQ-1405-000112",
    title: "پاسخ خارج‌شده از بانک پرسش‌ها",
    description:
      "این پرونده یک‌بار منتشر شده و سپس به دلیل اصلاح مقرره از بانک پرسش‌ها خارج شده است. متن متقاضی نباید در نمای عمومی دیده شود.",
    categoryId: "cat_admin",
    submitterId: "user_teacher",
    applicantType: "TEACHER",
    province: "تهران",
    status: "UNPUBLISHED",
    assignee: "user_expert",
    createdAt: ago(30),
    publishedAt: ago(20),
    deliveredAt: ago(20),
    closedAt: ago(3),
    publicTitle: "اصلاح یک مقرره اداری",
    publicQuestion: "پس از تغییر مقرره، پاسخ پیشین بانک پرسش‌ها چگونه از دسترس عمومی خارج می‌شود و آیا متن متقاضی همچنان خصوصی می‌ماند؟",
    publishToFaq: false,
    nationalNine: "123450004",
    phone: "09120000004",
    response: {
      text: "با تغییر مقرره، مدیرکل می‌تواند پاسخ را از بانک خارج کند. متن متقاضی در نمای عمومی قرار نمی‌گیرد و فقط پاسخ ابلاغ‌شده برای صاحب پرونده می‌ماند.",
      references: ["دستورالعمل به‌روزرسانی بانک پرسش‌های حقوقی"],
      status: "APPROVED" as const,
      signed: true,
    },
  });

  await ensureCase(prisma, crypto, {
    id: "inq_loop",
    tracking: "INQ-1405-000113",
    title: "بازگشت نسخه اول و تأیید نسخه دوم",
    description:
      "پرسش درباره ترتیب اعتراض به کسر حقوق است. نسخه نخست برای اصلاح بازگشت و نسخه دوم پس از تکمیل منبع تأیید و منتشر شد.",
    categoryId: "cat_admin",
    submitterId: "user_teacher",
    applicantType: "TEACHER",
    province: "تهران",
    status: "PUBLISHED",
    assignee: "user_expert",
    createdAt: ago(14),
    publishedAt: ago(3),
    deliveredAt: ago(3),
    closedAt: ago(3),
    revisionCount: 1,
    publicTitle: "ترتیب اعتراض به کسر حقوق",
    publicQuestion:
      "اگر کسر حقوق اعمال شده باشد، ترتیب اعتراض اداری و مرجع رسیدگی، بدون ذکر نام شخص، کدام است؟ این متن برای بانک پرسش‌ها بازنویسی شده است.",
    publishToFaq: true,
    nationalNine: "123450004",
    phone: "09120000004",
    response: {
      text: "اعتراض نخست به کارگزینی منطقه داده می‌شود و در صورت رد، پرونده با مستندات به اداره کل امور اداری استان می‌رود. نسخه دوم این پاسخ پس از اصلاح منبع قانونی تأیید شد.",
      references: ["دستورالعمل رسیدگی به اعتراضات حقوقی کارکنان"],
      status: "APPROVED" as const,
      signed: true,
    },
    workflow: [
      ["CREATE", null, "SUBMITTED", ago(14), "user_teacher"],
      ["RETURN", "PENDING_APPROVAL", "RETURNED", ago(8), "user_director"],
      ["SUBMIT_FOR_APPROVAL", "RETURNED", "PENDING_APPROVAL", ago(5), "user_expert"],
      ["APPROVE", "PENDING_APPROVAL", "APPROVED", ago(3), "user_director"],
      ["PUBLISH", "APPROVED", "PUBLISHED", ago(3), "user_system"],
    ],
  });

  const loop = await prisma.inquiry.findUnique({ where: { id: "inq_loop" }, include: { responses: true } });
  if (loop && loop.responses.length === 1) {
    await prisma.responseVersion.updateMany({
      where: { inquiryId: loop.id, approvalStatus: "APPROVED" },
      data: { version: 2 },
    });
    await prisma.responseVersion.create({
      data: {
        inquiryId: loop.id,
        version: 1,
        text: "نسخه نخست ناقص بود و بدون ماده مشخص نوشته شد.",
        references: ["پیش‌نویس"],
        expertId: "user_expert",
        approvalStatus: "RETURNED",
        isLocked: true,
        returnNote: "ماده مرتبط با اعتراض را در متن بیاورید.",
        returnReason: "NEEDS_REVISION",
        createdAt: ago(8),
      },
    });
  }
  const unpublished = await prisma.inquiry.findUnique({ where: { id: "inq_unpublished" } });
  if (unpublished && !unpublished.unpublishReason) {
    await prisma.inquiry.update({
      where: { id: unpublished.id },
      data: { unpublishReason: "LAW_CHANGED", unpublishNote: "مقرره مبنای پاسخ تغییر کرده و متن عمومی کنار گذاشته شد." },
    });
  }

  const published = await prisma.inquiry.findUnique({ where: { id: "inq_published" } });
  if (published) {
    const comment = await prisma.comment.findFirst({ where: { inquiryId: published.id, userId: "user_student" } });
    if (!comment) {
      await prisma.comment.create({
        data: {
          inquiryId: published.id,
          userId: "user_student",
          type: "NORMAL",
          text: "توضیح درباره شورای مدرسه برای ما روشن بود.",
          status: "APPROVED",
          decidedAt: ago(10),
          decidedById: "user_expert",
        },
      });
      await prisma.comment.create({
        data: {
          inquiryId: published.id,
          userId: "user_teacher",
          type: "SUPPLEMENTARY",
          text: "اگر غیبت با گواهی پزشکی باشد، آیا همچنان به شورا می‌رود؟",
          status: "PENDING_EXPERT",
        },
      });
      await prisma.rating.create({ data: { inquiryId: published.id, userId: "user_student", helpful: true } });
    }
  }

  const failed = await prisma.pargarMessage.findUnique({ where: { idempotencyKey: "seed:failed" } });
  if (!failed) {
    await prisma.pargarMessage.create({
      data: {
        inquiryId: "inq_published_isf",
        direction: "OUTBOUND",
        idempotencyKey: "seed:failed",
        payloadHash: "seed",
        payload: { trackingCode: "INQ-1405-000106", title: "رتبه‌بندی" },
        status: "FAILED",
        retryCount: 1,
        lastError: "سرویس پرگار در دسترس نیست",
      },
    });
  }

  await prisma.counter.upsert({
    where: { id: "inq-1405" },
    create: { id: "inq-1405", value: 200 },
    update: { value: { increment: 0 } },
  });

  const hasNotice = await prisma.notification.findFirst({ where: { recipientId: "user_director", eventCode: "INQUIRY_PENDING_REVIEW" } });
  if (!hasNotice) {
    await prisma.notification.create({
      data: {
        recipientId: "user_director",
        eventCode: "INQUIRY_PENDING_REVIEW",
        channel: "IN_APP",
        status: "SENT",
        title: "استعلام در انتظار تأیید",
        body: "پرونده INQ-1405-000103 برای تأیید مدیرکل ارسال شد.",
        inquiryId: "inq_pending",
      },
    });
    await prisma.notification.create({
      data: {
        recipientId: "user_expert",
        eventCode: "INQUIRY_SUBMITTED",
        channel: "IN_APP",
        status: "SENT",
        title: "استعلام جدید",
        body: "استعلام INQ-1405-000101 در کارتابل ثبت شد.",
        inquiryId: "inq_submitted",
      },
    });
  }

  if ((await prisma.auditLog.count()) === 0) {
    await prisma.$transaction((tx) =>
      audit.record(tx, {
        actionType: "SEED",
        userId: "user_system",
        entity: "System",
        entityId: "seed",
        payload: { note: "داده‌های نمونه محیط نمایشی" },
      }),
    );
  }
}

function person(
  id: string,
  username: string,
  fullName: string,
  role: "ADMIN" | "DIRECTOR_GENERAL" | "LEGAL_EXPERT" | "TEACHER" | "STUDENT" | "PUBLIC" | "AUDITOR",
  scope: "NATIONAL" | "PROVINCE",
  province: string | null,
  nine: string,
) {
  return { id, username, fullName, role, scope, province, nine, phone: `0912${nine.slice(-7)}` };
}

async function ensureCase(
  prisma: PrismaClient,
  crypto: CryptoService,
  input: {
    id: string;
    tracking: string;
    title: string;
    description: string;
    categoryId: string;
    submitterId: string;
    applicantType: "TEACHER" | "STUDENT" | "PUBLIC" | "HEIR" | "STAFF";
    province: string;
    status: "SUBMITTED" | "IN_REVIEW" | "PENDING_APPROVAL" | "RETURNED" | "PUBLISHED" | "REJECTED" | "EXPIRED" | "CLOSED" | "UNPUBLISHED";
    publicTitle?: string;
    publicQuestion?: string;
    publishToFaq?: boolean;
    closeReason?: string;
    deliveredAt?: Date;
    assignee?: string;
    createdAt: Date;
    publishedAt?: Date;
    closedAt?: Date;
    stepStartedAt?: Date;
    nationalNine: string;
    phone: string;
    viewCount?: number;
    usageCount?: number;
    revisionCount?: number;
    rejectReason?: string;
    rejectNote?: string;
    rejectedByRole?: "LEGAL_EXPERT" | "DIRECTOR_GENERAL";
    draft?: string;
    response?: {
      text: string;
      references: string[];
      status: "DRAFT" | "SUBMITTED" | "APPROVED" | "RETURNED" | "REJECTED";
      returnNote?: string;
      returnReason?: string;
      signed?: boolean;
    };
    workflow?: Array<[string, string | null, string, Date, string]>;
  },
) {
  const exists = await prisma.inquiry.findUnique({ where: { id: input.id } });
  if (exists) return;
  const national = buildNationalCode(input.nationalNine);
  const stepStart = input.stepStartedAt ?? input.createdAt;
  await prisma.inquiry.create({
    data: {
      id: input.id,
      trackingCode: input.tracking,
      title: input.title,
      description: input.description,
      searchText: `${input.title} ${input.description}`,
      categoryId: input.categoryId,
      submitterId: input.submitterId,
      applicantType: input.applicantType,
      province: input.province,
      phoneEnc: crypto.encrypt(input.phone),
      phoneBlind: crypto.blindIndex(input.phone),
      nationalCodeEnc: crypto.encrypt(national),
      nationalCodeBlind: crypto.blindIndex(national),
      source: "PORTAL",
      status: input.status,
      assignedExpertId: input.assignee ?? null,
      createdAt: input.createdAt,
      publishedAt: input.publishedAt,
      closedAt: input.closedAt,
      deliveredAt: input.deliveredAt,
      publicTitle: input.publicTitle,
      publicQuestion: input.publicQuestion,
      publishToFaq: input.publishToFaq,
      publishProposed: Boolean(input.publicTitle),
      closeReason: input.closeReason,
      viewCount: input.viewCount ?? 0,
      usageCount: input.usageCount ?? 0,
      revisionCount: input.revisionCount ?? 0,
      rejectReason: input.rejectReason,
      rejectNote: input.rejectNote,
      rejectedByRole: input.rejectedByRole,
      stepStartedAt: stepStart,
      stepDueAt: new Date(stepStart.getTime() + 48 * 3600_000),
      remindersSent: input.status === "PENDING_APPROVAL" ? 1 : 0,
    },
  });
  const steps = input.workflow ?? [
    ["CREATE", null, "SUBMITTED", input.createdAt, input.submitterId] as [string, string | null, string, Date, string],
  ];
  for (const [action, fromStatus, toStatus, createdAt, actorId] of steps) {
    await prisma.workflowLog.create({
      data: { id: randomUUID(), inquiryId: input.id, action, fromStatus, toStatus, actorId, createdAt },
    });
  }
  if (input.draft) {
    await prisma.responseVersion.create({
      data: {
        inquiryId: input.id,
        version: 1,
        text: input.draft,
        references: [],
        expertId: input.assignee ?? "user_expert",
        approvalStatus: "DRAFT",
      },
    });
  }
  if (input.response && input.assignee) {
    await prisma.responseVersion.create({
      data: {
        inquiryId: input.id,
        version: 1,
        text: input.response.text,
        references: input.response.references,
        expertId: input.assignee,
        approvalStatus: input.response.status,
        isLocked: input.response.status !== "DRAFT",
        returnNote: input.response.returnNote,
        returnReason: input.response.returnReason,
        signedAt: input.response.signed ? input.publishedAt ?? input.closedAt ?? new Date() : null,
        signature: input.response.signed
          ? { provider: "mock-pki", algorithm: "MOCK-SHA256", value: "seed-signature", signedAt: new Date().toISOString() }
          : undefined,
      },
    });
  }
}

if (require.main === module) {
  const prisma = new PrismaClient();
  const crypto = new CryptoService();
  runSeed(prisma, crypto)
    .then(() => prisma.$disconnect())
    .catch(async (error) => {
      console.error(error);
      await prisma.$disconnect();
      process.exit(1);
    });
}
