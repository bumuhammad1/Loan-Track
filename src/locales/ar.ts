import type {
  ActivityAction,
  PaymentMethod,
  RelationKey,
  TransactionCategory,
} from '../types/ledger';

function formatArabicCount(
  n: number,
  singular: string,
  dual: string,
  pluralFew: string,
  singularAccusative: string,
): string {
  const abs = Math.abs(Math.trunc(n));
  if (abs === 0) return `0 ${pluralFew}`;
  if (abs === 1) return singular;
  if (abs === 2) return dual;
  const mod100 = abs % 100;
  if (mod100 >= 3 && mod100 <= 10) return `${abs} ${pluralFew}`;
  return `${abs} ${singularAccusative}`;
}

export interface LocaleMessages {
  langCode: 'ar' | 'en';
  dir: 'rtl' | 'ltr';
  switchLangLabel: string;
  switchLangAria: string;

  app: {
    title: string;
    subtitle: string;
    checkingAuth: string;
    navHome: string;
    navActivity: string;
    navActivityShort: string;
    navReports: string;
    newOperation: string;
    shortOperation: string;
    toggleDark: string;
    toggleLight: string;
    hideNumbersAria: string;
    showNumbersAria: string;
    accountMenu: string;
    personalAccount: string;
    localModeLabel: string;
    localAccountSubtitle: string;
    cloudModeLabel: string;
    switchToGoogle: string;
    leaveLocalMode: string;
    aboutApp: string;
    accountAndBackups: string;
    accountModalTitle: string;
    accountModalDesc: string;
    backupSectionTitle: string;
    reportsAndSettings: string;
    offsetAccounts: string;
    signOut: string;
    offlineTitle: string;
    offlineDesc: string;
    retryConnection: string;
    useLocalInstead: string;
    checkingConnection: string;
    colorThemeTitle: string;
    colorThemeDesc: string;
    colorThemeQuickLabel: string;
    colorThemeNames: {
      cobalt: string;
      emerald: string;
      teal: string;
      violet: string;
      amber: string;
      rose: string;
      mono: string;
    };
  };

  auth: {
    signInTitle: string;
    signInSubtitle: string;
    tagline: string;
    heroTitle: string;
    heroDesc: string;
    googleBtn: string;
    googleSigningInBtn: string;
    googleHint: string;
    dividerOr: string;
    localBtn: string;
    localHint: string;
    errPopupClosed: string;
    errPopupBlocked: string;
    errGeneric: string;
    noDataNotice: string;
    aboutLink: string;
    aboutDialogTitle: string;
    aboutCloseBtn: string;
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
    currencyClickHint: string;
    activeCurrencyChip: (c: string) => string;
    clearCurrencyFilter: string;
  };

  directory: {
    searchPlaceholder: string;
    clearSearchAria: string;
    sortRecent: string;
    sortHighestOwed: string;
    sortHighestDebt: string;
    sortName: string;
    addPerson: string;
    shortAddPerson: string;
    filterAll: string;
    filterOwedToMe: string;
    filterIOwe: string;
    filterSettled: string;
    filterOverdue: string;
    filterArchived: string;
    attentionOverdue: (n: number) => string;
    attentionDueSoon: (n: number) => string;
    attentionViewOverdue: string;
    emptyTitle: string;
    emptyDesc: string;
    addFirstPerson: string;
    recordDirectOp: string;
    noMatches: string;
    prefixForMe: string;
    prefixOnMe: string;
    cardOutPrefix: string;
    cardInPrefix: string;
    cardOwedToMe: string;
    cardIOwe: string;
    cardSettled: string;
    archiveSettledBtn: (n: number) => string;
    archiveSettledDialogTitle: (n: number) => string;
    archiveSettledDialogDesc: string;
    archiveSettledConfirmBtn: string;
    archivingSettledBtn: string;
    archiveSettledSuccess: (n: number) => string;
    archiveSettledError: string;
    overduePrefix: string;
    duePrefix: string;
    personFallback: string;
    openDetailsAria: (name: string) => string;
  };

  currency: {
    searchOrAddPlaceholder: string;
    noMatchFound: string;
    autoMatchedHint: (code: string, label: string) => string;
    pinnedDefaultTag: string;
    customTag: string;
    addCustomBtn: string;
    customFormTitle: string;
    customCodeLabel: string;
    customCodePlaceholder: string;
    customNameArLabel: string;
    customNameArPlaceholder: string;
    customNameEnLabel: string;
    customNameEnPlaceholder: string;
    customSymbolLabel: string;
    customSymbolPlaceholder: string;
    saveCurrencyBtn: string;
    cancelCurrencyBtn: string;
    currencyAddedToast: (code: string, label: string) => string;
    currencyErrInvalid: string;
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
    currencyLockedHint: string;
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
    duplicateTitle: string;
    duplicateHint: string;
    duplicateArchivedTag: string;
    useExistingBtn: string;
    unarchiveAndOpenBtn: string;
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
    quickFullBalance: (amt: string) => string;
    quickHalfBalance: (amt: string) => string;
    quickNotesGiven: string[];
    quickNotesReceived: string[];
    switchToOffset: string;
    moreDetailsShow: string;
    moreDetailsHide: string;
    duplicateTitle: string;
    duplicateHint: string;
    useExistingQuickBtn: string;
    unarchiveAndSelectBtn: string;
  };

  offsetModal: {
    title: string;
    desc: string;
    noEligibleTitle: string;
    noEligibleDesc: string;
    fromPersonLabel: string;
    fromPersonHint: string;
    toPersonLabel: string;
    toPersonHint: string;
    swapBtn: string;
    amountLabel: string;
    quickIdealChip: (amt: string) => string;
    quickFromChip: (name: string, amt: string) => string;
    quickToChip: (name: string, amt: string) => string;
    previewTitle: string;
    beforeLabel: string;
    afterLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    occurredAtLabel: string;
    cancel: string;
    confirmBtn: string;
    saving: string;
    errSamePerson: string;
    errCurrencyMismatch: string;
    errInvalidAmount: string;
    errMaxAmount: string;
    errSaveFailed: string;
    toastSuccess: (fromName: string, toName: string) => string;
  };

