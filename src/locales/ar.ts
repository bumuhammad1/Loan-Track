import type { PaymentMethod, RelationKey, TransactionCategory } from '../types/ledger';

export interface LocaleMessages {
  langCode: 'ar' | 'en';
  dir: 'rtl' | 'ltr';
  switchLangLabel: string;
  switchLangAria: string;

  app: {
    title: string;
    subtitle: string;
    checkingAuth: string;
    navPeople: string;
    navReports: string;
    newOperation: string;
    shortOperation: string;
    toggleDark: string;
    toggleLight: string;
    accountMenu: string;
    personalAccount: string;
    copyMobileLink: string;
    copyMobileLinkSuccess: string;
    copyMobileLinkError: string;
    reportsAndSettings: string;
    signOut: string;
  };

  auth: {
    tagline: string;
    heroTitle: string;
    heroDesc: string;
    ctaIdle: string;
    ctaLoading: string;
    signInBtn: string;
    signingInBtn: string;
    errPopupClosed: string;
    errPopupBlocked: string;
    errGeneric: string;
    sampleHeader: string;
    sampleName: string;
    sampleNetLabel: string;
    sampleNetAmount: string;
    sampleRow1Title: string;
    sampleRow1Sub: string;
    sampleRow1Amt: string;
    sampleRow1Bal: string;
    sampleRow2Title: string;
    sampleRow2Sub: string;
    sampleRow2Amt: string;
    sampleRow2Bal: string;
    sampleRow3Title: string;
    sampleRow3Sub: string;
    sampleRow3Amt: string;
    sampleRow3Bal: string;
    sampleFooterLeft: string;
    sampleFooterRight: string;
    feat1Title: string;
    feat1Desc: string;
    feat2Title: string;
    feat2Desc: string;
    feat3Title: string;
    feat3Desc: string;
  };

  kpi: {
    overviewTitle: string;
    owedToMeTitle: string;
    iOweTitle: string;
    netBalanceTitle: string;
    cashflowTitle: string;
    owedShort: string;
    oweShort: string;
    netShort: string;
    countAt: (n: number) => string;
    countTo: (n: number) => string;
    netForMe: string;
    netOnMe: string;
    netBalanced: string;
    outLabel: string;
    inLabel: string;
    peopleCount: (n: number) => string;
    txCount: (n: number) => string;
    multiCurrencyTag: (n: number) => string;
  };

  directory: {
    searchPlaceholder: string;
    sortRecent: string;
    sortHighestOwed: string;
    sortHighestDebt: string;
    sortName: string;
    cardsViewAria: string;
    tableViewAria: string;
    addPerson: string;
    shortAddPerson: string;
    filterAll: string;
    filterOwedToMe: string;
    filterIOwe: string;
    filterSettled: string;
    filterOverdue: string;
    filterArchived: string;
    emptyTitle: string;
    emptyDesc: string;
    addFirstPerson: string;
    recordDirectOp: string;
    noMatches: string;
    colPerson: string;
    colStatus: string;
    colOut: string;
    colIn: string;
    colNet: string;
    colLastActivity: string;
    colActions: string;
    statusOverdue: string;
    statusOwedToMe: string;
    statusIOwe: string;
    statusSettled: string;
    prefixForMe: string;
    prefixOnMe: string;
    cardOwedToMe: string;
    cardIOwe: string;
    cardSettled: string;
    cardOutPrefix: string;
    cardInPrefix: string;
    lastOpPrefix: string;
    noOpsYet: string;
    overduePrefix: string;
    duePrefix: string;
    viewStatement: string;
    openCard: string;
    actionGive: string;
    actionReceive: string;
    editCard: string;
    cardOptionsAria: string;
    personFallback: string;
  };

  personModal: {
    addTitle: string;
    editTitle: string;
    desc: string;
    nameLabel: string;
    namePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    phoneHint: string;
    relationLabel: string;
    currencyLabel: string;
    dueDateLabel: string;
    notesLabel: string;
    notesPlaceholder: string;
    archiveLabel: string;
    cancel: string;
    saving: string;
    saveChanges: string;
    createCard: string;
    errNameRequired: string;
    errSaveFailed: string;
    toastCreated: string;
    toastUpdated: string;
  };