  detail: {
    backToHome: string;
    copyStatement: string;
    copyShort: string;
    copySuccess: string;
    copyError: string;
    whatsapp: string;
    callPhone: string;
    copyPhoneSuccess: string;
    moreOptionsAria: string;
    editPerson: string;
    archivePerson: string;
    unarchivePerson: string;
    archiveSuccess: string;
    unarchiveSuccess: string;
    archiveError: string;
    exportCsv: string;
    printStatement: string;
    printStatementHeader: string;
    printDateLabel: string;
    settleAccount: string;
    offsetWithAnother: string;
    deletePerson: string;
    statusOwedToMe: string;
    statusIOwe: string;
    statusSettled: string;
    totalGivenLabel: string;
    totalReceivedLabel: string;
    repaymentProgress: (pctLabel: string, paid: string, total: string) => string;
    btnGive: string;
    btnReceive: string;
    shortOut: string;
    shortIn: string;
    settlePrompt: string;
    settleLink: string;
    ledgerTitle: (name: string) => string;
    ledgerDesc: string;
    filterAll: string;
    filterOut: string;
    filterIn: string;
    shortFilterOut: string;
    shortFilterIn: string;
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
    deleteConfirmBtn: string;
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

  activity: {
    pageTitle: string;
    pageDesc: string;
    tabTrash: string;
    tabRecent: string;
    trashTitle: string;
    trashDesc: string;
    emptyTrashBtn: string;
    emptyTrashConfirmTitle: string;
    emptyTrashConfirmDesc: (n: number) => string;
    emptyTrashSuccess: string;
    noTrash: string;
    restoreBtn: string;
    restoringBtn: string;
    restoreSuccess: string;
    restoreError: string;
    deletePermanentBtn: string;
    deletePermanentConfirmTitle: string;
    deletePermanentConfirmDesc: string;
    deletePermanentSuccess: string;
    toastUndoAction: string;
    deletedPersonTag: string;
    deletedTxTag: string;
    deletedAtPrefix: string;
    linkedOpsCount: (n: number) => string;
    recentTitle: string;
    recentDesc: string;
    noActivity: string;
    clearLogsBtn: string;
    clearLogsConfirmTitle: string;
    clearLogsConfirmDesc: (n: number) => string;
    clearLogsSuccess: string;
    bulkActionError: string;
    actionLabels: Record<ActivityAction, string>;
  };

  reports: {
    syncTitle: string;
    syncDescPrefix: string;
    syncDescSuffix: string;
    localSyncTitle: string;
    localSyncDesc: string;
    exportAllCsv: string;
    exportAllCsvSuccess: string;
    exportJsonBtn: string;
    exportJsonSuccess: string;
    importJsonBtn: string;
    importJsonSuccess: (peopleCount: number, txCount: number) => string;
    importJsonError: string;
    importJsonConfirmTitle: string;
    importJsonConfirmDesc: (peopleCount: number, txCount: number) => string;
    importJsonConfirmBtn: string;
    importingJsonBtn: string;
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
    allCurrenciesFilter: string;
    allDirectionsFilter: string;
    noFeedMatches: string;
    deletedPerson: string;
    colPerson: string;
    colOp: string;
    colNote: string;
    colDetails: string;
    colAmount: string;
  };

  migration: {
    title: string;
    desc: (peopleCount: number, txCount: number) => string;
    importBtn: string;
    importingBtn: string;
    skipBtn: string;
    successToast: (peopleCount: number, txCount: number) => string;
    errorToast: string;
  };

  pwa: {
    installBtn: string;
    installShort: string;
    iosInstallBtn: string;
    iosTitle: string;
    iosStep1: string;
    iosStep2: string;
    closeBtn: string;
    offlineBanner: string;
  };

  categories: Record<TransactionCategory, string>;
  paymentMethods: Record<Exclude<PaymentMethod, 'mada'>, string>;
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

  picker: {
    selectDate: string;
    selectDateTime: string;
    dateDialogTitle: string;
    dateTimeDialogTitle: string;
    prevMonthAria: string;
    nextMonthAria: string;
    switchMonthsAria: string;
    prevYearAria: string;
    nextYearAria: string;
    timeLabel: string;
    hourLabel: string;
    minuteLabel: string;
    amLabel: string;
    pmLabel: string;
    todayBtn: string;
    nowBtn: string;
    clearBtn: string;
    applyBtn: string;
    closeBtn: string;
    cancelBtn: string;
  };

  legal: {
    privacyPolicyBtn: string;
    privacyTitle: string;
    privacySubtitle: string;
    nonLendingBadge: string;
    nonLendingDesc: string;
    sec1Title: string;
    sec1Body: string;
    sec2Title: string;
    sec2Body: string;
    sec3Title: string;
    sec3Body: string;
    sec4Title: string;
    sec4Body: string;
    sec5Title: string;
    sec5Body: string;
    backToAppBtn: string;
    dangerZoneTitle: string;
    dangerZoneDesc: string;
    deleteCloudAccountBtn: string;
    deleteCloudConfirmTitle: string;
    deleteCloudConfirmDesc: string;
    deleteCloudConfirmBtn: string;
    deletingCloudBtn: string;
    deleteCloudSuccess: string;
    deleteCloudError: string;
    clearLocalDataBtn: string;
    clearLocalConfirmTitle: string;
    clearLocalConfirmDesc: string;
    clearLocalConfirmBtn: string;
    clearLocalSuccess: string;
    deletePageTitle: string;
    deletePageDesc: string;
    deletePageSignInPrompt: string;
    deletePageSignedInAs: (email: string) => string;
    deletePageScopeNote: string;
    openDeletePageBtn: string;
  };
}

export const arMessages: LocaleMessages = {
  langCode: 'ar',
  dir: 'rtl',
  switchLangLabel: 'EN',
  switchLangAria: 'Switch to English',

  app: {
    title: 'دفتر القروض',
    subtitle: 'سجل شخصي دقيق للديون والقروض بعملات متعددة',
    checkingAuth: 'جارٍ التحقق من حالة الحساب...',
    navHome: 'الرئيسية',
    navActivity: 'الأنشطة والمحذوفات',
    navActivityShort: 'الأنشطة',
    navReports: 'التقارير',
    newOperation: 'عملية جديدة',
    shortOperation: 'عملية',
    toggleDark: 'تفعيل الوضع الداكن',
    toggleLight: 'تفعيل الوضع الفاتح',
    hideNumbersAria: 'إخفاء الأرقام المالية',
    showNumbersAria: 'إظهار الأرقام المالية',
    accountMenu: 'قائمة الحساب',
    personalAccount: 'الحساب الشخصي',
    localModeLabel: 'الوضع المحلي',
    localAccountSubtitle: 'محفوظ على هذا الجهاز فقط',
    cloudModeLabel: 'مرتبط بحساب Google',
    switchToGoogle: 'ربط الحساب بسحابة Google',
    leaveLocalMode: 'العودة إلى شاشة الدخول',
    aboutApp: 'النبذة التعريفية',
    accountAndBackups: 'الحساب والنسخ الاحتياطي',
    accountModalTitle: 'إعدادات الحساب والنسخ الاحتياطي',
    accountModalDesc: 'إدارة العملة الافتراضية، وحفظ واستعادة النسخ الاحتياطية لسجلاتك.',
    backupSectionTitle: 'النسخ الاحتياطي والتصدير',
    reportsAndSettings: 'التقارير والإحصائيات',
    offsetAccounts: 'مقاصة بين طرفين',
    signOut: 'تسجيل الخروج',
    offlineTitle: 'لا يوجد اتصال بالشبكة',
    offlineDesc:
      'تم إخفاء جميع البيانات السحابية لعدم توفر اتصال بالإنترنت حالياً. أعد الاتصال لاستعراض السجل أو انتقل إلى الاستخدام المحلي.',
    retryConnection: 'إعادة المحاولة',
    useLocalInstead: 'استخدام الوضع المحلي',
    checkingConnection: 'جارٍ التحقق من الاتصال...',
    colorThemeTitle: 'لون وهوية التطبيق',
    colorThemeDesc: 'اختر اللون المفضل للأزرار والخلفيات والتفاصيل في الوضعين الفاتح والداكن.',
    colorThemeQuickLabel: 'لون التطبيق',
    colorThemeNames: {
      cobalt: 'أزرق ملكي',
      emerald: 'زمردي مالي',
      teal: 'فيروزي بحري',
      violet: 'بنفسجي عصري',
      amber: 'البيج',
      rose: 'عنابي قطر (الأدعم)',
      mono: 'محايد كلاسيكي',
    },
  },

  auth: {
    signInTitle: 'تسجيل الدخول',
    signInSubtitle: 'اختر المزامنة السحابية عبر Google أو البدء محلياً على هذا الجهاز',
    tagline: 'سجل شخصي · كشف تفصيلي · عملات عالمية',
    heroTitle: 'دفتر قروضك وديونك، بوضوح تام.',
    heroDesc:
      'رتّب كل مبلغ صادر أو وارد في بطاقة مستقلة لكل شخص، مع كشف حساب متراكم ورصيد دقيق بأي عملة.',
    googleBtn: 'الدخول بحساب Google',
    googleSigningInBtn: 'جارٍ تسجيل الدخول...',
    googleHint: 'مزامنة تلقائية عبر حسابك السحابي',
    dividerOr: 'أو',
    localBtn: 'الاستخدام المحلي على هذا الجهاز',
    localHint: 'حفظ مباشر على هذا المتصفح فقط',
    errPopupClosed: 'أُغلقت نافذة تسجيل الدخول قبل إتمام العملية.',
    errPopupBlocked: 'حظر المتصفح النافذة المنبثقة. يُرجى السماح بالنوافذ المنبثقة ثم المحاولة مجدداً.',
    errGeneric: 'تعذّر تسجيل الدخول بحساب Google. يُرجى المحاولة مرة أخرى.',
    noDataNotice: 'لا تُعرض أي بيانات إلا بعد اختيار طريقة الدخول.',
    aboutLink: 'النبذة التعريفية عن التطبيق',
    aboutDialogTitle: 'النبذة التعريفية',
    aboutCloseBtn: 'إغلاق',
    feat1Title: 'بطاقات مختصرة وكشف تفصيلي',
    feat1Desc: 'تظهر في الرئيسية أسماء الأشخاص مع صافي الرصيد لكل شخص فقط، وعند الدخول يظهر الكشف التفصيلي كاملاً.',
    feat2Title: 'أمان من الحذف العرضي',
    feat2Desc: 'سلة محذوفات كاملة مع زر تراجع فوري وسجل أنشطة يوثّق كل حركة.',
    feat3Title: 'عملات عالمية وخصوصية',
    feat3Desc: 'دعم جميع العملات وإضافتها يدوياً، مع زر إخفاء الأرقام بنمط (*.**) ونسخ احتياطي JSON.',
  },

  kpi: {
    overviewTitle: 'ملخص الأرصدة',
    owedToMeTitle: 'إجمالي الرصيد عند الغير',
    iOweTitle: 'إجمالي الرصيد للناس عندي',
    netBalanceTitle: 'صافي الرصيد',
    cashflowTitle: 'حركة السيولة',
    owedShort: 'عند الغير (لي)',
    oweShort: 'للناس عندي (عليّ)',
    netShort: 'الصافي',
    countAt: (n) => `لدى ${formatArabicCount(n, 'شخص واحد', 'شخصين', 'أشخاص', 'شخصاً')}`,
    countTo: (n) => `لـ ${formatArabicCount(n, 'شخص واحد', 'شخصين', 'أشخاص', 'شخصاً')}`,
    netForMe: 'الصافي لصالحك',
    netOnMe: 'الصافي عليك',
    netBalanced: 'الحسابات متوازنة',
    outLabel: 'صادر (أعطيته)',
    inLabel: 'وارد (أعطاني)',
    peopleCount: (n) => formatArabicCount(n, 'شخص واحد', 'شخصان', 'أشخاص', 'شخصاً'),
    txCount: (n) => formatArabicCount(n, 'عملية واحدة', 'عمليتان', 'عمليات', 'عملية'),
    multiCurrencyTag: (n) => formatArabicCount(n, 'عملة واحدة', 'عملتان', 'عملات', 'عملة'),
    currencyClickHint: 'اضغط على العملة للتصفية',
    activeCurrencyChip: (c) => `العملة: ${c}`,
    clearCurrencyFilter: 'عرض جميع العملات',
  },

  directory: {
    searchPlaceholder: 'ابحث بالاسم، رقم الجوال، أو سبب العملية...',
    clearSearchAria: 'مسح نص البحث',
    sortRecent: 'الأحدث نشاطاً',
    sortHighestOwed: 'الأعلى رصيداً لي',
    sortHighestDebt: 'الأعلى رصيداً عليّ',
    sortName: 'الترتيب الأبجدي',
    addPerson: 'إضافة شخص',
    shortAddPerson: 'شخص',
    filterAll: 'الكل',
    filterOwedToMe: 'لي عندهم',
    filterIOwe: 'عليّ لهم',
    filterSettled: 'مصفّى',
    filterOverdue: 'متأخر',
    filterArchived: 'المؤرشفة',
    attentionOverdue: (n) =>
      n === 1
        ? 'حساب واحد متأخر عن موعد السداد'
        : n === 2
          ? 'حسابان متأخران عن موعد السداد'
          : `${formatArabicCount(n, 'حساب واحد', 'حسابان', 'حسابات', 'حساباً')} متأخرة عن موعد السداد`,
    attentionDueSoon: (n) =>
      n === 1
        ? 'حساب واحد يستحق خلال 7 أيام'
        : n === 2
          ? 'حسابان يستحقان خلال 7 أيام'
          : `${formatArabicCount(n, 'حساب واحد', 'حسابان', 'حسابات', 'حساباً')} تستحق خلال 7 أيام`,
    attentionViewOverdue: 'عرض المتأخر',
    emptyTitle: 'ابدأ بإضافة أول بطاقة شخص',
    emptyDesc:
      'أنشئ بطاقة لكل شخص بالعملة المناسبة، وسجّل أي مبلغ صادر أو وارد مع بيان السبب ليُحسب الرصيد تلقائياً.',
    addFirstPerson: 'إضافة أول شخص',
    recordDirectOp: 'تسجيل عملية مباشرة',
    noMatches: 'لا توجد بطاقات تطابق التصفية أو البحث الحالي.',
    prefixForMe: 'لي ',
    prefixOnMe: 'عليّ ',
    cardOutPrefix: 'صادر',
    cardInPrefix: 'وارد',
    cardOwedToMe: 'لي عنده',
    cardIOwe: 'له عندي',
    cardSettled: 'مصفّى',
    archiveSettledBtn: (n) => `أرشفة المصفّاة (${n})`,
    archiveSettledDialogTitle: (n) =>
      `أرشفة ${formatArabicCount(n, 'حساب مصفّى واحد', 'حسابين مصفّيين', 'حسابات مصفّاة', 'حساباً مصفّى')}؟`,
    archiveSettledDialogDesc:
      'سيتم نقل جميع الأشخاص الذين رصيدهم 0 إلى «المؤرشفة» لتبقى الرئيسية مركّزة على الحسابات النشطة فقط، ويمكنك استعادتهم في أي وقت.',
    archiveSettledConfirmBtn: 'أرشفة الكل',
    archivingSettledBtn: 'جارٍ الأرشفة...',
    archiveSettledSuccess: (n) =>
      `تمت أرشفة ${formatArabicCount(n, 'حساب واحد', 'حسابين', 'حسابات', 'حساباً')} بنجاح`,
    archiveSettledError: 'تعذّر أرشفة الحسابات المصفّاة. يُرجى المحاولة مجدداً.',
    overduePrefix: 'متأخر: ',
    duePrefix: 'السداد: ',
    personFallback: 'جهة اتصال',
    openDetailsAria: (name) => `فتح تفاصيل ${name}`,
  },

  currency: {
    searchOrAddPlaceholder: 'ابحث بالاسم أو الرمز (مثلاً: الروبية الباكستانية أو PKR)...',
    noMatchFound: 'لم يُعثر على عملة مطابقة؛ يمكنك إضافتها يدوياً.',
    autoMatchedHint: (code, label) => `مطابقة تلقائية: ${code} · ${label}`,
    pinnedDefaultTag: 'الافتراضية',
    customTag: 'مضافة يدوياً',
    addCustomBtn: 'إضافة عملة يدوياً',
    customFormTitle: 'إضافة عملة جديدة يدوياً',
    customCodeLabel: 'رمز العملة (مثل PKR)',
    customCodePlaceholder: 'PKR',
    customNameArLabel: 'اسم العملة بالعربية',
    customNameArPlaceholder: 'الروبية الباكستانية',
    customNameEnLabel: 'اسم العملة بالإنجليزية',
    customNameEnPlaceholder: 'Pakistani Rupee',
    customSymbolLabel: 'الرمز المختصر',
    customSymbolPlaceholder: '₨',
    saveCurrencyBtn: 'اعتماد العملة',
    cancelCurrencyBtn: 'إلغاء',
    currencyAddedToast: (code, label) => `تم اعتماد العملة ${label} (${code})`,
    currencyErrInvalid: 'يُرجى إدخال رمز عملة صحيح من حرفين إلى 10 أحرف إنجليزية.',
  },

  personModal: {
    addTitle: 'إضافة بطاقة شخص جديد',
    editTitle: 'تعديل بيانات الشخص',
    desc: 'أنشئ بطاقة حساب مستقلة بالعملة المختارة لحفظ جميع العمليات والملاحظات الخاصة بهذا الشخص.',
    nameLabel: 'اسم الشخص',
    namePlaceholder: 'اكتب اسم الشخص...',
    phoneLabel: 'رقم الجوال الدولي (لواتساب)',
    phonePlaceholder: '+1 202 555 0143',
    phoneHint: 'أدخل الرقم مسبوقاً برمز الدولة لفتح واتساب مباشرة',
    relationLabel: 'العلاقة / الصفة',
    currencyLabel: 'العملة',
    currencyLockedHint: 'لا يمكن تغيير العملة بعد تسجيل عمليات على هذه البطاقة حفاظاً على دقة الحسابات.',
    dueDateLabel: 'موعد السداد المتوقع',
    notesLabel: 'ملاحظات عامة عن الحساب',
    notesPlaceholder: 'مثال: حساب مشترك أو قرض شخصي...',
    archiveLabel: 'أرشفة هذه البطاقة وإخفاؤها من القائمة النشطة',
    cancel: 'إلغاء',
    saving: 'جارٍ الحفظ...',
    saveChanges: 'حفظ التعديلات',
    createCard: 'إنشاء البطاقة',
    errNameRequired: 'يُرجى إدخال اسم الشخص.',
    errSaveFailed: 'تعذّر حفظ بيانات الشخص. يُرجى المحاولة مجدداً.',
    toastCreated: 'تم إنشاء بطاقة الشخص بنجاح',
    toastUpdated: 'تم تحديث بيانات الشخص',
    duplicateTitle: 'يوجد شخص مسجّل بهذا الاسم',
    duplicateHint: 'يمكنك فتح البطاقة الحالية أو إكمال الإنشاء كبطاقة مستقلة.',
    duplicateArchivedTag: 'مؤرشف',
    useExistingBtn: 'فتح البطاقة',
    unarchiveAndOpenBtn: 'استعادة وفتح',
  },

  txModal: {
    addTitle: 'تسجيل عملية مالية',
    editTitle: 'تعديل العملية المالية',
    desc: 'حدد اتجاه المبلغ (صادر أو وارد) واكتب السبب ليُحدَّث الرصيد تلقائياً.',
    directionLabel: 'نوع الحركة',
    giveTitle: 'صادر · أعطيته',
    giveHint: 'يزيد المستحق لك (أو يسدد ما عليك له)',
    receiveTitle: 'وارد · أعطاني',
    receiveHint: 'يُنقص المستحق لك (أو يزيد ما عليك له)',
    personLabel: 'الشخص',
    selectRegistered: 'اختيار شخص مسجّل',
    addNewPerson: 'إضافة شخص جديد',
    newPersonPlaceholder: 'اكتب اسم الشخص الجديد...',
    newPersonCurrencyLabel: 'عملة الشخص الجديد',
    choosePersonPlaceholder: 'اختر الشخص',
    amountLabel: 'المبلغ',
    currentBalance: 'الرصيد الحالي',
    projectedBalance: 'الرصيد بعد العملية',
    noteGivenLabel: 'سبب المبلغ الممنوح',
    noteReceivedLabel: 'سبب المبلغ المستلم',
    noteGivenPlaceholder: 'مثال: سلفة صيانة، فاتورة، أو مصاريف...',
    noteReceivedPlaceholder: 'مثال: دفعة مستردة، سداد جزئي، أو أمانة...',
    categoryLabel: 'التصنيف',
    paymentMethodLabel: 'وسيلة التحويل / الدفع',
    occurredAtLabel: 'تاريخ العملية ووقتها',
    dueDateLabel: 'موعد السداد (اختياري)',
    cancel: 'إلغاء',
    saving: 'جارٍ الحفظ...',
    updateBtn: 'تحديث العملية',
    confirmBtn: 'تأكيد العملية',
    errInvalidAmount: 'يُرجى إدخال مبلغ صحيح أكبر من صفر.',
    errMaxAmount: 'المبلغ يتجاوز الحد الأقصى المسموح به.',
    errPersonRequired: 'يُرجى اختيار الشخص أو كتابة اسم شخص جديد.',
    errQuickPersonFailed: 'تعذّر إضافة الشخص الجديد.',
    errSaveFailed: 'تعذّر تسجيل العملية. يُرجى التحقق من الاتصال والمحاولة مجدداً.',
    toastAdded: 'تم تسجيل العملية وتحديث الرصيد',
    toastUpdated: 'تم تحديث العملية المالية',
    quickFullBalance: (amt) => `كامل المتبقي (${amt})`,
    quickHalfBalance: (amt) => `نصف المبلغ (${amt})`,
    quickNotesGiven: ['قرض شخصي', 'سلفة طارئة', 'سداد فاتورة / طلب', 'تصفية رصيد'],
    quickNotesReceived: ['دفعة مستردة', 'سداد جزئي', 'تصفية الحساب بالكامل', 'سلفة مستلمة'],
    switchToOffset: 'أو إجراء مقاصة بين شخصين',
    moreDetailsShow: 'تفاصيل إضافية',
    moreDetailsHide: 'إخفاء التفاصيل الإضافية',
    duplicateTitle: 'هذا الاسم مسجّل مسبقاً',
    duplicateHint: 'اختر البطاقة الحالية لتسجيل العملية عليها دون تكرار.',
    useExistingQuickBtn: 'استخدام هذه البطاقة',
    unarchiveAndSelectBtn: 'استعادة واستخدام',
  },

  offsetModal: {
    title: 'مقاصة وتصفية بين طرفين',
    desc: 'حوِّل رصيداً بين شخصين بنفس العملة (مثلاً يدفع أحدهما للآخر مباشرة) ليُخصم من حساب الأول ويُسجَّل للثاني تلقائياً.',
    noEligibleTitle: 'لا تتوفر أطراف كافية للمقاصة',
    noEligibleDesc: 'تحتاج إلى شخصين نشطين على الأقل بنفس العملة لإجراء مقاصة بينهما.',
    fromPersonLabel: 'الطرف الدافع / المحوِّل عنه',
    fromPersonHint: 'يُسجَّل له كـ «وارد» فينقص ما لك عنده',
    toPersonLabel: 'الطرف المستلم / المحوَّل إليه',
    toPersonHint: 'يُسجَّل له كـ «صادر» فينقص ما له عندك',
    swapBtn: 'تبديل الطرفين',
    amountLabel: 'مبلغ المقاصة',
    quickIdealChip: (amt) => `المقاصة التلقائية (${amt})`,
    quickFromChip: (name, amt) => `رصيد ${name} (${amt})`,
    quickToChip: (name, amt) => `رصيد ${name} (${amt})`,
    previewTitle: 'معاينة الأرصدة قبل وبعد المقاصة',
    beforeLabel: 'الحالي',
    afterLabel: 'بعد المقاصة',
    noteLabel: 'سبب المقاصة / الاتفاق (اختياري)',
    notePlaceholder: 'مثال: تسوية متبادلة بموافقة الطرفين...',
    occurredAtLabel: 'تاريخ المقاصة ووقتها',
    cancel: 'إلغاء',
    confirmBtn: 'تنفيذ المقاصة',
    saving: 'جارٍ التنفيذ...',
    errSamePerson: 'اختر شخصين مختلفين لإجراء المقاصة.',
    errCurrencyMismatch: 'يجب أن يكون للشخصين نفس العملة لإجراء المقاصة.',
    errInvalidAmount: 'أدخل مبلغ مقاصة صحيحاً أكبر من صفر.',
    errMaxAmount: 'المبلغ يتجاوز الحد الأقصى المسموح به.',
    errSaveFailed: 'تعذّر تنفيذ المقاصة. يُرجى المحاولة مجدداً.',
    toastSuccess: (fromName, toName) => `تمت المقاصة بين ${fromName} و${toName} بنجاح`,
  },

  detail: {
    backToHome: 'الرئيسية',
    copyStatement: 'نسخ الكشف',
    copyShort: 'نسخ',
    copySuccess: 'تم نسخ كشف الحساب إلى الحافظة',
    copyError: 'تعذّر نسخ كشف الحساب',
    whatsapp: 'واتساب',
    callPhone: 'اتصال',
    copyPhoneSuccess: 'تم نسخ رقم الجوال',
    moreOptionsAria: 'المزيد من الخيارات',
    editPerson: 'تعديل بيانات الشخص',
    archivePerson: 'أرشفة البطاقة',
    unarchivePerson: 'إلغاء الأرشفة',
    archiveSuccess: 'تمت أرشفة البطاقة',
    unarchiveSuccess: 'تمت استعادة البطاقة إلى القائمة النشطة',
    archiveError: 'تعذّر تحديث حالة الأرشفة',
    exportCsv: 'تصدير CSV / Excel',
    printStatement: 'طباعة كشف الحساب',
    printStatementHeader: 'كشف حساب شخصي موثّق',
    printDateLabel: 'تاريخ الطباعة',
    settleAccount: 'تصفية الحساب بالكامل',
    offsetWithAnother: 'مقاصة مع شخص آخر',
    deletePerson: 'حذف بطاقة الشخص',
    statusOwedToMe: 'مستحق لي عنده',
    statusIOwe: 'مستحق له عندي',
    statusSettled: 'الحساب مصفّى بالكامل',
    totalGivenLabel: 'إجمالي ما أعطيته (صادر)',
    totalReceivedLabel: 'إجمالي ما أعطاني (وارد)',
    repaymentProgress: (pctLabel, paid, total) => `نسبة السداد ${pctLabel} (${paid} من ${total})`,
    btnGive: 'صادر · أعطيته',
    btnReceive: 'وارد · أعطاني',
    shortOut: 'أعطيته',
    shortIn: 'أعطاني',
    settlePrompt: 'هل سُدِّد المبلغ المتبقي بالكامل؟',
    settleLink: 'تصفية الحساب',
    ledgerTitle: (name) => `كشف حساب ${name}`,
    ledgerDesc: 'جميع العمليات مرتبة مع الرصيد المتبقي بعد كل حركة',
    filterAll: 'الكل',
    filterOut: 'صادر فقط',
    filterIn: 'وارد فقط',
    shortFilterOut: 'صادر',
    shortFilterIn: 'وارد',
    searchPlaceholder: 'ابحث في الملاحظات أو المبلغ...',
    emptyTitle: (name) => `لا توجد عمليات مسجلة مع ${name} حتى الآن`,
    emptyDesc: 'سجّل أول مبلغ منحته أو استلمته مع بيان السبب.',
    noSearchMatch: (q) => `لا توجد عمليات تطابق عبارة البحث "${q}"`,
    colOpAndReason: 'العملية والسبب',
    colDateAndMethod: 'التاريخ والوسيلة',
    colOut: 'صادر (أعطيته)',
    colIn: 'وارد (أعطاني)',
    colRemaining: 'الرصيد المتبقي',
    colActions: 'إجراءات',
    noNote: 'دون ملاحظة',
    balForMe: 'لي',
    balOnMe: 'عليّ',
    balSettled: 'مصفّى',
    editBtn: 'تعديل',
    deleteBtn: 'حذف',
    settleDialogTitle: (name) => `تصفية حساب ${name}`,
    settleDialogDesc: (amt) =>
      `ستُسجَّل عملية سداد تلقائية بقيمة ${amt} ليصبح صافي الحساب صفراً.`,
    confirmSettle: 'تأكيد التصفية',
    settling: 'جارٍ التصفية...',
    settleSuccess: (name) => `تمت تصفية حساب ${name} بالكامل`,
    settleError: 'تعذّر تصفية الحساب. يُرجى المحاولة مجدداً.',
    deletePersonTitle: (name) => `حذف بطاقة ${name}؟`,
    deletePersonDesc: (count) =>
      `ستُنقل البطاقة وجميع عملياتها (${formatArabicCount(count, 'عملية واحدة', 'عمليتان', 'عمليات', 'عملية')}) إلى سجل المحذوفات حيث يمكنك استعادتها لاحقاً.`,
    deleteConfirmBtn: 'نقل إلى المحذوفات',
    deleting: 'جارٍ النقل...',
    deletePersonSuccess: (name) => `نُقلت بطاقة ${name} إلى سجل المحذوفات`,
    deletePersonError: 'تعذّر حذف بطاقة الشخص. يُرجى المحاولة مجدداً.',
    deleteTxTitle: 'حذف هذه العملية؟',
    deleteTxDesc: 'ستُنقل العملية إلى سجل المحذوفات مع إعادة احتساب الرصيد المتبقي تلقائياً.',
    deleteTxBtn: 'حذف العملية',
    deleteTxSuccess: 'نُقلت العملية إلى سجل المحذوفات وحُدِّث الرصيد',
    deleteTxError: 'تعذّر حذف العملية. يُرجى المحاولة مجدداً.',
    archivedTag: 'مؤرشف',
    cancel: 'إلغاء',
  },

  activity: {
    pageTitle: 'الأنشطة والمحذوفات',
    pageDesc: 'استعرض جميع العمليات والبطاقات الممسوحة مع إمكانية التراجع، وتابع سجل الأنشطة الأخيرة.',
    tabTrash: 'المحذوفات',
    tabRecent: 'الأنشطة الأخيرة',
    trashTitle: 'العمليات والبطاقات الممسوحة',
    trashDesc: 'يمكنك التراجع عن المسح واستعادة أي عملية أو بطاقة شخص إلى مكانها السابق.',
    emptyTrashBtn: 'إفراغ المحذوفات',
    emptyTrashConfirmTitle: 'إفراغ سجل المحذوفات نهائياً؟',
    emptyTrashConfirmDesc: (n) =>
      `سيُحذف ${formatArabicCount(n, 'عنصر واحد', 'عنصران', 'عناصر', 'عنصراً')} نهائياً ولن تتمكن من التراجع أو استعادتها لاحقاً.`,
    emptyTrashSuccess: 'تم إفراغ سجل المحذوفات نهائياً',
    noTrash: 'لا توجد عمليات أو بطاقات ممسوحة حالياً.',
    restoreBtn: 'تراجع عن المسح',
    restoringBtn: 'جارٍ الاستعادة...',
    restoreSuccess: 'تم التراجع عن المسح واستعادة البيانات بنجاح',
    restoreError: 'تعذّرت استعادة العنصر المحذوف.',
    deletePermanentBtn: 'حذف نهائي',
    deletePermanentConfirmTitle: 'حذف العنصر نهائياً؟',
    deletePermanentConfirmDesc: 'سيُزال هذا العنصر نهائياً من سلة المحذوفات ولا يمكن استعادته بعد ذلك.',
    deletePermanentSuccess: 'تم الحذف نهائياً من السجل',
    toastUndoAction: 'تراجع',
    deletedPersonTag: 'بطاقة شخص ممسوحة',
    deletedTxTag: 'عملية ممسوحة',
    deletedAtPrefix: 'تاريخ المسح:',
    linkedOpsCount: (n) =>
      `تتضمن ${formatArabicCount(n, 'عملية واحدة', 'عمليتين', 'عمليات', 'عملية')}`,
    recentTitle: 'سجل الأنشطة الأخيرة',
    recentDesc: 'توثيق زمني لجميع الإجراءات من إضافة وتعديل وحذف واستعادة وتصفية.',
    noActivity: 'لا توجد أنشطة مسجلة حتى الآن.',
    clearLogsBtn: 'مسح السجل',
    clearLogsConfirmTitle: 'مسح سجل الأنشطة الأخيرة؟',
    clearLogsConfirmDesc: (n) =>
      `سيُمسح ${formatArabicCount(n, 'سجل نشاط واحد', 'سجلّا نشاط', 'سجلات أنشطة', 'سجل نشاط')} من القائمة نهائياً دون التأثير على أرصدة الأشخاص.`,
    clearLogsSuccess: 'تم مسح سجل الأنشطة الأخيرة',
    bulkActionError: 'تعذّر إتمام الإجراء المطلوب. يُرجى المحاولة مجدداً.',
    actionLabels: {
      person_created: 'إنشاء بطاقة شخص',
      person_updated: 'تحديث بيانات شخص',
      person_archived: 'أرشفة بطاقة',
      person_unarchived: 'استعادة بطاقة من الأرشيف',
      person_deleted: 'مسح بطاقة شخص',
      person_restored: 'استعادة بطاقة ممسوحة',
      tx_created: 'تسجيل عملية جديدة',
      tx_updated: 'تعديل عملية مالية',
      tx_deleted: 'مسح عملية مالية',
      tx_restored: 'التراجع عن مسح عملية',
      account_settled: 'تصفية الحساب بالكامل',
      account_offset: 'مقاصة بين طرفين',
    },
  },

  reports: {
    syncTitle: 'الحساب السحابي والنسخ الاحتياطي',
    syncDescPrefix: 'حسابك مربوط بالبريد الإلكتروني',
    syncDescSuffix: 'تتم مزامنة سجلاتك تلقائياً مع إمكانية التصدير والاستعادة في أي وقت.',
    localSyncTitle: 'التخزين المحلي على هذا الجهاز',
    localSyncDesc:
      'تُحفظ بياناتك حالياً داخل هذا المتصفح فقط. يمكنك تصدير نسخة احتياطية في أي وقت أو ربط حساب Google.',
    exportAllCsv: 'تصدير CSV / Excel',
    exportAllCsvSuccess: 'تم تنزيل ملف البيانات (CSV)',
    exportJsonBtn: 'نسخة احتياطية كاملة (JSON)',
    exportJsonSuccess: 'تم تنزيل النسخة الاحتياطية الكاملة (JSON)',
    importJsonBtn: 'استعادة نسخة (JSON)',
    importJsonSuccess: (peopleCount, txCount) =>
      `تمت استعادة ${formatArabicCount(peopleCount, 'بطاقة شخص واحد', 'بطاقتي شخصين', 'بطاقات أشخاص', 'بطاقة شخص')} و${formatArabicCount(txCount, 'عملية واحدة', 'عمليتين', 'عمليات', 'عملية')}`,
    importJsonError: 'ملف النسخة الاحتياطية غير صالح أو تالف.',
    importJsonConfirmTitle: 'استعادة النسخة الاحتياطية؟',
    importJsonConfirmDesc: (peopleCount, txCount) =>
      `سيُضاف إلى حسابك الحالي ${formatArabicCount(peopleCount, 'بطاقة شخص واحد', 'بطاقتان', 'بطاقات', 'بطاقة')} و${formatArabicCount(txCount, 'عملية واحدة', 'عمليتان', 'عمليات', 'عملية')} من الملف المختار.`,
    importJsonConfirmBtn: 'استيراد البيانات',
    importingJsonBtn: 'جارٍ الاستيراد...',
    defaultCurrencyTitle: 'العملة الافتراضية الأساسية',
    defaultCurrencyDesc: 'تُحدَّد تلقائياً حسب منطقتك ويمكنك تغييرها لأي عملة عالمية أو إضافة عملة يدوياً.',
    defaultCurrencyUpdated: 'تم تحديث العملة الافتراضية',
    defaultCurrencyError: 'تعذّر تحديث العملة الافتراضية. يُرجى المحاولة مجدداً.',
    cashflowTitle: 'حركة السيولة (الصادر والوارد) لآخر 6 أشهر',
    cashflowDesc: 'مقارنة المبالغ الصادرة منك والواردة إليك للبطاقات النشطة',
    outLegend: 'صادر منك (أعطيته)',
    inLegend: 'وارد إليك (أعطاني)',
    categoryTitle: (currency) => `التوزيع حسب السبب والتصنيف (${currency})`,
    dueTitle: 'تذكيرات مواعيد السداد',
    dueDesc: 'الأشخاص النشطون المرتبطون بموعد سداد وحسابهم غير مصفّى',
    noDueDates: 'لا توجد مواعيد سداد قادمة أو متأخرة حالياً.',
    overdueLabel: 'متأخر: ',
    dueDateLabel: 'موعد السداد: ',
    currencyBreakdownTitle: 'الإجماليات حسب العملة (البطاقات النشطة)',
    archivedExcludedNote: (count) =>
      `استُثنيت ${formatArabicCount(count, 'بطاقة واحدة مؤرشفة', 'بطاقتان مؤرشفتان', 'بطاقات مؤرشفة', 'بطاقة مؤرشفة')} من الإجماليات النشطة`,
    noDataYet: 'لا توجد بيانات كافية بعد.',
    forMeCount: 'لي لدى',
    onMeCount: 'عليّ لـ',
    forMeLabel: 'لي:',
    onMeLabel: 'عليّ:',
    netLabel: 'الصافي:',
    globalFeedTitle: 'السجل العام لجميع العمليات',
    globalFeedDesc: 'اضغط على أي عملية لفتح بطاقة الشخص وتفاصيلها الكاملة',
    globalSearchPlaceholder: 'ابحث بالاسم أو السبب...',
    allCurrenciesFilter: 'جميع العملات',
    allDirectionsFilter: 'جميع الحركات',
    noFeedMatches: 'لا توجد عمليات مسجلة تطابق البحث.',
    deletedPerson: 'شخص محذوف',
    colPerson: 'الشخص',
    colOp: 'العملية',
    colNote: 'السبب / الملاحظة',
    colDetails: 'التفاصيل',
    colAmount: 'المبلغ',
  },

  migration: {
    title: 'بيانات محلية محفوظة على هذا الجهاز',
    desc: (peopleCount, txCount) =>
      `توجد لديك ${formatArabicCount(peopleCount, 'بطاقة شخص واحد', 'بطاقتان', 'بطاقات', 'بطاقة')} و${formatArabicCount(txCount, 'عملية واحدة', 'عمليتان', 'عمليات', 'عملية')} في التخزين المحلي. هل ترغب في نقلها إلى حساب Google؟`,
    importBtn: 'نقل إلى حساب Google',
    importingBtn: 'جارٍ النقل...',
    skipBtn: 'تجاهل الآن',
    successToast: (peopleCount, txCount) =>
      `تم نقل ${formatArabicCount(peopleCount, 'بطاقة شخص', 'بطاقتين', 'بطاقات', 'بطاقة')} و${formatArabicCount(txCount, 'عملية', 'عمليتين', 'عمليات', 'عملية')} إلى السحابة بنجاح`,
    errorToast: 'تعذّر نقل البيانات المحلية إلى السحابة. يُرجى المحاولة مجدداً.',
  },

  pwa: {
    installBtn: 'تثبيت التطبيق',
    installShort: 'تثبيت',
    iosInstallBtn: 'تثبيت على iOS',
    iosTitle: 'تثبيت التطبيق على iPhone / iPad',
    iosStep1: '1. اضغط على زر المشاركة (Share) في شريط متصفح Safari.',
    iosStep2: '2. مرّر للأسفل واختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).',
    closeBtn: 'إغلاق',
    offlineBanner: 'وضع عدم الاتصال — تُعرض البيانات المحفوظة مؤقتاً.',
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
    cash: 'نقداً',
    debit_card: 'بطاقة بنكية',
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
    balOnMe: (amt) => `الرصيد: عليّ ${amt}`,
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
    dirGiven: 'صادر · أعطيته',
    dirReceived: 'وارد · أعطاني',
  },

  errorBoundary: {
    quotaTitle: 'تم تجاوز الحد اليومي المجاني',
    genericTitle: 'تعذّر إتمام العملية',
    quotaDesc: 'تم بلوغ الحد اليومي المجاني لقراءة البيانات أو كتابتها، وستتجدد الحصة تلقائياً غداً.',
    genericDesc: 'حدث خطأ أثناء الاتصال بقاعدة البيانات السحابية. يُرجى إعادة تحميل الصفحة والمحاولة مجدداً.',
    reloadBtn: 'إعادة تحميل الصفحة',
    unexpected: 'حدث خطأ غير متوقع',
  },

  picker: {
    selectDate: 'اختر التاريخ',
    selectDateTime: 'اختر التاريخ والوقت',
    dateDialogTitle: 'تحديد التاريخ',
    dateTimeDialogTitle: 'تحديد التاريخ والوقت',
    prevMonthAria: 'الشهر السابق',
    nextMonthAria: 'الشهر التالي',
    switchMonthsAria: 'اختيار الشهر والسنة',
    prevYearAria: 'السنة السابقة',
    nextYearAria: 'السنة التالية',
    timeLabel: 'الوقت',
    hourLabel: 'الساعة',
    minuteLabel: 'الدقيقة',
    amLabel: 'ص',
    pmLabel: 'م',
    todayBtn: 'اليوم',
    nowBtn: 'الآن',
    clearBtn: 'مسح',
    applyBtn: 'تأكيد',
    closeBtn: 'إغلاق',
    cancelBtn: 'إلغاء',
  },

  legal: {
    privacyPolicyBtn: 'سياسة الخصوصية وحذف البيانات',
    privacyTitle: 'سياسة الخصوصية وحماية البيانات',
    privacySubtitle: 'تطبيق دفتر القروض (Loan Ledger) — أداة تدوين ومحاسبة شخصية',
    nonLendingBadge: 'إخلاء مسؤولية مالي (تطبيق تدوين شخصي فقط)',
    nonLendingDesc:
      'هذا التطبيق مخصص لتسجيل وتنظيم الحسابات والديون الشخصية يدوياً بين الأفراد فقط، ولا يقدّم قروضاً تمويلية أو ائتماناً أو تحويلات مالية ولا يتوسط في أي معاملات إقراض.',
    sec1Title: '1. البيانات التي يتم جمعها واستخدامها',
    sec1Body:
      'عند اختيار «المزامنة السحابية عبر Google»، نستخدم اسمك وبريدك الإلكتروني وصورة الحساب من Google Firebase Authentication لإنشاء مساحتك الخاصة ومزامنة سجلاتك. أما الأسماء والأرقام والملاحظات التي تدخلها داخل البطاقات فتُحفظ في قاعدة بياناتك الخاصة فقط. وفي «الوضع المحلي»، تبقى جميع بياناتك داخل ذاكرة هذا الجهاز ولا تُرفع إلى أي خادم.',
    sec2Title: '2. الخصوصية والعزل وعدم مشاركة البيانات',
    sec2Body:
      'لا يحتوي التطبيق على أي إعلانات، ولا أدوات تتبع إعلانية، ولا يبيع أو يشارك بياناتك مع أي جهة خارجية. جميع السجلات السحابية محمية بقواعد أمان صارمة تمنع أي مستخدم آخر من الوصول إليها. أزرار الاتصال أو واتساب لا تعمل إلا عند ضغطك عليها يدوياً لإرسال تذكير.',
    sec3Title: '3. النسخ الاحتياطي وتصدير البيانات',
    sec3Body:
      'يمكنك في أي وقت تصدير جميع بياناتك بصيغة JSON كاملة أو CSV من «الحساب والنسخ الاحتياطي» والاحتفاظ بها أو استعادتها متى شئت.',
    sec4Title: '4. الاحتفاظ بالبيانات وحذف الحساب نهائياً',
    sec4Body:
      'تبقى بياناتك محفوظة طالما رغبت في استخدام الخدمة. يمكنك في أي وقت حذف حسابك وجميع بياناتك السحابية (أو مسح بيانات الوضع المحلي) نهائياً وفورياً من داخل التطبيق عبر إعدادات الحساب أو من صفحة حذف الحساب المباشرة.',
    sec5Title: '5. التواصل والتحديثات',
    sec5Body:
      'لأي استفسار يتعلق بالخصوصية أو طلب دعم، يمكنك التواصل عبر معلومات المطوّر المدرجة في صفحة التطبيق الرسمية على متجر Google Play.',
    backToAppBtn: 'العودة إلى التطبيق',
    dangerZoneTitle: 'حذف الحساب والبيانات',
    dangerZoneDesc:
      'يمكنك إزالة جميع سجلاتك نهائياً في أي وقت. يُفضّل تنزيل نسخة احتياطية JSON قبل المتابعة لأن الحذف النهائي لا يمكن التراجع عنه.',
    deleteCloudAccountBtn: 'حذف الحساب وجميع البيانات السحابية نهائياً',
    deleteCloudConfirmTitle: 'تأكيد حذف الحساب السحابي نهائياً؟',
    deleteCloudConfirmDesc:
      'سيتم حذف حسابك وجميع بطاقات الأشخاص والعمليات والمحذوفات وسجل الأنشطة من السحابة بشكل نهائي ولا يمكن استعادتها. قد يُطلب منك تأكيد الدخول بحساب Google لإتمام الحذف الآمن.',
    deleteCloudConfirmBtn: 'نعم، احذف الحساب والبيانات',
    deletingCloudBtn: 'جارٍ حذف الحساب والبيانات...',
    deleteCloudSuccess: 'تم حذف الحساب وجميع البيانات السحابية بنجاح',
    deleteCloudError: 'تعذّر إتمام حذف الحساب. يُرجى إعادة تسجيل الدخول والمحاولة مجدداً.',
    clearLocalDataBtn: 'مسح جميع البيانات المحلية على هذا الجهاز',
    clearLocalConfirmTitle: 'مسح جميع البيانات المحلية؟',
    clearLocalConfirmDesc:
      'سيتم حذف جميع الأشخاص والعمليات والعملات المخصصة المحفوظة محلياً على هذا المتصفح/الجهاز نهائياً.',
    clearLocalConfirmBtn: 'مسح البيانات المحلية',
    clearLocalSuccess: 'تم مسح جميع البيانات المحلية بنجاح',
    deletePageTitle: 'طلب حذف الحساب والبيانات',
    deletePageDesc:
      'تتيح لك هذه الصفحة حذف حسابك في دفتر القروض وجميع البيانات السحابية أو المحلية المرتبطة به فوراً وبشكل كامل.',
    deletePageSignInPrompt: 'سجّل الدخول بحساب Google المراد حذفه للمتابعة فوراً من هنا:',
    deletePageSignedInAs: (email) => `مسجّل الدخول حالياً بالحساب: ${email}`,
    deletePageScopeNote:
      'يشمل الحذف النهائي: حساب المصادقة، الملف الشخصي، بطاقات الأشخاص، جميع العمليات المالية، العملات المخصصة، سلة المحذوفات، وسجل الأنشطة.',
    openDeletePageBtn: 'صفحة حذف الحساب والبيانات',
  },
};