  txModal: {
    addTitle: string;
    editTitle: string;
    desc: string;
    directionLabel: string;
    giveTitle: string;
    giveHint: string;
    receiveTitle: string;
    receiveHint: string;
    personLabel: string;
    selectRegistered: string;
    addNewPerson: string;
    newPersonPlaceholder: string;
    newPersonCurrencyLabel: string;
    choosePersonPlaceholder: string;
    amountLabel: string;
    currentBalance: string;
    projectedBalance: string;
    noteGivenLabel: string;
    noteReceivedLabel: string;
    noteGivenPlaceholder: string;
    noteReceivedPlaceholder: string;
    categoryLabel: string;
    paymentMethodLabel: string;
    occurredAtLabel: string;
    dueDateLabel: string;
    cancel: string;
    saving: string;
    updateBtn: string;
    confirmBtn: string;
    errInvalidAmount: string;
    errMaxAmount: string;
    errPersonRequired: string;
    errQuickPersonFailed: string;
    errSaveFailed: string;
    toastAdded: string;
    toastUpdated: string;
  };

  detail: {
    backToPeople: string;
    copyStatement: string;
    copyShort: string;
    copySuccess: string;
    copyError: string;
    whatsapp: string;
    moreOptionsAria: string;
    editPerson: string;
    exportCsv: string;
    printStatement: string;
    settleAccount: string;
    deletePerson: string;
    statusOwedToMe: string;
    statusIOwe: string;
    statusSettled: string;
    totalGivenLabel: string;
    totalReceivedLabel: string;
    btnGive: string;
    btnReceive: string;
    settlePrompt: string;
    settleLink: string;
    ledgerTitle: (name: string) => string;
    ledgerDesc: string;
    searchPlaceholder: string;
    emptyTitle: (name: string) => string;
    emptyDesc: string;
    noSearchMatch: (q: string) => string;
    colOpAndReason: string;
    colDateAndMethod: string;
    colOut: string;
    colIn: string;
    colRemaining: string;
    colActions: string;
    noNote: string;
    balForMe: string;
    balOnMe: string;
    balSettled: string;
    editBtn: string;
    deleteBtn: string;
    settleDialogTitle: (name: string) => string;
    settleDialogDesc: (amt: string) => string;
    confirmSettle: string;
    settling: string;
    settleSuccess: (name: string) => string;
    settleError: string;
    deletePersonTitle: (name: string) => string;
    deletePersonDesc: (count: number) => string;
    deleteForever: string;
    deleting: string;
    deletePersonSuccess: (name: string) => string;
    deletePersonError: string;
    deleteTxTitle: string;
    deleteTxDesc: string;
    deleteTxBtn: string;
    deleteTxSuccess: string;
    deleteTxError: string;
    archivedTag: string;
    cancel: string;
  };

  reports: {
    syncTitle: string;
    syncDescPrefix: string;
    syncDescSuffix: string;
    copyAppUrl: string;
    copyAppUrlSuccess: string;
    exportAllCsv: string;
    exportAllCsvSuccess: string;
    defaultCurrencyTitle: string;
    defaultCurrencyDesc: string;
    defaultCurrencyUpdated: string;
    defaultCurrencyError: string;
    cashflowTitle: string;
    cashflowDesc: string;
    outLegend: string;
    inLegend: string;
    categoryTitle: (currency: string) => string;
    dueTitle: string;
    dueDesc: string;
    noDueDates: string;
    overdueLabel: string;
    dueDateLabel: string;
    currencyBreakdownTitle: string;
    archivedExcludedNote: (count: number) => string;
    noDataYet: string;
    forMeCount: string;
    onMeCount: string;
    forMeLabel: string;
    onMeLabel: string;
    netLabel: string;
    globalFeedTitle: string;
    globalFeedDesc: string;
    globalSearchPlaceholder: string;
    noFeedMatches: string;
    deletedPerson: string;
    colPerson: string;
    colOp: string;
    colNote: string;
    colDetails: string;
    colAmount: string;
  };

  categories: Record<TransactionCategory, string>;
  paymentMethods: Record<PaymentMethod, string>;
  relations: Record<RelationKey, string>;

  whatsapp: {
    greeting: (name: string) => string;
    owedToMe: (amt: string) => string;
    iOwe: (amt: string) => string;
    settled: (amt: string) => string;
    totals: (given: string, received: string) => string;
    dueDate: (date: string) => string;
    recentHeading: string;
    gaveYou: string;
    receivedFromYou: string;
    balForMe: (amt: string) => string;
    balOnMe: (amt: string) => string;
    balSettled: string;
  };

  csv: {
    headers: string[];
    unknownPerson: string;
    dirGiven: string;
    dirReceived: string;
  };

  errorBoundary: {
    quotaTitle: string;
    genericTitle: string;
    quotaDesc: string;
    genericDesc: string;
    reloadBtn: string;
    unexpected: string;
  };
}

export const arMessages: LocaleMessages = {
  langCode: 'ar',
  dir: 'rtl',
  switchLangLabel: 'EN',
  switchLangAria: 'Switch to English',

  app: {
    title: 'دفتر القروض',
    subtitle: 'سجل شخصي للديون والقروض بعملات متعددة',
    checkingAuth: 'جاري التحقق من الحساب...',
    navPeople: 'الأشخاص والبطاقات',
    navReports: 'التقارير والمزامنة',
    newOperation: 'عملية جديدة',
    shortOperation: 'عملية',
    toggleDark: 'تفعيل الوضع الداكن',
    toggleLight: 'تفعيل الوضع الفاتح',
    accountMenu: 'قائمة الحساب',
    personalAccount: 'حسابك الشخصي',
    copyMobileLink: 'نسخ رابط الموقع للجوال',
    copyMobileLinkSuccess: 'تم نسخ رابط الموقع لفتحه من الجوال',
    copyMobileLinkError: 'تعذّر نسخ الرابط',
    reportsAndSettings: 'التقارير والإعدادات',
    signOut: 'تسجيل الخروج',
  },

  auth: {
    tagline: 'سجل ديون شخصي · كشف بنكي لكل شخص · عملات متعددة',
    heroTitle: 'بطاقة بنكية مستقلة لكل شخص، وحساب دقيق لكل عملة ومبلغ',
    heroDesc:
      'تتبع المبالغ الخارجة منك (أعطيته) والداخلة إليك (أعطاني) بأي عملة تختارها مع سبب كل عملية، وافتح دفترك من أي جوال في العالم عبر بريدك.',
    ctaIdle: 'تسجيل الدخول وربط الإيميل',
    ctaLoading: 'جاري الربط بحسابك...',
    signInBtn: 'دخول بحساب Google',
    signingInBtn: 'جاري الدخول...',
    errPopupClosed: 'تم إغلاق نافذة تسجيل الدخول قبل الإتمام.',
    errPopupBlocked: 'المتصفح منع النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة ثم المحاولة مجدداً.',
    errGeneric: 'تعذّر تسجيل الدخول بحساب Google. حاول مرة أخرى.',
    sampleHeader: 'كشف حساب شخص',
    sampleName: 'أحمد خالد',
    sampleNetLabel: 'الصافي لي عنده',
    sampleNetAmount: '$600',
    sampleRow1Title: 'أعطيته · سلفة صيانة',
    sampleRow1Sub: 'خروج منك · تحويل بنكي',
    sampleRow1Amt: '$300',
    sampleRow1Bal: 'الرصيد: لي $600',
    sampleRow2Title: 'أعطاني · دفعة مستردة',
    sampleRow2Sub: 'دخول إليك · كاش',
    sampleRow2Amt: '$200',
    sampleRow2Bal: 'الرصيد: لي $300',
    sampleRow3Title: 'أعطيته · قرض شخصي',
    sampleRow3Sub: 'خروج منك · تحويل بنكي',
    sampleRow3Amt: '$500',
    sampleRow3Bal: 'الرصيد: لي $500',
    sampleFooterLeft: 'بياناتك محمية بحسابك',
    sampleFooterRight: 'مزامنة فورية بين الأجهزة',
    feat1Title: 'كشف بنكي لكل شخص',
    feat1Desc: 'عند فتح بطاقة الشخص تظهر عملياته فقط مع توضيح الصادر والوارد والرصيد بعد كل حركة.',
    feat2Title: 'مربوط ببريدك السحابي',
    feat2Desc: 'سجل الدخول من أي مكان في العالم بنفس بريد Google لتصل لكل حساباتك لحظياً.',
    feat3Title: 'متعدد العملات واللغات',
    feat3Desc: 'اختر العملة المناسبة لكل شخص وأرقام الجوال الدولية مع مشاركة الكشف عبر واتساب.',
  },

  kpi: {
    overviewTitle: 'ملخص الأرصدة',
    owedToMeTitle: 'الباقي يدفعون لي',
    iOweTitle: 'الإجمالي اللي بدفع',
    netBalanceTitle: 'صافي الرصيد',
    cashflowTitle: 'حركة السيولة',
    owedShort: 'يدفعون لي',
    oweShort: 'بدفع لهم',
    netShort: 'الصافي',
    countAt: (n) => `عند ${n} ${n === 1 ? 'شخص' : 'أشخاص'}`,
    countTo: (n) => `لـ ${n} ${n === 1 ? 'شخص' : 'أشخاص'}`,
    netForMe: 'الصافي لصالحك',
    netOnMe: 'الصافي عليك',
    netBalanced: 'الحسابات متوازنة',
    outLabel: 'خروج (أعطيته)',
    inLabel: 'دخول (أعطاني)',
    peopleCount: (n) => `${n} ${n === 1 ? 'شخص' : 'أشخاص'}`,
    txCount: (n) => `${n} عملية`,
    multiCurrencyTag: (n) => `${n} عملات`,
  },

  directory: {
    searchPlaceholder: 'ابحث بالاسم، الجوال، أو سبب القرض...',
    sortRecent: 'الأحدث نشاطاً',
    sortHighestOwed: 'الأعلى مبلغاً لي',
    sortHighestDebt: 'الأعلى مبلغاً علي',
    sortName: 'الاسم أبجدياً',
    cardsViewAria: 'عرض البطاقات',
    tableViewAria: 'عرض الجدول',
    addPerson: 'إضافة شخص',
    shortAddPerson: 'شخص',
    filterAll: 'الكل',
    filterOwedToMe: 'لي عندهم',
    filterIOwe: 'علي لهم',
    filterSettled: 'مصفّى',
    filterOverdue: 'متأخر',
    filterArchived: 'المؤرشفة',
    emptyTitle: 'ابدأ بفتح أول بطاقة شخص',
    emptyDesc:
      'أنشئ بطاقة لكل شخص بالعملة التي تختارها، وسجّل أي مبلغ يخرج منك أو يدخل إليك مع كتابة السبب ليحسب لك الموقع الصافي تلقائياً.',
    addFirstPerson: 'إضافة أول شخص',
    recordDirectOp: 'تسجيل عملية مباشرة',
    noMatches: 'لا توجد بطاقات تطابق التصفية أو البحث الحالي.',
    colPerson: 'الشخص',
    colStatus: 'الحالة',
    colOut: 'خروج (أعطيته)',
    colIn: 'دخول (أعطاني)',
    colNet: 'الصافي المتبقي',
    colLastActivity: 'آخر عملية',
    colActions: 'إجراءات',
    statusOverdue: 'متأخر عن السداد',
    statusOwedToMe: 'مستحق لي',
    statusIOwe: 'مستحق له',
    statusSettled: 'مصفّى',
    prefixForMe: 'لي ',
    prefixOnMe: 'علي ',
    cardOwedToMe: 'مستحق لي عنده',
    cardIOwe: 'مستحق له عندي',
    cardSettled: 'الحساب مصفّى',
    cardOutPrefix: 'خروج',
    cardInPrefix: 'دخول',
    lastOpPrefix: 'آخر عملية:',
    noOpsYet: 'لا توجد عمليات مسجلة بعد',
    overduePrefix: 'متأخر: ',
    duePrefix: 'السداد: ',
    viewStatement: 'كشف الحساب',
    openCard: 'فتح البطاقة',
    actionGive: 'خروج · أنا أعطيته',
    actionReceive: 'دخول · هو أعطاني',
    editCard: 'تعديل البطاقة',
    cardOptionsAria: 'خيارات البطاقة',
    personFallback: 'شخص',
  },

  personModal: {
    addTitle: 'إضافة بطاقة شخص جديد',
    editTitle: 'تعديل بطاقة الشخص',
    desc: 'أنشئ بطاقة حساب مستقلة بالعملة التي تختارها لحفظ جميع العمليات والملاحظات الخاصة بهذا الشخص.',
    nameLabel: 'اسم الشخص',
    namePlaceholder: 'اكتب اسم الشخص...',
    phoneLabel: 'رقم الجوال الدولي (لواتساب)',
    phonePlaceholder: '+1 555 123 4567',
    phoneHint: 'أدخل الرقم مع رمز الدولة لفتح واتساب مباشرة',
    relationLabel: 'العلاقة / الصفة',
    currencyLabel: 'العملة',
    dueDateLabel: 'موعد السداد المتوقع',
    notesLabel: 'ملاحظات عامة عن الحساب',
    notesPlaceholder: 'مثال: حساب مشترك أو قرض شخصي...',
    archiveLabel: 'أرشفة هذه البطاقة (إخفاؤها من القائمة النشطة)',
    cancel: 'إلغاء',
    saving: 'جاري الحفظ...',
    saveChanges: 'حفظ التعديلات',
    createCard: 'إنشاء البطاقة',
    errNameRequired: 'يرجى كتابة اسم الشخص.',
    errSaveFailed: 'تعذّر حفظ بيانات الشخص. يرجى المحاولة مرة أخرى.',
    toastCreated: 'تم إنشاء بطاقة الشخص بنجاح',
    toastUpdated: 'تم تحديث بطاقة الشخص',
  },

  txModal: {
    addTitle: 'تسجيل عملية مالية',
    editTitle: 'تعديل العملية المالية',
    desc: 'اختر حركة المبلغ (أعطيته أو أعطاني) مع كتابة السبب ليتم تحديث الرصيد تلقائياً.',
    directionLabel: 'نوع الحركة',
    giveTitle: 'خروج · أعطيته',
    giveHint: 'يزيد حسابه لك (أو يسدد دينك له)',
    receiveTitle: 'دخول · أعطاني',
    receiveHint: 'يُخصم من حسابه (أو يزيد دينك له)',
    personLabel: 'الشخص',
    selectRegistered: 'اختيار شخص مسجل',
    addNewPerson: 'إضافة شخص جديد',
    newPersonPlaceholder: 'اكتب اسم الشخص الجديد...',
    newPersonCurrencyLabel: 'عملة الشخص الجديد',
    choosePersonPlaceholder: 'اختر الشخص',
    amountLabel: 'المبلغ',
    currentBalance: 'الرصيد الحالي',
    projectedBalance: 'الرصيد بعد العملية',
    noteGivenLabel: 'ملاحظة: ليش عطيته؟',
    noteReceivedLabel: 'ملاحظة: ليش أعطاني؟',
    noteGivenPlaceholder: 'مثال: سلفة صيانة، فاتورة، أو مصاريف...',
    noteReceivedPlaceholder: 'مثال: رد جزء من القرض السابق، أو سلفة أخذتها منه...',
    categoryLabel: 'التصنيف',
    paymentMethodLabel: 'وسيلة التحويل / الدفع',
    occurredAtLabel: 'تاريخ ووقت العملية',
    dueDateLabel: 'موعد السداد (اختياري)',
    cancel: 'إلغاء',
    saving: 'جاري الحفظ...',
    updateBtn: 'تحديث العملية',
    confirmBtn: 'تأكيد العملية',
    errInvalidAmount: 'يرجى إدخال مبلغ صحيح أكبر من صفر.',
    errMaxAmount: 'المبلغ يتجاوز الحد الأقصى المسموح به.',
    errPersonRequired: 'يرجى اختيار الشخص أو كتابة اسم شخص جديد.',
    errQuickPersonFailed: 'تعذّر إضافة الشخص الجديد.',
    errSaveFailed: 'تعذّر تسجيل العملية. تأكد من اتصالك بالإنترنت وحاول مجدداً.',
    toastAdded: 'تم تسجيل العملية وتحديث الرصيد',
    toastUpdated: 'تم تحديث العملية المالية',
  },

  detail: {
    backToPeople: 'الأشخاص',
    copyStatement: 'نسخ الكشف',
    copyShort: 'نسخ',
    copySuccess: 'تم نسخ كشف الحساب إلى الحافظة',
    copyError: 'تعذّر نسخ كشف الحساب',
    whatsapp: 'واتساب',
    moreOptionsAria: 'المزيد من الخيارات',
    editPerson: 'تعديل بيانات الشخص',
    exportCsv: 'تصدير CSV / Excel',
    printStatement: 'طباعة كشف الحساب',
    settleAccount: 'تصفية الحساب بالكامل',
    deletePerson: 'حذف بطاقة الشخص',
    statusOwedToMe: 'مستحق لي عنده (يدفع لي)',
    statusIOwe: 'مستحق له عندي (أنا أدفع)',
    statusSettled: 'الحساب مصفّى بالكامل',
    totalGivenLabel: 'إجمالي ما أعطيته (خروج)',
    totalReceivedLabel: 'إجمالي ما أعطاني (دخول)',
    btnGive: 'خروج · أعطيته',
    btnReceive: 'دخول · أعطاني',
    settlePrompt: 'هل تم سداد المبلغ المتبقي بالكامل؟',
    settleLink: 'تصفية الحساب',
    ledgerTitle: (name) => `كشف حساب ${name} فقط`,
    ledgerDesc: 'جميع العمليات مرتبة مع الرصيد المتبقي بعد كل حركة',
    searchPlaceholder: 'بحث في الملاحظات أو المبلغ...',
    emptyTitle: (name) => `لا توجد عمليات مسجلة مع ${name} حتى الآن`,
    emptyDesc: 'سجّل أول مبلغ أعطيته له أو استلمته منه مع كتابة السبب.',
    noSearchMatch: (q) => `لا توجد عمليات تطابق البحث "${q}"`,
    colOpAndReason: 'العملية والسبب',
    colDateAndMethod: 'التاريخ والوسيلة',
    colOut: 'خروج (أعطيته)',
    colIn: 'دخول (أعطاني)',
    colRemaining: 'الرصيد المتبقي',
    colActions: 'إجراءات',
    noNote: 'بدون ملاحظة',
    balForMe: 'لي',
    balOnMe: 'علي',
    balSettled: 'مصفّى',
    editBtn: 'تعديل',
    deleteBtn: 'حذف',
    settleDialogTitle: (name) => `تصفية حساب ${name}`,
    settleDialogDesc: (amt) =>
      `سيتم تسجيل عملية سداد تلقائية بقيمة ${amt} ليصبح صافي الحساب صفراً.`,
    confirmSettle: 'تأكيد التصفية',
    settling: 'جاري التصفية...',
    settleSuccess: (name) => `تمت تصفية حساب ${name} بالكامل`,
    settleError: 'تعذّر تصفية الحساب. حاول مرة أخرى.',
    deletePersonTitle: (name) => `حذف بطاقة ${name}؟`,
    deletePersonDesc: (count) =>
      `هذا الإجراء نهائي ولا يمكن التراجع عنه، وسيتم حذف البطاقة وجميع العمليات المسجلة لها (${count} عملية).`,
    deleteForever: 'حذف نهائي',
    deleting: 'جاري الحذف...',
    deletePersonSuccess: (name) => `تم حذف بطاقة ${name}`,
    deletePersonError: 'تعذّر حذف بطاقة الشخص. حاول مرة أخرى.',
    deleteTxTitle: 'حذف هذه العملية؟',
    deleteTxDesc: 'سيتم حذف العملية وإعادة احتساب الرصيد المتبقي تلقائياً.',
    deleteTxBtn: 'حذف العملية',
    deleteTxSuccess: 'تم حذف العملية وتحديث الرصيد',
    deleteTxError: 'تعذّر حذف العملية. حاول مرة أخرى.',
    archivedTag: 'مؤرشف',
    cancel: 'إلغاء',
  },

  reports: {
    syncTitle: 'المزامنة والوصول من أي جوال',
    syncDescPrefix: 'حسابك مربوط بالبريد الإلكتروني',
    syncDescSuffix: 'افتح الموقع من أي جوال في العالم وسجل الدخول بنفس البريد.',
    copyAppUrl: 'نسخ رابط الموقع للجوال',
    copyAppUrlSuccess: 'تم نسخ رابط الموقع — افتحه من أي جوال وسجل بنفس البريد',
    exportAllCsv: 'نسخة احتياطية كاملة (Excel / CSV)',
    exportAllCsvSuccess: 'تم تنزيل النسخة الاحتياطية (CSV)',
    defaultCurrencyTitle: 'العملة الافتراضية للبطاقات الجديدة',
    defaultCurrencyDesc: 'تُختار مبدئياً عند إضافة شخص جديد ويمكنك تغيير العملة في أي وقت لكل شخص.',
    defaultCurrencyUpdated: 'تم تحديث العملة الافتراضية',
    defaultCurrencyError: 'تعذّر تحديث العملة الافتراضية. حاول مرة أخرى.',
    cashflowTitle: 'حركة السيولة (خروج ودخول) آخر 6 أشهر',
    cashflowDesc: 'مقارنة المبالغ الخارجة منك (أعطيته) والمبالغ الداخلة إليك (أعطاني) للبطاقات النشطة',
    outLegend: 'خروج منك (أعطيته)',
    inLegend: 'دخول إليك (أعطاني)',
    categoryTitle: (currency) => `التوزيع حسب السبب والتصنيف (${currency})`,
    dueTitle: 'تذكيرات مواعيد السداد',
    dueDesc: 'الأشخاص النشطون المرتبطون بموعد سداد وحسابهم غير مصفّى',
    noDueDates: 'لا توجد مواعيد سداد قادمة أو متأخرة حالياً.',
    overdueLabel: 'متأخر: ',
    dueDateLabel: 'موعد السداد: ',
    currencyBreakdownTitle: 'الإجماليات حسب العملة (البطاقات النشطة)',
    archivedExcludedNote: (count) => `مستثنى ${count} بطاقة مؤرشفة من الإجماليات النشطة`,
    noDataYet: 'لا توجد بيانات كافية بعد.',
    forMeCount: 'لي عند',
    onMeCount: 'علي لـ',
    forMeLabel: 'لي:',
    onMeLabel: 'علي:',
    netLabel: 'الصافي:',
    globalFeedTitle: 'السجل العام لجميع العمليات',
    globalFeedDesc: 'اضغط على أي عملية لفتح بطاقة الشخص المستقلة',
    globalSearchPlaceholder: 'بحث بالاسم أو السبب...',
    noFeedMatches: 'لا توجد عمليات مسجلة تطابق البحث.',
    deletedPerson: 'شخص محذوف',
    colPerson: 'الشخص',
    colOp: 'العملية',
    colNote: 'السبب / الملاحظة',
    colDetails: 'التفاصيل',
    colAmount: 'المبلغ',
  },

  categories: {
    loan: 'قرض شخصي',
    urgent: 'سلفة طارئة',
    bill: 'فاتورة / اشتراك',
    errand: 'طلب / مشوار',
    business: 'عمل / شراكة',
    settlement: 'تصفية / سداد',
    other: 'سبب آخر',
  },

  paymentMethods: {
    bank_transfer: 'تحويل بنكي',
    cash: 'نقداً (كاش)',
    mada: 'بطاقة بنكية / خصم',
    digital_wallet: 'محفظة رقمية',
    other: 'وسيلة أخرى',
  },

  relations: {
    friend: 'صديق',
    family: 'قريب / عائلة',
    colleague: 'زميل عمل',
    partner: 'شريك',
    client: 'عميل / مورد',
    other: 'أخرى',
  },

  whatsapp: {
    greeting: (name) => `مرحباً ${name}،\nإليك ملخص الحساب المسجل في دفتر القروض:`,
    owedToMe: (amt) => `الصافي المتبقي لي عندك: ${amt}`,
    iOwe: (amt) => `الصافي المتبقي لك عندي: ${amt}`,
    settled: (amt) => `الحساب مصفّى بالكامل (${amt})`,
    totals: (given, received) => `إجمالي ما أعطيتك: ${given} · إجمالي ما استلمت منك: ${received}`,
    dueDate: (date) => `موعد السداد المتفق عليه: ${date}`,
    recentHeading: 'آخر الحركات:',
    gaveYou: 'أعطيتك',
    receivedFromYou: 'استلمت منك',
    balForMe: (amt) => `الرصيد: لي ${amt}`,
    balOnMe: (amt) => `الرصيد: علي ${amt}`,
    balSettled: 'الرصيد: مصفّى',
  },

  csv: {
    headers: [
      'الشخص',
      'رقم الجوال',
      'النوع',
      'المبلغ',
      'العملة',
      'الملاحظة / السبب',
      'التصنيف',
      'وسيلة الدفع',
      'التاريخ والوقت',
      'موعد السداد',
    ],
    unknownPerson: 'غير معروف',
    dirGiven: 'خروج · أعطيته',
    dirReceived: 'دخول · أعطاني',
  },

  errorBoundary: {
    quotaTitle: 'تم تجاوز الحد اليومي المجاني',
    genericTitle: 'تعذّر إتمام العملية',
    quotaDesc: 'تم الوصول إلى الحد اليومي المجاني لقراءة أو كتابة البيانات، وسيتم تجديد الحصة تلقائياً غداً.',
    genericDesc: 'حدث خطأ أثناء الاتصال بقاعدة البيانات السحابية. يمكنك إعادة تحميل الصفحة والمحاولة مجدداً.',
    reloadBtn: 'إعادة تحميل الصفحة',
    unexpected: 'حدث خطأ غير متوقع',
  },
};
