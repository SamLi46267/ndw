/* ==== i18n.js（自小程序 utils/i18n.js 移植，逻辑保持一致） ==== */
(function () {
  var module = { exports: {} };
  var exports = module.exports;
/**
 * 多语言支持（utils/i18n.js）
 *
 * 支持语言：zh（中文）/ en（English）/ es（Español）/ fr（Français）/ it（Italiano）/ ja（日本語）
 * 用法（在各页面 js 顶部引入本模块，路径按页面所在目录层级填写，如 pages/index 下为 ../../utils/i18n）：
 *   const i18n = loadI18n();            // 引入本模块
 *   const lang = i18n.getLang();        // 当前语言 code
 *   i18n.setLang('en');                 // 切换语言（存本地）
 *   i18n.t('refresh', lang);            // 取界面文案
 *   i18n.disasterName('暴雨', lang);    // 灾害类型名称翻译
 *   i18n.pack(lang);                    // 打包该语言全部界面文案（供页面 setData）
 *   i18n.phones(lang) / i18n.materials(lang) / i18n.tips(lang)  // 工具页列表翻译
 */

var LANG_STORAGE_KEY = 'app_lang';
var DEFAULT_LANG = 'en';

var LANGUAGES = [
  { code: 'zh', name: '中文' },
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'it', name: 'Italiano' },
  { code: 'ja', name: '日本語' }
];

// ---- 界面文案（5 语言） ----
var UI = {
  zh: {
    appName: '自然灾害预警',
    tabIndex: '预警中心',
    tabGuide: '防御指南',
    tabTools: '应急工具',
    language: '语言',
    selectLanguage: '选择语言',
    switchTip: '点击上方区域可切换省份（全国覆盖）',
    refresh: '刷新',
    mapScan: '刷新扫描',
    scanning: '扫描中…',
    scanDone: '全国态势已更新',
    realtimeWeather: '实时天气',
    providedBy: '由 {source} 提供',
    redAlert: '红色预警',
    orangeAlert: '橙色预警',
    yellowAlert: '黄色预警',
    blueAlert: '蓝色预警',
    mockTip: '提示：当前展示为演示数据。接入真实预警接口后（utils/config.js 配置 API Key），将显示官方实时预警',
    fetchFailed: '预警数据获取失败',
    retry: '重新加载',
    configHint: '请检查 utils/config.js 中 API Key 配置，以及小程序后台 request 合法域名（开发阶段可在开发者工具勾选「不校验合法域名」）',
    dataSource: '数据来源',
    cached: '（本地缓存）',
    updatedAt: '更新于 {time}',
    activeAlerts: '当前生效预警',
    total: '共 {n} 条',
    loading: '加载中…',
    noAlerts: '当前没有生效中的预警',
    affectedArea: '影响区域',
    selectProvince: '选择省份',
    close: '关闭',
    provinceHint: '选择省份后可选择该省城市；右侧圆点：绿=无预警，黄=有预警，红=含红色预警',
    footerTip: '预警信息以国家预警信息发布中心及当地气象、应急管理部门官方发布为准',
    alertContent: '预警内容',
    riskPrediction: '次生灾害风险预测',
    riskTip: '根据预警类型与预警级别推算的发生概率，仅供参考，以官方发布为准',
    riskLevel: '风险{level}',
    riskHigh: '高风险',
    riskMedium: '中风险',
    riskLow: '低风险',
    defenseGuide: '防御指南',
    publishInfo: '发布信息',
    issueBy: '发布单位',
    issueTime: '发布时间',
    validPeriod: '预计时段',
    callHotline: '拨打气象服务热线 12121',
    share: '分享给亲友',
    signals: '预警信号',
    defensePoints: '防御要点',
    guideNote: "预警颜色和阈值参照中国的预警制度。请以所在地主管部门发布的预警和行动指引为准。",
    emergencyPhone: "中国大陆紧急与公共服务电话",
    usEmergencyPhone: "美国紧急与公共服务电话",
    materialList: '应急物资清单',
    prepared: '已备 {progress}%',
    evacuationTips: '避险要点',
    disclaimer: '查看免责声明',
    disclaimerTitle: '免责声明',
    disclaimerContent: "中国气象预警来自中国气象局授权的 WeatherCN 数据服务。全球灾害事件来自 GDACS，地震数据来自极数本源或美国地质调查局（USGS）。美国天气预警页面直接查询美国国家气象局（NWS）公告。\n\n本站定期收集并发布数据，覆盖范围有限，更新可能延迟、中断或不完整。历史记录和上次报告不能确认灾害目前是否仍在持续。未显示预警不代表安全。浏览器提醒仅在页面打开时检查，不能替代官方紧急通知。\n\n本站信息、指南和救援目录仅供参考。请遵循当地主管部门发布的最新指示。如有紧急情况，请拨打当地紧急电话。",
    iKnow: '我知道了',
    footerTools: "遇到紧急情况，请拨打所在地的急救或应急电话，并遵循接线员的指示。",
    contentZh: '详细内容为中文原文，仅供参考',
    statusActive: '生效中',
    defaultSource: '气象部门',
    notFound: '未找到该预警',
    alertCount: '{n} 条',
    focusArea: '重点影响区',
    settingsTitle: '设置',
    cache: '缓存',
    clearCache: '清除缓存',
    cacheInfo: '{n} 项缓存',
    cacheCleared: '缓存已清除',
    about: '关于',
    version: '版本',
    current: '当前',
    srcMock: '内置演示数据，无需配置，适合体验界面',
    srcWeathercn: '中国气象局授权官方数据，需在 config.js 配置 API Key',
    sourceSwitched: '数据源已切换，重新加载后生效',
    tabSettings: '设置',
    summaryAffect: '影响区域',
    summaryValid: '生效时间',
    summaryRisk: '主要风险',
    durationTo: '至',
    accessibility: '辅助功能',
    textSize: '文本大小',
    textStandard: '标准',
    textLarge: '大',
    textExtraLarge: '特大',
    highContrast: '高对比度',
    reduceMotion: '减少动效',
    on: '开',
    off: '关',
    navProducts: '产品目录',
    productsHint: '内容正在建设中，敬请期待',
    productsTitle: '产品目录',
    productsSubtitle: '选一个挑战：把救生圈投到落水者身边，或规划一条穿越森林的路线。',
    gameAquaName: 'AquaSentry 水上救援',
    gameAquaDesc: '发射口操作员视角，依据真实重力与空气阻力调整抛射角度，将救生圈送到落水者身边',
    gameAquaHow: "在水面拖动或轻触可直接瞄准，长按方向键微调，再按发射（或空格键）。第 3 关起需留意侧风并向上风向预留提前量。",
    gameAquaControls: { label: "瞄准与发射", left: "瞄向左侧", right: "瞄向右侧", up: "调高角度", down: "调低角度", fire: "发射" },
    gamePlayArea: "游戏区域",
    gameGraphicsUnavailable: "此浏览器无法显示游戏画面。",
    gamePyroName: 'PyroGuard 森林巡逻',
    gamePyroDesc: '网格解谜：在石头、树木与凹槽之间，找出收集全部树叶堆的最短路线',
    gamePyroHow: '使用 WASD/方向键、长按屏幕方向按钮，或在画面中滑动/点击相邻格子移动。参考目标步数并尽早清理余烬堆获取额外时间。',
    gamePyroControls: { label: '移动控制', up: '向上移动', left: '向左移动', down: '向下移动', right: '向右移动' },
    startDemo: '开始游戏',
    backToProducts: '‹ 返回产品目录',
    score: '得分',
    rescued: '已救起',
    distance: '巡逻距离',
    win: '✓ 任务完成',
    fail: '✕ 任务失败',
    level: '难度',
    target: '目标',
    angle: '角度',
    ready: '就绪',
    lock: '锁定',
    steps: '步数',
    gameLeaderboard: '本机排行榜',
    gameRank: '排名',
    gamePoints: '积分',
    gameTargetsSaved: '已救目标',
    gameRetries: '重试次数',
    gameRescuePoints: '救援积分',
    gameRoutePoints: '路线积分',
    gameTimePoints: '用时积分',
    gamePersonalBest: '个人最佳',
    gameNewBest: '个人新纪录',
    gameNoScores: '还没有完整通关记录。',
    gameAquaScoring: '通关七关后计分。积分取决于救援完成率和总用时，重试也计入。',
    gamePyroScoring: '通关七关后计分。积分取决于路线效率和总用时，重试的步数与时间也计入。',
    timeUsed: '用时',
    accuracy: '命中率',
    progress: '进度',
    failed: '✕ 任务失败',
    yourPath: '你的路程',
    bestPath: '最优路程',
    vsBest: '比最优多走',
    perfect: '完美！你走的就是最短路线',
    levelClear: '难度',
    nextLevel: '下一关',
    gameComplete: '游戏完成',
    gameReplay: '从第一关重玩',
    retry: '重试本关',
    gamePause: '暂停',
    gameResume: '继续',
    gamePaused: '游戏已暂停',
    gameRestart: '重新开始',
    gameSoundOn: '音效：开',
    gameSoundOff: '音效：关',
    gameWind: '风力',
    gameWindCalm: '无风',
    gamePar: '目标',
    gameEmberBonus: '余烬奖励 +3s',
    gameCalloutBuzzer: '压哨绝杀！',
    gameCalloutDeadeye: '精准命中！',
    gameCalloutAwesome: '太棒了！',
    heroTitle: '实时自然灾害预警',
    heroSub: '全国覆盖 · 官方气象数据 · 次生灾害风险预测 · 多语言支持',
    ctaChooseCity: '选择城市',
    footerRights: '© 2026 自然灾害预警。保留所有权利。',
    menu: '菜单',
    wind: '风',
    district: "区县",
    allDistricts: "全市",
    switchDistrict: "切换区县",
    cityWeatherNote: "天气为城市级实况",
    nationalSituation: "全国预警态势",
    nationalHint: "点击地图城市可直接切换",
    timeline: "预警动态时间线",
    typeDist: "灾害类型分布",
    trend: "预警数量趋势",
    trendBuilding: "数据积累中，浏览后将自动生成趋势",
    trendNationwide: "全国",
    topRisks: "当前次生风险 TOP",
    noTimeline: "暂无预警动态",
    countdown: "距预警结束",
    countdownEnded: "预警已到期",
    impactDiagram: "影响范围示意",
    recommended: "推荐应急物资",
    quizEntry: "知识测验",
    diagramReference: "参考点（城市中心）：",
    diagramSame: "与参考点相同",
    diagramUnavailable: "暂无方位和距离数据",
    diagramDirections: "北 东北 东 东南 南 西南 西 西北",
    causes: "灾害成因",
    preparation: "准备清单",
    quiz: "小测验",
    markRead: "标记为已读",
    readProgress: "学习进度",
    quizCorrect: "回答正确",
    quizWrong: "再想想",
    quizScore: "得分",
    quizRetry: "重新测验",
    quizDone: "本类测验完成",
    moreQuizSoon: "更多测验即将上线",
    firstAid: "成人急救",
    familyPlan: "家庭应急计划",
    packWizard: "应急包向导",
    prevStep: "上一步",
    nextStep: "下一步",
    finish: "完成",
    wizardScene: "选择使用场景",
    sceneHome: "居家",
    sceneCar: "车载",
    sceneOutdoor: "户外",
    wizardItems: "推荐物品",
    wizardDone: "向导完成，清单已保存",
    planMembers: "家庭成员及电话",
    planMeeting: "紧急集合点",
    planContact: "外地联络人",
    planNeeds: "特殊需求（老人/儿童/用药）",
    planSave: "保存计划",
    planSaved: "家庭计划已保存",
    planExport: "导出为文本",
    planCopied: "已复制到剪贴板",
    notifications: "预警提醒",
    notifEnable: "启用浏览器通知",
    notifInterval: "检查频率",
    notifTest: "发送测试通知",
    notifSent: "测试通知已发送",
    notifBlocked: "浏览器阻止了通知，请在站点设置中允许",
    notifLimit: "仅在本页面保持打开时有效",
    reqStats: "请求统计",
    totalRequests: "累计接口请求",
    resetAll: "重置全部本地数据",
    resetDone: "已重置",
    every15: "每 15 分钟",
    every30: "每 30 分钟",
    every60: "每 60 分钟",
    minShort: "分",
    hrShort: "小时",
    dayShort: "天",
    legendSafe: "无预警",
    legendAlert: "有预警",
    legendHigh: "高风险",
    districtCoverNote: "官方未细分到区的预警，按覆盖全市处理"
  },
  en: {
    appName: 'Natural Disaster Alert System',
    tabIndex: 'Alert Center',
    tabGuide: 'Guide',
    tabTools: 'Tools',
    language: 'Language',
    selectLanguage: 'Select Language',
    switchTip: 'Tap above to switch province (nationwide)',
    refresh: 'Refresh',
    mapScan: 'Rescan',
    scanning: 'Scanning…',
    scanDone: 'National status updated',
    realtimeWeather: 'Live Weather',
    providedBy: 'Data by {source}',
    redAlert: 'Red Alert',
    orangeAlert: 'Orange Alert',
    yellowAlert: 'Yellow Alert',
    blueAlert: 'Blue Alert',
    mockTip: 'Demo data is shown now. Configure API Key in utils/config.js to load official real-time alerts',
    fetchFailed: 'Failed to load alerts',
    retry: 'Reload',
    configHint: 'Check the API Key in utils/config.js and the request domain whitelist (during development, you can disable domain check in DevTools)',
    dataSource: 'Data source',
    cached: '(cached)',
    updatedAt: 'Updated {time}',
    activeAlerts: 'Active Alerts',
    total: '{n} in total',
    loading: 'Loading…',
    noAlerts: 'No active alerts',
    affectedArea: 'Affected Area',
    selectProvince: 'Select Province',
    close: 'Close',
    provinceHint: 'Pick a province, then a city. Dot: green = no alerts, yellow = alerts, red = red alert included',
    footerTip: 'Alerts are subject to official releases by national and local authorities',
    alertContent: 'Alert Details',
    riskPrediction: 'Secondary Disaster Risk',
    riskTip: 'Estimated probability based on alert type and level, for reference only',
    riskLevel: 'Risk {level}',
    riskHigh: 'High Risk',
    riskMedium: 'Medium Risk',
    riskLow: 'Low Risk',
    defenseGuide: 'Defense Guide',
    publishInfo: 'Issue Info',
    issueBy: 'Issued by',
    issueTime: 'Issue Time',
    validPeriod: 'Valid Period',
    callHotline: 'Call Weather Hotline 12121',
    share: 'Share',
    signals: 'Warning Signals',
    defensePoints: 'Key Actions',
    guideNote: "Warning colors and thresholds in these guides refer to Chinese warning systems. Follow the alerts and instructions issued for your location.",
    emergencyPhone: "Mainland China emergency and service numbers",
    usEmergencyPhone: "U.S. emergency and service numbers",
    materialList: 'Emergency Kit Checklist',
    prepared: '{progress}% ready',
    evacuationTips: 'Safety Tips',
    disclaimer: 'Disclaimer',
    disclaimerTitle: 'Disclaimer',
    disclaimerContent: "China weather warnings come from WeatherCN, a data service authorized by the China Meteorological Administration. Global disaster reports come from GDACS. Earthquake data comes from APIZERO or the U.S. Geological Survey (USGS). The U.S. weather alerts page requests bulletins directly from the National Weather Service (NWS).\n\nThis site collects and publishes data periodically. Coverage is limited, and updates may be delayed, interrupted, or incomplete. Archived or last-reported events do not confirm current conditions. No alert shown does not mean it is safe. Browser reminders only check while the page is open and cannot replace official emergency notifications.\n\nThe information, guides, and rescue directory are for reference. Follow the latest instructions from local authorities. In an emergency, call your local emergency number.",
    iKnow: 'Got it',
    footerTools: "In an emergency, call the emergency number for your location and follow the dispatcher’s instructions.",
    contentZh: 'Detailed content is in Chinese (original), for reference only',
    statusActive: 'Active',
    defaultSource: 'Meteorological department',
    notFound: 'Alert not found',
    alertCount: '{n} alerts',
    focusArea: 'Most affected area',
    settingsTitle: 'Settings',
    cache: 'Cache',
    clearCache: 'Clear cache',
    cacheInfo: '{n} cache entries',
    cacheCleared: 'Cache cleared',
    about: 'About',
    version: 'Version',
    current: 'Current',
    srcMock: 'Built-in demo data, no setup needed',
    srcWeathercn: 'CMA-authorized official data; set API Key in config.js',
    sourceSwitched: 'Data source switched, applies after reload',
    tabSettings: 'Settings',
    summaryAffect: 'Affected area',
    summaryValid: 'Valid period',
    summaryRisk: 'Key risks',
    durationTo: 'to',
    accessibility: 'Accessibility',
    textSize: 'Text size',
    textStandard: 'Standard',
    textLarge: 'Large',
    textExtraLarge: 'Extra large',
    highContrast: 'High contrast',
    reduceMotion: 'Reduce motion',
    on: 'On',
    off: 'Off',
    navProducts: 'Products',
    productsHint: 'Content is coming soon. Stay tuned.',
    productsTitle: 'Products',
    productsSubtitle: 'Pick a challenge. Land a rescue throw or plot a path through the forest.',
    gameAquaName: 'AquaSentry Water Rescue',
    gameAquaDesc: 'Operator view from the launcher: adjust launch angle with real gravity and air drag to land life rings on people in the water',
    gameAquaHow: "Drag or tap on the water to aim, hold arrows for fine aim, then press Launch (or Space). Compensate upwind from level 3 onward.",
    gameAquaControls: { label: "Aim and launch", left: "Aim left", right: "Aim right", up: "Aim higher", down: "Aim lower", fire: "Launch" },
    gamePlayArea: "Play area",
    gameGraphicsUnavailable: "This browser could not display the game.",
    gamePyroName: 'PyroGuard Forest Patrol',
    gamePyroDesc: 'Grid puzzle: find the shortest route to collect every leaf pile around rocks, trees and pits',
    gamePyroHow: 'Use WASD/arrows, hold the on-screen arrows, or swipe/tap a nearby tile to move. Aim for Par steps and clear glowing ember piles early for bonus time.',
    gamePyroControls: { label: 'Movement controls', up: 'Move up', left: 'Move left', down: 'Move down', right: 'Move right' },
    startDemo: 'Play game',
    backToProducts: '‹ Back to Products',
    score: 'Score',
    rescued: 'Rescued',
    distance: 'Patrol',
    win: '✓ Mission Complete',
    fail: '✕ Mission Failed',
    level: 'Level',
    target: 'Targets',
    angle: 'Angles',
    ready: 'Ready',
    lock: 'LOCK',
    steps: 'Steps',
    gameLeaderboard: 'Local leaderboard',
    gameRank: 'Rank',
    gamePoints: 'Points',
    gameTargetsSaved: 'Targets rescued',
    gameRetries: 'Retries',
    gameRescuePoints: 'Rescue points',
    gameRoutePoints: 'Route points',
    gameTimePoints: 'Time points',
    gamePersonalBest: 'Personal best',
    gameNewBest: 'New personal best',
    gameNoScores: 'No completed games yet.',
    gameAquaScoring: 'Finish all seven levels to score. Points depend on rescue completion and total time, including retries.',
    gamePyroScoring: 'Finish all seven levels to score. Points depend on route efficiency and total time. Steps and time from retries count.',
    timeUsed: 'Time',
    accuracy: 'Accuracy',
    progress: 'Progress',
    failed: '✕ Mission Failed',
    yourPath: 'Your route',
    bestPath: 'Best route',
    vsBest: 'Over shortest',
    perfect: 'Perfect! You took the shortest route',
    levelClear: 'Level',
    nextLevel: 'Next Level',
    gameComplete: 'Game complete',
    gameReplay: 'Play again from level 1',
    retry: 'Retry Level',
    gamePause: 'Pause',
    gameResume: 'Resume',
    gamePaused: 'Game Paused',
    gameRestart: 'Restart',
    gameSoundOn: 'Sound: On',
    gameSoundOff: 'Sound: Off',
    gameWind: 'Wind',
    gameWindCalm: 'Calm',
    gamePar: 'Par',
    gameEmberBonus: 'Ember bonus +3s',
    gameCalloutBuzzer: 'Buzzer Beater!',
    gameCalloutDeadeye: 'Deadeye!',
    gameCalloutAwesome: 'Awesome!',
    heroTitle: 'Real-Time Natural Disaster Alerts',
    heroSub: 'Nationwide coverage • Official meteorological data • Secondary-hazard risk forecasting • Multilingual support',
    ctaChooseCity: 'Choose a City',
    footerRights: '© 2026 Natural Disaster Alert. All rights reserved.',
    menu: 'Menu',
    wind: 'Wind',
    district: "District",
    allDistricts: "All districts",
    switchDistrict: "Switch district",
    cityWeatherNote: "City-level weather",
    nationalSituation: "National Alert Situation",
    nationalHint: "Click a city on the map to switch",
    timeline: "Alert Timeline",
    typeDist: "Disaster Type Distribution",
    trend: "Alert Count Trend",
    trendBuilding: "Collecting data; the trend builds as you browse",
    trendNationwide: "Nationwide",
    topRisks: "Top Secondary Risks",
    noTimeline: "No alert activity yet",
    countdown: "Ends in",
    countdownEnded: "Alert period ended",
    impactDiagram: "Impact Area Diagram",
    recommended: "Recommended Supplies",
    quizEntry: "Knowledge Quiz",
    diagramReference: "Reference point (city center):",
    diagramSame: "Same reference point",
    diagramUnavailable: "Direction and distance unavailable",
    diagramDirections: "N NE E SE S SW W NW",
    causes: "How It Forms",
    preparation: "Preparation Checklist",
    quiz: "Quick Quiz",
    markRead: "Mark as read",
    readProgress: "Learning Progress",
    quizCorrect: "Correct!",
    quizWrong: "Try again",
    quizScore: "Score",
    quizRetry: "Retake quiz",
    quizDone: "Quiz completed!",
    moreQuizSoon: "More quizzes coming soon",
    firstAid: "Adult first aid",
    familyPlan: "Family Emergency Plan",
    packWizard: "Kit Packing Guide",
    prevStep: "Back",
    nextStep: "Next",
    finish: "Finish",
    wizardScene: "Choose a scenario",
    sceneHome: "Home",
    sceneCar: "Vehicle",
    sceneOutdoor: "Outdoor",
    wizardItems: "Recommended items",
    wizardDone: "Done! Checklist saved",
    planMembers: "Family members & phones",
    planMeeting: "Emergency meeting point",
    planContact: "Out-of-town contact",
    planNeeds: "Special needs (elderly/children/medication)",
    planSave: "Save plan",
    planSaved: "Family plan saved",
    planExport: "Export as text",
    planCopied: "Copied to clipboard",
    notifications: "Alert Notifications",
    notifEnable: "Enable browser notifications",
    notifInterval: "Check interval",
    notifTest: "Send test notification",
    notifSent: "Test notification sent",
    notifBlocked: "Notifications blocked; allow them in site settings",
    notifLimit: "Works only while this page stays open",
    reqStats: "Request Statistics",
    totalRequests: "Total API requests",
    resetAll: "Reset all local data",
    resetDone: "Reset complete",
    every15: "Every 15 minutes",
    every30: "Every 30 minutes",
    every60: "Every 60 minutes",
    minShort: "min",
    hrShort: "hr",
    dayShort: "d",
    legendSafe: "No alert",
    legendAlert: "Alert",
    legendHigh: "High risk",
    districtCoverNote: "Alerts without district-level detail are treated as city-wide"
  },
  es: {
    appName: 'Alerta de Desastres Naturales',
    tabIndex: 'Centro de Alertas',
    tabGuide: 'Guía',
    tabTools: 'Herramientas',
    language: 'Idioma',
    selectLanguage: 'Seleccionar idioma',
    switchTip: 'Toque arriba para cambiar de provincia',
    refresh: 'Actualizar',
    mapScan: 'Escanear',
    scanning: 'Escaneando…',
    scanDone: 'Estado nacional actualizado',
    realtimeWeather: 'Clima en vivo',
    providedBy: 'Datos por {source}',
    redAlert: 'Alerta Roja',
    orangeAlert: 'Alerta Naranja',
    yellowAlert: 'Alerta Amarilla',
    blueAlert: 'Alerta Azul',
    mockTip: 'Mostrando datos de demostración. Configure la API Key en utils/config.js para ver alertas oficiales',
    fetchFailed: 'Error al cargar alertas',
    retry: 'Recargar',
    configHint: 'Revise la API Key en utils/config.js y el dominio autorizado de request',
    dataSource: 'Fuente de datos',
    cached: '(en caché)',
    updatedAt: 'Actualizado {time}',
    activeAlerts: 'Alertas Vigentes',
    total: '{n} en total',
    loading: 'Cargando…',
    noAlerts: 'No hay alertas vigentes',
    affectedArea: 'Área Afectada',
    selectProvince: 'Seleccionar provincia',
    close: 'Cerrar',
    provinceHint: 'Elija provincia y luego ciudad. Punto: verde = sin alertas, amarillo = alertas, rojo = incluye alerta roja',
    footerTip: 'Las alertas oficiales prevalecen',
    alertContent: 'Detalles de Alerta',
    riskPrediction: 'Riesgo de Desastres Secundarios',
    riskTip: 'Probabilidad estimada según tipo y nivel, solo referencia',
    riskLevel: 'Riesgo {level}',
    riskHigh: 'Riesgo Alto',
    riskMedium: 'Riesgo Medio',
    riskLow: 'Riesgo Bajo',
    defenseGuide: 'Guía de Defensa',
    publishInfo: 'Información',
    issueBy: 'Emitido por',
    issueTime: 'Hora de emisión',
    validPeriod: 'Período válido',
    callHotline: 'Llamar 12121',
    share: 'Compartir',
    signals: 'Señales de Alerta',
    defensePoints: 'Acciones clave',
    guideNote: "Los colores y umbrales corresponden a los sistemas de alerta chinos. Sigue los avisos e indicaciones emitidos para tu zona.",
    emergencyPhone: "Números de emergencia y servicios en China continental",
    usEmergencyPhone: "Números de emergencia y servicios en Estados Unidos",
    materialList: 'Kit de Emergencia',
    prepared: '{progress}% listo',
    evacuationTips: 'Consejos de Seguridad',
    disclaimer: 'Aviso legal',
    disclaimerTitle: 'Aviso legal',
    disclaimerContent: "Las alertas meteorológicas de China proceden de WeatherCN, un servicio de datos autorizado por la Administración Meteorológica de China. Los informes sobre desastres en el mundo proceden de GDACS. Los datos sísmicos proceden de APIZERO o del Servicio Geológico de Estados Unidos (USGS). La página de alertas de EE. UU. consulta directamente los avisos del Servicio Meteorológico Nacional (NWS).\n\nEste sitio recopila y publica datos periódicamente. La cobertura es limitada y las actualizaciones pueden retrasarse, interrumpirse o estar incompletas. Los registros históricos y los últimos informes no confirman la situación actual. La ausencia de alertas no indica que sea seguro. Los avisos del navegador solo se comprueban mientras la página está abierta y no sustituyen las notificaciones oficiales de emergencia.\n\nLa información, las guías y el directorio de rescate son orientativos. Siga las indicaciones más recientes de las autoridades locales. En caso de emergencia, llame al número de emergencias local.",
    iKnow: 'Entendido',
    footerTools: "En una emergencia, llama al número de emergencias de tu localidad y sigue las instrucciones del operador.",
    contentZh: 'El contenido detallado está en chino (original)',
    statusActive: 'Activa',
    defaultSource: 'Departamento Meteorológico',
    notFound: 'Alerta no encontrada',
    alertCount: '{n} alertas',
    focusArea: 'Zona más afectada',
    settingsTitle: 'Configuración',
    cache: 'Caché',
    clearCache: 'Limpiar caché',
    cacheInfo: '{n} entradas en caché',
    cacheCleared: 'Caché limpiada',
    about: 'Acerca de',
    version: 'Versión',
    current: 'Actual',
    srcMock: 'Datos de demostración integrados, sin configuración',
    srcWeathercn: 'Datos oficiales autorizados por la CMA; configure la clave API en config.js',
    sourceSwitched: 'Fuente de datos cambiada, se aplica tras recargar',
    tabSettings: 'Ajustes',
    summaryAffect: 'Zona afectada',
    summaryValid: 'Período de validez',
    summaryRisk: 'Riesgos principales',
    durationTo: 'a',
    accessibility: 'Accesibilidad',
    textSize: 'Tamaño del texto',
    textStandard: 'Estándar',
    textLarge: 'Grande',
    textExtraLarge: 'Muy grande',
    highContrast: 'Alto contraste',
    reduceMotion: 'Reducir animaciones',
    on: 'Sí',
    off: 'No',
    navProducts: 'Productos',
    productsHint: 'Próximamente. Esté atento.',
    productsTitle: 'Productos',
    productsSubtitle: 'Elige un reto. Lanza un salvavidas o traza una ruta por el bosque.',
    gameAquaName: 'AquaSentry Rescate Acuático',
    gameAquaDesc: 'Vista del operador del lanzador: ajusta el ángulo con gravedad y resistencia del aire reales para lanzar anillos salvavidas',
    gameAquaHow: "Arrastra o toca el agua para apuntar, mantén las flechas para ajustar y pulsa Lanzar (o Espacio). Desde el nivel 3 compensa el viento lateral.",
    gameAquaControls: { label: "Apuntar y lanzar", left: "Apuntar a la izquierda", right: "Apuntar a la derecha", up: "Apuntar más alto", down: "Apuntar más bajo", fire: "Lanzar" },
    gamePlayArea: "Área de juego",
    gameGraphicsUnavailable: "Este navegador no pudo mostrar el juego.",
    gamePyroName: 'PyroGuard Patrulla Forestal',
    gamePyroDesc: 'Puzle de cuadrícula: encuentra la ruta más corta para recoger todos los montones de hojas entre rocas, árboles y hoyos',
    gamePyroHow: 'Usa WASD/flechas, mantén las flechas en pantalla o desliza/toca una casilla cercana para moverte. Sigue la meta Óptima y recoge pronto las brasas para tiempo extra.',
    gamePyroControls: { label: 'Controles de movimiento', up: 'Mover hacia arriba', left: 'Mover a la izquierda', down: 'Mover hacia abajo', right: 'Mover a la derecha' },
    startDemo: 'Jugar',
    backToProducts: '‹ Volver a Productos',
    score: 'Puntos',
    rescued: 'Rescatados',
    distance: 'Patrulla',
    win: '✓ Misión cumplida',
    fail: '✕ Misión fallida',
    level: 'Nivel',
    target: 'Objetivos',
    angle: 'Ángulos',
    ready: 'Listo',
    lock: 'FIJADO',
    steps: 'Pasos',
    gameLeaderboard: 'Clasificación local',
    gameRank: 'Puesto',
    gamePoints: 'Puntos',
    gameTargetsSaved: 'Objetivos rescatados',
    gameRetries: 'Reintentos',
    gameRescuePoints: 'Puntos de rescate',
    gameRoutePoints: 'Puntos de ruta',
    gameTimePoints: 'Puntos por tiempo',
    gamePersonalBest: 'Récord personal',
    gameNewBest: 'Nuevo récord personal',
    gameNoScores: 'Aún no hay partidas completadas.',
    gameAquaScoring: 'Completa los siete niveles para puntuar. El rescate y el tiempo total incluyen los reintentos.',
    gamePyroScoring: 'Completa los siete niveles para puntuar. La eficiencia de la ruta y el tiempo total incluyen los reintentos.',
    timeUsed: 'Tiempo',
    accuracy: 'Precisión',
    progress: 'Progreso',
    failed: '✕ Misión fallida',
    yourPath: 'Tu ruta',
    bestPath: 'Ruta óptima',
    vsBest: 'Exceso sobre la óptima',
    perfect: '¡Perfecto! Tomaste la ruta más corta',
    levelClear: 'Nivel',
    nextLevel: 'Siguiente Nivel',
    gameComplete: 'Juego completado',
    gameReplay: 'Volver a jugar desde el nivel 1',
    retry: 'Reintentar Nivel',
    gamePause: 'Pausa',
    gameResume: 'Reanudar',
    gamePaused: 'Juego en pausa',
    gameRestart: 'Reiniciar',
    gameSoundOn: 'Sonido: Sí',
    gameSoundOff: 'Sonido: No',
    gameWind: 'Viento',
    gameWindCalm: 'Calma',
    gamePar: 'Óptimo',
    gameEmberBonus: 'Bono brasa +3s',
    gameCalloutBuzzer: '¡Sobre la bocina!',
    gameCalloutDeadeye: '¡Ojo de halcón!',
    gameCalloutAwesome: '¡Genial!',
    heroTitle: 'Alertas de Desastres Naturales en Tiempo Real',
    heroSub: 'Cobertura nacional · Datos meteorológicos oficiales · Predicción de riesgos secundarios · Multilingüe',
    ctaChooseCity: 'Elegir ciudad',
    footerRights: '© 2026 Alertas de Desastres Naturales. Todos los derechos reservados.',
    menu: 'Menú',
    wind: 'Viento',
    district: "Distrito",
    allDistricts: "Toda la ciudad",
    switchDistrict: "Cambiar distrito",
    cityWeatherNote: "Clima a nivel ciudad",
    nationalSituation: "Situación Nacional",
    nationalHint: "Haz clic en una ciudad del mapa",
    timeline: "Cronología de Alertas",
    typeDist: "Distribución de Tipos",
    trend: "Tendencia de Alertas",
    trendBuilding: "Acumulando datos; la tendencia se genera al navegar",
    trendNationwide: "Nacional",
    topRisks: "Riesgos Secundarios TOP",
    noTimeline: "Sin actividad por ahora",
    countdown: "Finaliza en",
    countdownEnded: "Periodo finalizado",
    impactDiagram: "Esquema de Impacto",
    recommended: "Suministros Recomendados",
    quizEntry: "Test de Conocimientos",
    diagramReference: "Punto de referencia (centro de la ciudad):",
    diagramSame: "Mismo punto de referencia",
    diagramUnavailable: "Dirección y distancia no disponibles",
    diagramDirections: "N NE E SE S SO O NO",
    causes: "Origen",
    preparation: "Lista de Preparación",
    quiz: "Mini Test",
    markRead: "Marcar como leído",
    readProgress: "Progreso de Aprendizaje",
    quizCorrect: "¡Correcto!",
    quizWrong: "Reinténtalo",
    quizScore: "Puntuación",
    quizRetry: "Rehacer test",
    quizDone: "¡Test completado!",
    moreQuizSoon: "Más tests pronto",
    firstAid: "Primeros auxilios para adultos",
    familyPlan: "Plan Familiar de Emergencia",
    packWizard: "Guía del Kit",
    prevStep: "Atrás",
    nextStep: "Siguiente",
    finish: "Finalizar",
    wizardScene: "Elige un escenario",
    sceneHome: "Hogar",
    sceneCar: "Vehículo",
    sceneOutdoor: "Exterior",
    wizardItems: "Artículos recomendados",
    wizardDone: "¡Listo! Lista guardada",
    planMembers: "Miembros y teléfonos",
    planMeeting: "Punto de encuentro",
    planContact: "Contacto fuera de la ciudad",
    planNeeds: "Necesidades especiales (mayores/niños/medicación)",
    planSave: "Guardar plan",
    planSaved: "Plan guardado",
    planExport: "Exportar texto",
    planCopied: "Copiado al portapapeles",
    notifications: "Notificaciones",
    notifEnable: "Activar notificaciones",
    notifInterval: "Intervalo de revisión",
    notifTest: "Notificación de prueba",
    notifSent: "Notificación enviada",
    notifBlocked: "Notificaciones bloqueadas; actívalas en ajustes del sitio",
    notifLimit: "Solo funciona con esta página abierta",
    reqStats: "Estadísticas",
    totalRequests: "Peticiones totales",
    resetAll: "Restablecer todos los datos",
    resetDone: "Restablecido",
    every15: "Cada 15 minutos",
    every30: "Cada 30 minutos",
    every60: "Cada 60 minutos",
    minShort: "min",
    hrShort: "h",
    dayShort: "d",
    legendSafe: "Sin alerta",
    legendAlert: "Alerta",
    legendHigh: "Riesgo alto",
    districtCoverNote: "Las alertas sin detalle de distrito se tratan como de toda la ciudad"
  },
  fr: {
    appName: 'Alerte Catastrophe Naturelle',
    tabIndex: 'Centre d’Alertes',
    tabGuide: 'Guide',
    tabTools: 'Outils',
    language: 'Langue',
    selectLanguage: 'Choisir la langue',
    switchTip: 'Touchez ci-dessus pour changer de province',
    refresh: 'Actualiser',
    mapScan: 'Réanalyser',
    scanning: 'Analyse…',
    scanDone: 'Situation nationale mise à jour',
    realtimeWeather: 'Météo en direct',
    providedBy: 'Données par {source}',
    redAlert: 'Alerte Rouge',
    orangeAlert: 'Alerte Orange',
    yellowAlert: 'Alerte Jaune',
    blueAlert: 'Alerte Bleue',
    mockTip: 'Données de démonstration. Configurez la clé API dans utils/config.js pour les alertes officielles',
    fetchFailed: 'Échec du chargement des alertes',
    retry: 'Recharger',
    configHint: 'Vérifiez la clé API dans utils/config.js et le domaine autorisé',
    dataSource: 'Source des données',
    cached: '(en cache)',
    updatedAt: 'Mis à jour {time}',
    activeAlerts: 'Alertes en cours',
    total: '{n} au total',
    loading: 'Chargement…',
    noAlerts: 'Aucune alerte en cours',
    affectedArea: 'Zone touchée',
    selectProvince: 'Choisir la province',
    close: 'Fermer',
    provinceHint: 'Choisissez une province puis une ville. Point : vert = aucune alerte, jaune = alertes, rouge = alerte rouge incluse',
    footerTip: 'Seules les alertes officielles font foi',
    alertContent: 'Détails de l’Alerte',
    riskPrediction: 'Risque de Catastrophes Secondaires',
    riskTip: 'Probabilité estimée selon le type et le niveau, à titre indicatif',
    riskLevel: 'Risque {level}',
    riskHigh: 'Risque Élevé',
    riskMedium: 'Risque Modéré',
    riskLow: 'Risque Faible',
    defenseGuide: 'Guide de Défense',
    publishInfo: 'Informations',
    issueBy: 'Émise par',
    issueTime: 'Heure d’émission',
    validPeriod: 'Période de validité',
    callHotline: 'Appeler le 12121',
    share: 'Partager',
    signals: 'Signaux d’Alerte',
    defensePoints: 'Mesures clés',
    guideNote: "Les couleurs et les seuils correspondent aux systèmes d’alerte chinois. Suivez les alertes et consignes émises pour votre lieu de résidence ou de passage.",
    emergencyPhone: "Numéros d’urgence et de services en Chine continentale",
    usEmergencyPhone: "Numéros d’urgence et de services aux États-Unis",
    materialList: 'Kit d’Urgence',
    prepared: '{progress}% prêt',
    evacuationTips: 'Conseils de Sécurité',
    disclaimer: 'Avertissement',
    disclaimerTitle: 'Avertissement',
    disclaimerContent: "Les alertes météorologiques en Chine proviennent de WeatherCN, un service de données autorisé par l’Administration météorologique de Chine. Les signalements de catastrophes dans le monde proviennent de GDACS. Les données sismiques proviennent d’APIZERO ou de l’Institut d’études géologiques des États-Unis (USGS). La page des alertes météo américaines interroge directement le National Weather Service (NWS).\n\nCe site recueille et publie des données périodiquement. La couverture est limitée et les mises à jour peuvent être retardées, interrompues ou incomplètes. Les archives et les derniers signalements ne confirment pas la situation actuelle. L’absence d’alerte affichée ne signifie pas qu’il n’y a aucun danger. Le navigateur ne vérifie les alertes que lorsque la page est ouverte. Ces rappels ne remplacent pas les notifications officielles d’urgence.\n\nLes informations, les guides et l’annuaire des secours sont fournis à titre indicatif. Suivez les consignes les plus récentes des autorités locales. En cas d’urgence, appelez le numéro d’urgence local.",
    iKnow: 'Compris',
    footerTools: "En cas d’urgence, appelez le numéro de secours local et suivez les consignes de l’opérateur.",
    contentZh: 'Contenu détaillé en chinois (original)',
    statusActive: 'En cours',
    defaultSource: 'Service météorologique',
    notFound: 'Alerte introuvable',
    alertCount: '{n} alertes',
    focusArea: 'Zone la plus touchée',
    settingsTitle: 'Réglages',
    cache: 'Cache',
    clearCache: 'Vider le cache',
    cacheInfo: '{n} entrées en cache',
    cacheCleared: 'Cache vidée',
    about: 'À propos',
    version: 'Version',
    current: 'Actuel',
    srcMock: 'Données de démonstration intégrées, aucune configuration',
    srcWeathercn: 'Données officielles autorisées par la CMA ; clé API dans config.js',
    sourceSwitched: 'Source de données changée, appliquée après rechargement',
    tabSettings: 'Paramètres',
    summaryAffect: 'Zone touchée',
    summaryValid: 'Période de validité',
    summaryRisk: 'Risques principaux',
    durationTo: 'à',
    accessibility: 'Accessibilité',
    textSize: 'Taille du texte',
    textStandard: 'Standard',
    textLarge: 'Grand',
    textExtraLarge: 'Très grand',
    highContrast: 'Contraste élevé',
    reduceMotion: 'Réduire les animations',
    on: 'Oui',
    off: 'Non',
    navProducts: 'Produits',
    productsHint: 'Contenu bientôt disponible. Restez à l’écoute.',
    productsTitle: 'Produits',
    productsSubtitle: 'Choisissez un défi. Lancez une bouée de sauvetage ou tracez un chemin en forêt.',
    gameAquaName: 'AquaSentry Sauvetage Aquatique',
    gameAquaDesc: 'Vue de l’opérateur du lanceur : ajustez l’angle avec la gravité et la traînée de l’air réelles pour lancer les bouées',
    gameAquaHow: "Glissez ou touchez l’eau pour viser, maintenez les flèches pour ajuster, puis choisissez Lancer (ou Espace). Dès le niveau 3, compensez le vent latéral.",
    gameAquaControls: { label: "Viser et lancer", left: "Viser à gauche", right: "Viser à droite", up: "Viser plus haut", down: "Viser plus bas", fire: "Lancer" },
    gamePlayArea: "Zone de jeu",
    gameGraphicsUnavailable: "Ce navigateur n’a pas pu afficher le jeu.",
    gamePyroName: 'PyroGuard Patrouille Forestière',
    gamePyroDesc: 'Puzzle en grille : trouvez le chemin le plus court pour collecter tous les tas de feuilles parmi rochers, arbres et fosses',
    gamePyroHow: 'Utilisez WASD/flèches, maintenez la croix directionnelle ou glissez/touchez une case voisine. Suivez l’objectif Optimal et collectez vite les braises pour gagner du temps.',
    gamePyroControls: { label: 'Commandes de déplacement', up: 'Monter', left: 'Aller à gauche', down: 'Descendre', right: 'Aller à droite' },
    startDemo: 'Jouer',
    backToProducts: '‹ Retour aux Produits',
    score: 'Score',
    rescued: 'Secourus',
    distance: 'Patrouille',
    win: '✓ Mission accomplie',
    fail: '✕ Mission échouée',
    level: 'Niveau',
    target: 'Cibles',
    angle: 'Angles',
    ready: 'Prêt',
    lock: 'VERROUILLÉ',
    steps: 'Pas',
    gameLeaderboard: 'Classement local',
    gameRank: 'Rang',
    gamePoints: 'Points',
    gameTargetsSaved: 'Cibles secourues',
    gameRetries: 'Nouvelles tentatives',
    gameRescuePoints: 'Points de sauvetage',
    gameRoutePoints: 'Points de parcours',
    gameTimePoints: 'Points de temps',
    gamePersonalBest: 'Record personnel',
    gameNewBest: 'Nouveau record personnel',
    gameNoScores: 'Aucune partie terminée pour le moment.',
    gameAquaScoring: 'Terminez les sept niveaux pour obtenir un score. Les sauvetages et le temps total incluent les nouvelles tentatives.',
    gamePyroScoring: 'Terminez les sept niveaux pour obtenir un score. Le parcours et le temps total incluent les nouvelles tentatives.',
    timeUsed: 'Temps',
    accuracy: 'Précision',
    progress: 'Progrès',
    failed: '✕ Mission échouée',
    yourPath: 'Votre chemin',
    bestPath: 'Chemin optimal',
    vsBest: 'Excès sur l’optimal',
    perfect: 'Parfait ! Vous avez pris le chemin le plus court',
    levelClear: 'Niveau',
    nextLevel: 'Niveau Suivant',
    gameComplete: 'Partie terminée',
    gameReplay: 'Rejouer depuis le niveau 1',
    retry: 'Recommencer le Niveau',
    gamePause: 'Pause',
    gameResume: 'Reprendre',
    gamePaused: 'Jeu en pause',
    gameRestart: 'Recommencer',
    gameSoundOn: 'Son : Activé',
    gameSoundOff: 'Son : Coupé',
    gameWind: 'Vent',
    gameWindCalm: 'Calme',
    gamePar: 'Optimal',
    gameEmberBonus: 'Bonus braise +3s',
    gameCalloutBuzzer: 'Tir au buzzer !',
    gameCalloutDeadeye: 'Tir parfait !',
    gameCalloutAwesome: 'Génial !',
    heroTitle: 'Alertes Catastrophes Naturelles en Temps Réel',
    heroSub: 'Couverture nationale · Données météorologiques officielles · Prévision des risques secondaires · Multilingue',
    ctaChooseCity: 'Choisir une ville',
    footerRights: '© 2026 Alertes Catastrophes Naturelles. Tous droits réservés.',
    menu: 'Menu',
    wind: 'Vent',
    district: "District",
    allDistricts: "Toute la ville",
    switchDistrict: "Changer de district",
    cityWeatherNote: "Météo au niveau ville",
    nationalSituation: "Situation Nationale",
    nationalHint: "Cliquez sur une ville de la carte",
    timeline: "Chronologie des Alertes",
    typeDist: "Répartition des Types",
    trend: "Tendance des Alertes",
    trendBuilding: "Données en cours de collecte ; la tendance se construit en naviguant",
    trendNationwide: "National",
    topRisks: "Principaux Risques Secondaires",
    noTimeline: "Aucune activité pour le moment",
    countdown: "Se termine dans",
    countdownEnded: "Période terminée",
    impactDiagram: "Schéma d’Impact",
    recommended: "Fournitures Recommandées",
    quizEntry: "Quiz de Connaissances",
    diagramReference: "Point de référence (centre-ville) :",
    diagramSame: "Même point de référence",
    diagramUnavailable: "Direction et distance indisponibles",
    diagramDirections: "N NE E SE S SO O NO",
    causes: "Causes",
    preparation: "Liste de Préparation",
    quiz: "Petit Quiz",
    markRead: "Marquer comme lu",
    readProgress: "Progression",
    quizCorrect: "Correct !",
    quizWrong: "Réessayez",
    quizScore: "Score",
    quizRetry: "Refaire le quiz",
    quizDone: "Quiz terminé !",
    moreQuizSoon: "D’autres quiz bientôt",
    firstAid: "Premiers secours pour adultes",
    familyPlan: "Plan Familial d’Urgence",
    packWizard: "Guide du Kit",
    prevStep: "Précédent",
    nextStep: "Suivant",
    finish: "Terminer",
    wizardScene: "Choisissez un scénario",
    sceneHome: "Domicile",
    sceneCar: "Véhicule",
    sceneOutdoor: "Extérieur",
    wizardItems: "Articles recommandés",
    wizardDone: "Terminé ! Liste enregistrée",
    planMembers: "Membres et téléphones",
    planMeeting: "Point de rassemblement",
    planContact: "Contact hors de la ville",
    planNeeds: "Besoins particuliers (personnes âgées/enfants/médicaments)",
    planSave: "Enregistrer",
    planSaved: "Plan enregistré",
    planExport: "Exporter le texte",
    planCopied: "Copié dans le presse-papiers",
    notifications: "Notifications",
    notifEnable: "Activer les notifications",
    notifInterval: "Intervalle de vérification",
    notifTest: "Notification de test",
    notifSent: "Notification envoyée",
    notifBlocked: "Notifications bloquées ; autorisez-les dans les réglages du site",
    notifLimit: "Fonctionne uniquement si la page reste ouverte",
    reqStats: "Statistiques",
    totalRequests: "Requêtes API totales",
    resetAll: "Réinitialiser toutes les données",
    resetDone: "Réinitialisé",
    every15: "Toutes les 15 minutes",
    every30: "Toutes les 30 minutes",
    every60: "Toutes les 60 minutes",
    minShort: "min",
    hrShort: "h",
    dayShort: "j",
    legendSafe: "Aucune alerte",
    legendAlert: "Alerte",
    legendHigh: "Risque élevé",
    districtCoverNote: "Les alertes sans détail de district sont considérées comme couvrant toute la ville"
  },
  it: {
    appName: 'Allerta Disastri Naturali',
    tabIndex: 'Centro Allerte',
    tabGuide: 'Guida',
    tabTools: 'Strumenti',
    language: 'Lingua',
    selectLanguage: 'Seleziona lingua',
    switchTip: 'Tocca sopra per cambiare provincia',
    refresh: 'Aggiorna',
    mapScan: 'Riscansione',
    scanning: 'Scansione…',
    scanDone: 'Situazione nazionale aggiornata',
    realtimeWeather: 'Meteo in tempo reale',
    providedBy: 'Dati da {source}',
    redAlert: 'Allerta Rossa',
    orangeAlert: 'Allerta Arancione',
    yellowAlert: 'Allerta Gialla',
    blueAlert: 'Allerta Blu',
    mockTip: 'Dati dimostrativi. Configura la chiave API in utils/config.js per le allerte ufficiali',
    fetchFailed: 'Errore nel caricamento delle allerte',
    retry: 'Ricarica',
    configHint: 'Controlla la chiave API in utils/config.js e il dominio autorizzato',
    dataSource: 'Fonte dati',
    cached: '(in cache)',
    updatedAt: 'Aggiornato {time}',
    activeAlerts: 'Allerte Attive',
    total: '{n} in totale',
    loading: 'Caricamento…',
    noAlerts: 'Nessuna allerta attiva',
    affectedArea: 'Area Interessata',
    selectProvince: 'Seleziona provincia',
    close: 'Chiudi',
    provinceHint: 'Scegli una provincia e poi una città. Punto: verde = nessuna allerta, giallo = allerte, rosso = include allerta rossa',
    footerTip: 'Fanno fede solo le allerte ufficiali',
    alertContent: 'Dettagli Allerta',
    riskPrediction: 'Rischio Catastrofi Secondarie',
    riskTip: 'Probabilità stimata in base a tipo e livello, solo riferimento',
    riskLevel: 'Rischio {level}',
    riskHigh: 'Rischio Alto',
    riskMedium: 'Rischio Medio',
    riskLow: 'Rischio Basso',
    defenseGuide: 'Guida di Difesa',
    publishInfo: 'Informazioni',
    issueBy: 'Emessa da',
    issueTime: 'Ora di emissione',
    validPeriod: 'Periodo di validità',
    callHotline: 'Chiama 12121',
    share: 'Condividi',
    signals: 'Segnali di Allerta',
    defensePoints: 'Azioni chiave',
    guideNote: "Colori e soglie si riferiscono ai sistemi di allerta cinesi. Segui le allerte e le istruzioni emesse per il luogo in cui ti trovi.",
    emergencyPhone: "Numeri di emergenza e di servizio nella Cina continentale",
    usEmergencyPhone: "Numeri di emergenza e di servizio negli Stati Uniti",
    materialList: 'Kit di Emergenza',
    prepared: '{progress}% pronto',
    evacuationTips: 'Consigli di Sicurezza',
    disclaimer: 'Disclaimer',
    disclaimerTitle: 'Disclaimer',
    disclaimerContent: "Le allerte meteorologiche per la Cina provengono da WeatherCN, un servizio di dati autorizzato dall’Amministrazione meteorologica cinese. Le segnalazioni di disastri nel mondo provengono da GDACS. I dati sui terremoti provengono da APIZERO o dal Servizio geologico degli Stati Uniti (USGS). La pagina delle allerte meteo USA consulta direttamente i bollettini del National Weather Service (NWS).\n\nIl sito raccoglie e pubblica i dati periodicamente. La copertura è limitata e gli aggiornamenti possono essere in ritardo, interrotti o incompleti. Gli archivi e le ultime segnalazioni non confermano la situazione attuale. L’assenza di allerte visualizzate non indica che non ci sia pericolo. Il browser controlla le allerte solo mentre la pagina è aperta. Questi promemoria non sostituiscono le notifiche ufficiali di emergenza.\n\nLe informazioni, le guide e l’elenco dei soccorsi sono forniti a titolo informativo. Segui le indicazioni più recenti delle autorità locali. In caso di emergenza, chiama il numero di emergenza locale.",
    iKnow: 'Ho capito',
    footerTools: "In caso di emergenza, chiama il numero di soccorso locale e segui le istruzioni dell’operatore.",
    contentZh: 'Contenuto dettagliato in cinese (originale)',
    statusActive: 'Attiva',
    defaultSource: 'Dipartimento meteorologico',
    notFound: 'Allerta non trovata',
    alertCount: '{n} allerte',
    focusArea: 'Area più colpita',
    settingsTitle: 'Impostazioni',
    cache: 'Cache',
    clearCache: 'Svuota cache',
    cacheInfo: '{n} voci in cache',
    cacheCleared: 'Cache svuotata',
    about: 'Informazioni',
    version: 'Versione',
    current: 'Attuale',
    srcMock: 'Dati demo integrati, nessuna configurazione',
    srcWeathercn: 'Dati ufficiali autorizzati dalla CMA; chiave API in config.js',
    sourceSwitched: 'Sorgente dati cambiata, si applica dopo il ricaricamento',
    tabSettings: 'Impostazioni',
    summaryAffect: 'Area interessata',
    summaryValid: 'Periodo di validità',
    summaryRisk: 'Rischi principali',
    durationTo: 'a',
    accessibility: 'Accessibilità',
    textSize: 'Dimensione del testo',
    textStandard: 'Standard',
    textLarge: 'Grande',
    textExtraLarge: 'Extra grande',
    highContrast: 'Alto contrasto',
    reduceMotion: 'Ridurre le animazioni',
    on: 'Sì',
    off: 'No',
    navProducts: 'Prodotti',
    productsHint: 'Contenuti in arrivo. Restate sintonizzati.',
    productsTitle: 'Prodotti',
    productsSubtitle: 'Scegli una sfida. Lancia un salvagente o traccia un percorso nel bosco.',
    gameAquaName: 'AquaSentry Salvataggio Acquatico',
    gameAquaDesc: 'Vista operatore del lanciatore: regola l’angolo con gravità e resistenza dell’aria reali per lanciare le ciambelle salvagente',
    gameAquaHow: "Trascina o tocca sull’acqua per mirare, tieni premute le frecce per regolazioni fini e premi Lancia (o Spazio). Dal livello 3 compensa il vento trasversale.",
    gameAquaControls: { label: "Mira e lancia", left: "Mira a sinistra", right: "Mira a destra", up: "Mira più in alto", down: "Mira più in basso", fire: "Lancia" },
    gamePlayArea: "Area di gioco",
    gameGraphicsUnavailable: "Questo browser non è riuscito a mostrare il gioco.",
    gamePyroName: 'PyroGuard Pattuglia Forestale',
    gamePyroDesc: 'Puzzle a griglia: trova il percorso più breve per raccogliere tutti i cumuli di foglie tra rocce, alberi e buche',
    gamePyroHow: 'Usa WASD/frecce, tieni premuti i tasti direzionali o scorri/tocca una casella vicina per muoverti. Segui il target Ottimale e raccogli subito i cumuli di braci per tempo extra.',
    gamePyroControls: { label: 'Comandi di movimento', up: 'Muovi in alto', left: 'Muovi a sinistra', down: 'Muovi in basso', right: 'Muovi a destra' },
    startDemo: 'Gioca',
    backToProducts: '‹ Torna ai Prodotti',
    score: 'Punti',
    rescued: 'Salvati',
    distance: 'Pattuglia',
    win: '✓ Missione completata',
    fail: '✕ Missione fallita',
    level: 'Livello',
    target: 'Obiettivi',
    angle: 'Angoli',
    ready: 'Pronto',
    lock: 'BLOCCATO',
    steps: 'Passi',
    gameLeaderboard: 'Classifica locale',
    gameRank: 'Posizione',
    gamePoints: 'Punti',
    gameTargetsSaved: 'Bersagli salvati',
    gameRetries: 'Tentativi ripetuti',
    gameRescuePoints: 'Punti di soccorso',
    gameRoutePoints: 'Punti del percorso',
    gameTimePoints: 'Punti per il tempo',
    gamePersonalBest: 'Record personale',
    gameNewBest: 'Nuovo record personale',
    gameNoScores: 'Nessuna partita completata.',
    gameAquaScoring: 'Completa tutti e sette i livelli per ottenere punti. I salvataggi e il tempo totale includono i tentativi ripetuti.',
    gamePyroScoring: 'Completa tutti e sette i livelli per ottenere punti. Il percorso e il tempo totale includono i tentativi ripetuti.',
    timeUsed: 'Tempo',
    accuracy: 'Precisione',
    progress: 'Avanzamento',
    failed: '✕ Missione fallita',
    yourPath: 'Il tuo percorso',
    bestPath: 'Percorso ottimale',
    vsBest: 'Eccesso sull’ottimale',
    perfect: 'Perfetto! Hai preso il percorso più breve',
    levelClear: 'Livello',
    nextLevel: 'Livello Successivo',
    gameComplete: 'Partita completata',
    gameReplay: 'Rigioca dal livello 1',
    retry: 'Riprova Livello',
    gamePause: 'Pausa',
    gameResume: 'Riprendi',
    gamePaused: 'Gioco in pausa',
    gameRestart: 'Ricomincia',
    gameSoundOn: 'Audio: On',
    gameSoundOff: 'Audio: Off',
    gameWind: 'Vento',
    gameWindCalm: 'Calma',
    gamePar: 'Ottimale',
    gameEmberBonus: 'Bonus brace +3s',
    gameCalloutBuzzer: 'Sulla sirena!',
    gameCalloutDeadeye: 'Centro perfetto!',
    gameCalloutAwesome: 'Fantastico!',
    heroTitle: 'Allerte Disastri Naturali in Tempo Reale',
    heroSub: 'Copertura nazionale · Dati meteorologici ufficiali · Previsione dei rischi secondari · Multilingue',
    ctaChooseCity: 'Scegli una città',
    footerRights: '© 2026 Allerte Disastri Naturali. Tutti i diritti riservati.',
    menu: 'Menu',
    wind: 'Vento',
    district: "Distretto",
    allDistricts: "Tutta la città",
    switchDistrict: "Cambia distretto",
    cityWeatherNote: "Meteo a livello città",
    nationalSituation: "Situazione Nazionale",
    nationalHint: "Clicca su una città della mappa",
    timeline: "Cronologia Allerte",
    typeDist: "Distribuzione dei Tipi",
    trend: "Andamento Allerte",
    trendBuilding: "Dati in raccolta; l’andamento si creerà durante la navigazione",
    trendNationwide: "Nazionale",
    topRisks: "Principali Rischi Secondari",
    noTimeline: "Nessuna attività al momento",
    countdown: "Termina tra",
    countdownEnded: "Periodo terminato",
    impactDiagram: "Schema d’Impatto",
    recommended: "Forniture Consigliate",
    quizEntry: "Quiz di Conoscenza",
    diagramReference: "Punto di riferimento (centro città):",
    diagramSame: "Stesso punto di riferimento",
    diagramUnavailable: "Direzione e distanza non disponibili",
    diagramDirections: "N NE E SE S SO O NO",
    causes: "Cause",
    preparation: "Lista di Preparazione",
    quiz: "Quiz Veloce",
    markRead: "Segna come letto",
    readProgress: "Avanzamento",
    quizCorrect: "Corretto!",
    quizWrong: "Riprova",
    quizScore: "Punteggio",
    quizRetry: "Rifai il quiz",
    quizDone: "Quiz completato!",
    moreQuizSoon: "Altri quiz in arrivo",
    firstAid: "Primo soccorso per adulti",
    familyPlan: "Piano Familiare di Emergenza",
    packWizard: "Guida Kit",
    prevStep: "Indietro",
    nextStep: "Avanti",
    finish: "Fine",
    wizardScene: "Scegli uno scenario",
    sceneHome: "Casa",
    sceneCar: "Veicolo",
    sceneOutdoor: "Outdoor",
    wizardItems: "Articoli consigliati",
    wizardDone: "Fatto! Lista salvata",
    planMembers: "Membri e telefoni",
    planMeeting: "Punto d’incontro",
    planContact: "Contatto fuori città",
    planNeeds: "Esigenze speciali (anziani/bambini/farmaci)",
    planSave: "Salva piano",
    planSaved: "Piano salvato",
    planExport: "Esporta testo",
    planCopied: "Copiato negli appunti",
    notifications: "Notifiche",
    notifEnable: "Abilita notifiche",
    notifInterval: "Intervallo di controllo",
    notifTest: "Notifica di test",
    notifSent: "Notifica inviata",
    notifBlocked: "Notifiche bloccate; autorizzale nelle impostazioni del sito",
    notifLimit: "Funziona solo con la pagina aperta",
    reqStats: "Statistiche",
    totalRequests: "Richieste API totali",
    resetAll: "Reimposta tutti i dati",
    resetDone: "Reimpostato",
    every15: "Ogni 15 minuti",
    every30: "Ogni 30 minuti",
    every60: "Ogni 60 minuti",
    minShort: "min",
    hrShort: "h",
    dayShort: "g",
    legendSafe: "Nessuna allerta",
    legendAlert: "Allerta",
    legendHigh: "Rischio alto",
    districtCoverNote: "Le allerte senza dettaglio di distretto sono considerate come estese a tutta la città"
  },
  ja: {
    appName: "自然災害警報システム",
    tabIndex: "警報センター",
    tabGuide: "防災ガイド",
    tabTools: "防災ツール",
    language: "言語",
    selectLanguage: "言語を選択",
    switchTip: "上のエリアをタップして省・地域を切り替え（全国対応）",
    refresh: "更新",
    mapScan: "再スキャン",
    scanning: "スキャン中…",
    scanDone: "全国の状況を更新しました",
    realtimeWeather: "現在の天気",
    providedBy: "{source} 提供",
    redAlert: "赤色警報",
    orangeAlert: "橙色警報",
    yellowAlert: "黄色警報",
    blueAlert: "青色警報",
    mockTip: "現在デモデータを表示しています。API キーを設定すると公式リアルタイム警報が表示されます",
    fetchFailed: "警報データの取得に失敗しました",
    retry: "再読み込み",
    configHint: "utils/config.js の API キー設定とリクエストドメイン設定を確認してください",
    dataSource: "データ出典",
    cached: "（キャッシュ）",
    updatedAt: "{time} 更新",
    activeAlerts: "現在発表中の警報",
    total: "合計 {n} 件",
    loading: "読み込み中…",
    noAlerts: "現在発表中の警報はありません",
    affectedArea: "影響地域",
    selectProvince: "省・地域を選択",
    close: "閉じる",
    provinceHint: "省を選択すると都市一覧が表示されます。緑＝警報なし、黄＝警報あり、赤＝赤色警報あり",
    footerTip: "警報情報は各国の公式機関および自治体の最新発表をご確認ください",
    alertContent: "警報の詳細",
    riskPrediction: "二次災害リスク",
    riskTip: "警報種別とレベルから推定した参考情報です。公式発表を優先してください",
    riskLevel: "リスク{level}",
    riskHigh: "高リスク",
    riskMedium: "中リスク",
    riskLow: "低リスク",
    defenseGuide: "防災ガイド",
    publishInfo: "発表情報",
    issueBy: "発表機関",
    issueTime: "発表時刻",
    validPeriod: "対象期間",
    callHotline: "気象相談窓口 12121 に発信",
    share: "共有",
    signals: "警報基準",
    defensePoints: "主な行動",
    guideNote: "警報の色と基準は中国の警報制度を参照しています。お住まいの地域の公式発表と指示に従ってください。",
    emergencyPhone: "中国本土の緊急・公共サービス番号",
    usEmergencyPhone: "米国の緊急・公共サービス番号",
    materialList: "非常用持ち出しチェックリスト",
    prepared: "準備率 {progress}%",
    evacuationTips: "避難・安全のポイント",
    disclaimer: "免責事項",
    disclaimerTitle: "免責事項",
    disclaimerContent: "中国の気象警報は中国気象局公認の WeatherCN、世界の災害報告は GDACS、地震データは APIZERO または米国地質調査所（USGS）、米国気象警報は米国国立気象局（NWS）から取得しています。\n\n本サイトはデータを定期的に収集・公開しており、対象範囲には制限があり、更新の遅延・中断・欠落が生じる場合があります。過去の記録や最終報告は現在の状況を保証しません。警報が表示されていないことは安全を意味しません。ブラウザ通知はページを開いている間のみ機能し、公式の緊急通報に代わるものではありません。\n\n本サイトの情報・ガイド・救助ディレクトリは参考情報です。自治体の最新指示に従い、緊急時は地域の緊急電話番号へ通報してください。",
    iKnow: "確認しました",
    footerTools: "緊急時はお住まいの地域の緊急電話番号に連絡し、オペレーターの指示に従ってください。",
    contentZh: "詳細本文は中国語原文です（参考）",
    statusActive: "発表中",
    defaultSource: "気象機関",
    notFound: "警報が見つかりません",
    alertCount: "{n} 件",
    focusArea: "重点影響地域",
    settingsTitle: "設定",
    cache: "キャッシュ",
    clearCache: "キャッシュを削除",
    cacheInfo: "キャッシュ {n} 件",
    cacheCleared: "キャッシュを削除しました",
    about: "このサイトについて",
    version: "バージョン",
    current: "現在",
    srcMock: "内蔵デモデータ（設定不要）",
    srcWeathercn: "中国気象局公認データ（config.js で API キー設定）",
    sourceSwitched: "データソースを切り替えました（再読み込み後に反映）",
    tabSettings: "設定",
    summaryAffect: "影響地域",
    summaryValid: "対象期間",
    summaryRisk: "主なリスク",
    durationTo: "〜",
    accessibility: "アクセシビリティ",
    textSize: "文字サイズ",
    textStandard: "標準",
    textLarge: "大",
    textExtraLarge: "特大",
    highContrast: "高コントラスト",
    reduceMotion: "動きを減らす",
    on: "オン",
    off: "オフ",
    navProducts: "ミニゲーム",
    productsHint: "コンテンツは準備中です。",
    productsTitle: "防災ミニゲーム",
    productsSubtitle: "チャレンジを選択して、救助投てきや森林パトロールを体験できます。",
    gameAquaName: "AquaSentry 水難救助",
    gameAquaDesc: "重力と空気抵抗を考慮して発射角度を調整し、水中の被災者へ浮き輪を届ける救助ゲーム",
    gameAquaHow: "水面をドラッグまたはタップして狙い、矢印で微調整して発射（またはスペースキー）。レベル3以降は風向きを補正してください。",
    gameAquaControls: {"label":"照準と発射","left":"左に狙う","right":"右に狙う","up":"高く狙う","down":"低く狙う","fire":"発射"},
    gamePlayArea: "プレイエリア",
    gameGraphicsUnavailable: "このブラウザではゲーム画面を表示できませんでした。",
    gamePyroName: "PyroGuard 森林パトロール",
    gamePyroDesc: "岩・木・穴を避けて最短ルートですべての落ち葉山を回収するグリッドパズル",
    gamePyroHow: "WASD／矢印キー、画面の矢印ボタン、または隣接マスのタップ／スワイプで移動。パー手数を目指し、火種は早めに処理してボーナスタイムを獲得しましょう。",
    gamePyroControls: {"label":"移動操作","up":"上へ移動","left":"左へ移動","down":"下へ移動","right":"右へ移動"},
    startDemo: "プレイする",
    backToProducts: "‹ ミニゲーム一覧に戻る",
    score: "スコア",
    rescued: "救助済み",
    distance: "巡回",
    win: "✓ ミッションクリア",
    fail: "✕ ミッション失敗",
    level: "レベル",
    target: "目標",
    angle: "角度",
    ready: "準備完了",
    lock: "ロック",
    steps: "手数",
    gameLeaderboard: "ローカルランキング",
    gameRank: "順位",
    gamePoints: "ポイント",
    gameTargetsSaved: "救助人数",
    gameRetries: "リトライ",
    gameRescuePoints: "救助点",
    gameRoutePoints: "ルート点",
    gameTimePoints: "タイム点",
    gamePersonalBest: "自己ベスト",
    gameNewBest: "自己ベスト更新",
    gameNoScores: "完了した記録はまだありません。",
    gameAquaScoring: "全7レベルをクリアすると集計されます。リトライを含む救助状況と合計時間で採点されます。",
    gamePyroScoring: "全7レベルをクリアすると集計されます。リトライを含む手数効率と合計時間で採点されます。",
    timeUsed: "時間",
    accuracy: "命中率",
    progress: "進捗",
    failed: "✕ ミッション失敗",
    yourPath: "あなたのルート",
    bestPath: "最短ルート",
    vsBest: "最短との差",
    perfect: "パーフェクト！最短ルート達成",
    levelClear: "レベル",
    nextLevel: "次のレベル",
    gameComplete: "ゲームクリア",
    gameReplay: "レベル1からやり直す",
    gamePause: "一時停止",
    gameResume: "再開",
    gamePaused: "一時停止中",
    gameRestart: "リスタート",
    gameSoundOn: "効果音: オン",
    gameSoundOff: "効果音: オフ",
    gameWind: "風",
    gameWindCalm: "無風",
    gamePar: "パー",
    gameEmberBonus: "火種ボーナス +3秒",
    gameCalloutBuzzer: "ブザービーター！",
    gameCalloutDeadeye: "精密ヒット！",
    gameCalloutAwesome: "ナイス！",
    heroTitle: "リアルタイム自然災害警報",
    heroSub: "全国対応 • 公式気象データ • 二次災害リスク提示 • 多言語サポート",
    ctaChooseCity: "都市を選ぶ",
    footerRights: "© 2026 Natural Disaster Alert. All rights reserved.",
    menu: "メニュー",
    wind: "風",
    district: "区・県",
    allDistricts: "すべての区・県",
    switchDistrict: "区・県を切り替え",
    cityWeatherNote: "都市レベルの天気",
    nationalSituation: "全国の警報状況",
    nationalHint: "地図上の都市をクリックして切り替え",
    timeline: "警報タイムライン",
    typeDist: "災害種別の分布",
    trend: "警報件数の推移",
    trendBuilding: "データ収集中。閲覧に応じて推移が表示されます",
    trendNationwide: "全国",
    topRisks: "主な二次災害リスク",
    noTimeline: "警報履歴はまだありません",
    countdown: "終了まで",
    countdownEnded: "対象期間が終了しました",
    impactDiagram: "影響範囲図",
    recommended: "推奨備蓄品",
    quizEntry: "防災クイズ",
    diagramReference: "基準点（市中心）:",
    diagramSame: "同一基準点",
    diagramUnavailable: "方角・距離データなし",
    diagramDirections: "北 北東 東 南東 南 南西 西 北西",
    causes: "発生の仕組み",
    preparation: "備蓄チェックリスト",
    quiz: "ミニクイズ",
    markRead: "既読にする",
    readProgress: "学習進捗",
    quizCorrect: "正解！",
    quizWrong: "もう一度",
    quizScore: "スコア",
    quizRetry: "もう一度挑戦",
    quizDone: "クイズ完了！",
    moreQuizSoon: "今後クイズを追加予定です",
    firstAid: "成人の応急手当",
    familyPlan: "家族の防災計画",
    packWizard: "防災バッグ準備ガイド",
    prevStep: "戻る",
    nextStep: "次へ",
    finish: "完了",
    wizardScene: "シーンを選択",
    sceneHome: "自宅",
    sceneCar: "車内",
    sceneOutdoor: "屋外",
    wizardItems: "推奨アイテム",
    wizardDone: "完了！リストを保存しました",
    planMembers: "家族の連絡先・電話番号",
    planMeeting: "緊急時の集合場所",
    planContact: "遠方の緊急連絡先",
    planNeeds: "配慮が必要な事項（高齢者・子ども・常備薬）",
    planSave: "計画を保存",
    planSaved: "家族の防災計画を保存しました",
    planExport: "テキストとして書き出し",
    planCopied: "クリップボードにコピーしました",
    notifications: "警報通知",
    notifEnable: "ブラウザ通知を有効にする",
    notifInterval: "確認間隔",
    notifTest: "テスト通知を送信",
    notifSent: "テスト通知を送信しました",
    notifBlocked: "通知がブロックされています。サイト設定で許可してください",
    notifLimit: "このページが開いている間のみ機能します",
    reqStats: "リクエスト統計",
    totalRequests: "API 取得試行回数",
    resetAll: "ローカルデータをすべて初期化",
    resetDone: "初期化しました",
    every15: "15分ごと",
    every30: "30分ごと",
    every60: "60分ごと",
    minShort: "分",
    hrShort: "時間",
    dayShort: "日",
    legendSafe: "警報なし",
    legendAlert: "警報あり",
    legendHigh: "高リスク",
    districtCoverNote: "区・県の指定がない警報は市全域が対象とみなされます"
  }
};

// ---- 灾害类型名称（5 语言） ----
var DISASTERS = {
  zh: { 暴雨: '暴雨', 台风: '台风', 高温: '高温', 寒潮: '寒潮', 暴雪: '暴雪', 大雾: '大雾', 雷电: '雷电', 大风: '大风', 冰雹: '冰雹', 沙尘: '沙尘', 干旱: '干旱', 洪水: '洪水', 地质灾害: '地质灾害', 森林火险: '森林火险', 霜冻: '霜冻', 海浪: '海浪', 道路结冰: '道路结冰', 气象: '气象' },
  en: { 暴雨: 'Rainstorm', 台风: 'Typhoon', 高温: 'High Temperature', 寒潮: 'Cold Wave', 暴雪: 'Blizzard', 大雾: 'Fog', 雷电: 'Thunderstorm', 大风: 'Gale', 冰雹: 'Hail', 沙尘: 'Sandstorm', 干旱: 'Drought', 洪水: 'Flood', 地质灾害: 'Geological Disaster', 森林火险: 'Forest Fire', 霜冻: 'Frost', 海浪: 'Sea Waves', 道路结冰: 'Icy Roads', 气象: 'Weather' },
  es: { 暴雨: 'Lluvia torrencial', 台风: 'Tifón', 高温: 'Temperatura alta', 寒潮: 'Ola de frío', 暴雪: 'Tormenta de nieve', 大雾: 'Niebla', 雷电: 'Tormenta eléctrica', 大风: 'Viento fuerte', 冰雹: 'Granizo', 沙尘: 'Tormenta de arena', 干旱: 'Sequía', 洪水: 'Inundación', 地质灾害: 'Desastre geológico', 森林火险: 'Incendio forestal', 霜冻: 'Helada', 海浪: 'Oleaje', 道路结冰: 'Carreteras heladas', 气象: 'Tiempo' },
  fr: { 暴雨: 'Pluie torrentielle', 台风: 'Typhon', 高温: 'Canicule', 寒潮: 'Vague de froid', 暴雪: 'Tempête de neige', 大雾: 'Brouillard', 雷电: 'Orage', 大风: 'Vent violent', 冰雹: 'Grêle', 沙尘: 'Tempête de sable', 干旱: 'Sécheresse', 洪水: 'Inondation', 地质灾害: 'Catastrophe géologique', 森林火险: 'Incendie de forêt', 霜冻: 'Gel', 海浪: 'Vagues', 道路结冰: 'Routes verglacées', 气象: 'Météo' },
  it: { 暴雨: 'Nubifragio', 台风: 'Tifone', 高温: 'Temperature elevate', 寒潮: 'Ondata di freddo', 暴雪: 'Tormenta di neve', 大雾: 'Nebbia', 雷电: 'Temporale', 大风: 'Vento forte', 冰雹: 'Grandine', 沙尘: 'Tempesta di sabbia', 干旱: 'Siccità', 洪水: 'Alluvione', 地质灾害: 'Disastro geologico', 森林火险: 'Incendio forestale', 霜冻: 'Gelo', 海浪: 'Onde marine', 道路结冰: 'Strade ghiacciate', 气象: 'Meteo' },
  ja: { 暴雨: '大雨・豪雨', 台风: '台風', 高温: '高温・猛暑', 寒潮: '寒波', 暴雪: '暴風雪・大雪', 大雾: '濃霧', 雷电: '雷・雷雨', 大风: '強風・暴風', 冰雹: 'ひょう', 沙尘: '砂嵐', 干旱: '干ばつ', 洪水: '洪水', 地质灾害: '土砂・地質災害', 森林火险: '林野火災リスク', 霜冻: '霜・凍結', 海浪: '高波', 道路结冰: '路面凍結', 气象: '気象' }
};

// ---- 工具页：紧急电话（name/desc，5 语言） ----
var PHONES_ZH = [
  { name: '报警电话', number: '110', desc: '治安报警、紧急求助' },
  { name: '火警电话', number: '119', desc: '火灾、应急救援' },
  { name: '急救电话', number: '120', desc: '医疗急救' },
  { name: '交通事故', number: '122', desc: '交通事故报警' },
  { name: '气象服务热线', number: '12121', desc: '天气与预警查询' },
  { name: '森林火警', number: '12119', desc: '森林火灾报警' },
  { name: '供电服务', number: '95598', desc: '停电报修、用电咨询' },
  { name: '政务服务热线', number: '12345', desc: '非紧急政务咨询与服务' }
];
var PHONES_I18N = {
  en: [['Police', 'Public security and emergencies'], ['Fire', 'Fire and rescue'], ['Ambulance', 'Medical emergency'], ['Traffic Accident', 'Traffic accident report'], ['Weather Hotline', 'Weather & alert inquiry'], ['Forest Fire', 'Forest fire report'], ['Power Service', 'Outage repair & inquiry'], ['Government Hotline', 'Non-emergency government services']],
  es: [['Policía', 'Seguridad y emergencias'], ['Bomberos', 'Incendios y rescate'], ['Ambulancia', 'Emergencia médica'], ['Accidente de tráfico', 'Reporte de accidentes'], ['Línea Meteorológica', 'Consulta de clima y alertas'], ['Incendio Forestal', 'Reporte de incendios'], ['Servicio Eléctrico', 'Averías y consultas'], ['Línea del Gobierno', 'Servicios públicos no urgentes']],
  fr: [['Police', 'Sécurité et urgences'], ['Pompiers', 'Incendie et secours'], ['Ambulance', 'Urgence médicale'], ['Accident de la route', 'Signaler un accident'], ['Ligne Météo', 'Climat et alertes'], ['Feu de forêt', 'Signaler un feu'], ['Service Électrique', 'Pannes et renseignements'], ['Ligne du Gouvernement', 'Services administratifs non urgents']],
  it: [['Polizia', 'Sicurezza e emergenze'], ['Vigili del Fuoco', 'Incendi e soccorso'], ['Ambulanza', 'Emergenza medica'], ['Incidente stradale', 'Segnalazione incidenti'], ['Linea Meteo', 'Meteo e allerte'], ['Incendio boschivo', 'Segnalazione incendi'], ['Servizio Elettrico', 'Guasti e informazioni'], ['Linea del Governo', 'Servizi pubblici non urgenti']],
  ja: [['警察', '治安通報・緊急救助'], ['消防', '火災・緊急救助'], ['救急', '救急医療'], ['交通事故', '交通事故通報'], ['気象相談窓口', '天気・警報案内'], ['森林火災通報', '山火事通報'], ['電力サービス', '停電復旧・問い合わせ'], ['行政窓口', '非緊急の行政相談']]
};

var US_PHONE_NUMBERS = ['911', '988', '1-800-222-1222'];
var US_PHONES_I18N = {
  zh: [['紧急救援', '警察、消防和医疗急救'], ['自杀与危机援助热线', '危机支持，可拨打电话或发送短信'], ['中毒求助', '联系当地中毒控制中心']],
  en: [['Emergency services', 'Police, fire, and medical emergencies'], ['Suicide & Crisis Lifeline', 'Call or text for crisis support'], ['Poison Help', 'Connects you to your local poison center']],
  es: [['Servicios de emergencia', 'Policía, bomberos y emergencias médicas'], ['Línea de Prevención del Suicidio y Crisis', 'Llama o envía un mensaje para recibir apoyo en una crisis'], ['Ayuda por intoxicación', 'Comunica con el centro local de toxicología']],
  fr: [['Services d’urgence', 'Police, pompiers et urgences médicales'], ['Ligne d’aide en cas de crise ou de risque suicidaire', 'Appelez ou envoyez un SMS pour obtenir du soutien'], ['Aide antipoison', 'Vous met en relation avec le centre antipoison local']],
  it: [['Servizi di emergenza', 'Polizia, vigili del fuoco ed emergenze mediche'], ['Linea di assistenza per crisi e rischio suicidario', 'Chiama o invia un SMS per ricevere supporto'], ['Assistenza antiveleni', 'Ti mette in contatto con il centro antiveleni locale']],
  ja: [['緊急通報', '警察・消防・救急医療'], ['自殺・危機相談窓口', '電話またはSMSで相談可能'], ['中毒相談窓口', '地域の中毒情報センターへ接続']]
};

function usPhones(lang) {
  return (US_PHONES_I18N[lang] || US_PHONES_I18N.en).map(function (item, index) {
    return { number: US_PHONE_NUMBERS[index], name: item[0], desc: item[1] };
  });
}

// ---- 工具页：应急物资清单（5 语言） ----
var MATERIALS_ZH = [
  '饮用水（每人每天约3升，至少备3天）',
  '方便食品、干粮（3天量）',
  '手电筒及备用电池',
  '充电宝、备用手机及充电线',
  '常用药品、急救包',
  '身份证件、少量现金、重要文件',
  '哨子（被困时求救）',
  '雨衣、保暖衣物、毛毯',
  '多功能刀具、绳索',
  '口罩、消毒用品、湿巾',
  '收音机（获取应急广播信息）',
  '家庭应急联系卡（写明紧急联系人及电话）'
];
var MATERIALS_I18N = {
  en: ['Drinking water (3L/person/day, 3 days)', 'Non-perishable food (3 days)', 'Flashlight & spare batteries', 'Power bank, spare phone & cable', 'Medicine & first-aid kit', 'ID, cash & important documents', 'Whistle (to signal when trapped)', 'Raincoat, warm clothes & blanket', 'Multi-tool & rope', 'Masks, sanitizer & wipes', 'Radio (for emergency broadcast)', 'Family contact card'],
  es: ['Agua potable (3L/día/persona, 3 días)', 'Alimentos no perecederos (3 días)', 'Linterna y pilas de repuesto', 'Batería externa, móvil y cable', 'Medicamentos y botiquín', 'DNI, efectivo y documentos', 'Silbato (para pedir ayuda)', 'Impermeable, ropa abrigada y manta', 'Navaja multiusos y cuerda', 'Mascarillas, desinfectante y toallitas', 'Radio (para emergencias)', 'Tarjeta de contacto familiar'],
  fr: ['Eau potable (3L/pers./jour, 3 jours)', 'Aliments non périssables (3 jours)', 'Lampe de poche & piles', 'Batterie externe, téléphone & câble', 'Médicaments & trousse de secours', 'Pièce d’identité, espèces & documents', 'Sifflet (pour appeler à l’aide)', 'Imperméable, vêtements chauds & couverture', 'Couteau multifonction & corde', 'Masques, désinfectant & lingettes', 'Radio (infos d’urgence)', 'Carte de contact familiale'],
  it: ['Acqua potabile (3L/pers./giorno, 3 giorni)', 'Cibo non deperibile (3 giorni)', 'Torcia e batterie di riserva', 'Power bank, telefono e cavo', 'Farmaci e kit di primo soccorso', 'Documenti, contanti e file importanti', 'Fischietto (per chiedere aiuto)', 'Impermeabile, vestiti caldi e coperta', 'Coltello multiuso e corda', 'Mascherine, disinfettante e salviette', 'Radio (per info di emergenza)', 'Biglietto con i contatti familiari'],
  ja: ['飲料水（1人1日3L、3日分以上）', '非常食（3日分）', '懐中電灯・予備電池', 'モバイルバッテリー・予備携帯・ケーブル', '常備薬・救急セット', '身分証・現金・重要書類', 'ホイッスル（閉じ込め時の合図用）', '雨具・防寒着・毛布', 'マルチツール・ロープ', 'マスク・消毒用品・ウェットティッシュ', 'ラジオ（緊急放送受信）', '家族の緊急連絡先カード']
};

// ---- 工具页：避险要点（5 语言） ----
var TIPS_ZH = [
  '按当地指示就地避险或转移。收到撤离指令时立即行动，不要为取财物而耽搁。',
  '熟悉住所周边的应急避险场所和撤离路线',
  '提前给手机充电，保存紧急联系人和应急电话',
  '重要证件、现金和药品放在随手可取的应急包里',
  '关注官方渠道信息，不轻信、不传播谣言'
];
var TIPS_I18N = {
  en: ['Follow local instructions to shelter or evacuate. If told to evacuate, leave promptly without delaying for belongings.', 'Know nearby shelters and evacuation routes', 'Charge your phone and save emergency contacts', 'Keep IDs, cash and medicine in an easy-to-grab kit', 'Follow official channels; do not spread rumors'],
  es: ['Siga las instrucciones locales para refugiarse o evacuar. Si se ordena evacuar, salga sin demorarse por sus pertenencias.', 'Conozca los refugios y rutas de evacuación cercanos', 'Cargue el móvil y guarde contactos de emergencia', 'Tenga documentos, efectivo y medicinas a mano', 'Siga fuentes oficiales; no difunda rumores'],
  fr: ['Suivez les consignes locales de mise à l’abri ou d’évacuation. En cas d’ordre d’évacuation, partez immédiatement, sans vous attarder pour récupérer vos affaires.', 'Repérez les abris et les itinéraires d’évacuation', 'Chargez votre téléphone et enregistrez les contacts d’urgence', 'Gardez pièces d’identité, espèces et médicaments à portée', 'Suivez les sources officielles; ne propagez pas de rumeurs'],
  it: ['Segui le indicazioni locali per ripararti o evacuare. Se viene ordinata l’evacuazione, parti senza fermarti a prendere oggetti.', 'Conoscere i rifugi e le vie di fuga vicine', 'Caricare il telefono e salvare i contatti di emergenza', 'Tenere documenti, contanti e farmaci a portata di mano', 'Seguire fonti ufficiali; non diffondere voci'],
  ja: ['自治体の指示に従い屋内退避または避難してください。避難指示が出たら持ち物のために遅れず直ちに行動してください。', '自宅周辺の避難場所と避難経路を確認しておく', '携帯電話を充電し、緊急連絡先を登録しておく', '重要書類・現金・薬をすぐ持ち出せる非常用バッグに入れておく', '公式情報を確認し、不確かな噂を拡散しない']
};

// ---- 工具函数 ----
function getLang() {
  try {
    var lang = wx.getStorageSync(LANG_STORAGE_KEY);
    return LANGUAGES.some(function (item) { return item.code === lang; }) ? lang : DEFAULT_LANG;
  } catch (e) {
    return DEFAULT_LANG;
  }
}

function setLang(code) {
  try {
    wx.setStorageSync(LANG_STORAGE_KEY, code);
  } catch (e) {
    // 存储失败不影响本次切换
  }
  applyDocumentLang(code);
}

function applyDocumentLang(code) {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = code === 'zh' ? 'zh-CN' : (code || DEFAULT_LANG);
  }
}

/* 让读屏与搜索引擎在首次加载时就拿到正确的文档语言。 */
applyDocumentLang(getLang());

function t(key, lang) {
  var l = lang || getLang();
  var pack = UI[l] || UI.zh;
  return pack[key] !== undefined ? pack[key] : (UI.zh[key] || key);
}

// 带占位符的翻译：tpl('providedBy', {source: 'xxx'}, lang)
function tpl(key, vars, lang) {
  if (key === 'alertCount' && vars?.n === 1) {
    const singular = { en: '1 alert', es: '1 alerta', fr: '1 alerte', it: '1 allerta', ja: '1 件' }[lang || getLang()];
    if (singular) return singular;
  }
  var s = t(key, lang);
  Object.keys(vars || {}).forEach(function (k) {
    s = s.split('{' + k + '}').join(vars[k]);
  });
  return s;
}

function disasterName(zhName, lang) {
  var l = lang || getLang();
  if (l !== 'zh' && zhName === '洪水内涝') { zhName = '洪水'; }
  if (zhName === '地震' && l !== 'zh') {
    return { en: 'Earthquake', es: 'Terremoto', fr: 'Séisme', it: 'Terremoto', ja: '地震' }[l] || zhName;
  }
  var map = DISASTERS[l] || DISASTERS.zh;
  return map[zhName] || zhName;
}

// 打包当前语言的界面文案（供页面 setData，wxml 用 {{t.xxx}}）
function pack(lang) {
  var l = lang || getLang();
  return { t: UI[l] || UI.zh };
}

function phones(lang) {
  var l = lang || getLang();
  var list = PHONES_I18N[l];
  if (!list) {
    return PHONES_ZH;
  }
  return PHONES_ZH.map(function (p, i) {
    return {
      number: p.number,
      name: list[i][0],
      desc: list[i][1]
    };
  });
}

function materials(lang) {
  var l = lang || getLang();
  return MATERIALS_I18N[l] || MATERIALS_ZH;
}

function tips(lang) {
  var l = lang || getLang();
  return TIPS_I18N[l] || TIPS_ZH;
}

// ---- 地名翻译（省份 + 城市，非中文语言统一使用英文地名） ----
var PLACES = {
  // 省级行政区
  '北京市': 'Beijing', '天津市': 'Tianjin', '上海市': 'Shanghai', '重庆市': 'Chongqing',
  '河北省': 'Hebei', '山西省': 'Shanxi', '内蒙古自治区': 'Inner Mongolia', '辽宁省': 'Liaoning',
  '吉林省': 'Jilin', '黑龙江省': 'Heilongjiang', '江苏省': 'Jiangsu', '浙江省': 'Zhejiang',
  '安徽省': 'Anhui', '福建省': 'Fujian', '江西省': 'Jiangxi', '山东省': 'Shandong',
  '河南省': 'Henan', '湖北省': 'Hubei', '湖南省': 'Hunan', '广东省': 'Guangdong',
  '广西壮族自治区': 'Guangxi', '海南省': 'Hainan', '四川省': 'Sichuan', '贵州省': 'Guizhou',
  '云南省': 'Yunnan', '西藏自治区': 'Tibet', '陕西省': 'Shaanxi', '甘肃省': 'Gansu',
  '青海省': 'Qinghai', '宁夏回族自治区': 'Ningxia', '新疆维吾尔自治区': 'Xinjiang',
  '台湾省': 'Taiwan', '香港特别行政区': 'Hong Kong SAR', '澳门特别行政区': 'Macao SAR',
  // 城市（省会 + 内置重点城市）
  '石家庄市': 'Shijiazhuang', '唐山市': 'Tangshan', '保定市': 'Baoding', '太原市': 'Taiyuan',
  '大同市': 'Datong', '运城市': 'Yuncheng', '呼和浩特市': 'Hohhot', '包头市': 'Baotou',
  '鄂尔多斯市': 'Ordos', '沈阳市': 'Shenyang', '大连市': 'Dalian', '长春市': 'Changchun',
  '吉林市': 'Jilin City', '哈尔滨市': 'Harbin', '齐齐哈尔市': 'Qiqihar', '大庆市': 'Daqing',
  '南京市': 'Nanjing', '苏州市': 'Suzhou', '无锡市': 'Wuxi', '徐州市': 'Xuzhou',
  '杭州市': 'Hangzhou', '宁波市': 'Ningbo', '温州市': 'Wenzhou', '合肥市': 'Hefei',
  '芜湖市': 'Wuhu', '蚌埠市': 'Bengbu', '福州市': 'Fuzhou', '厦门市': 'Xiamen',
  '泉州市': 'Quanzhou', '南昌市': 'Nanchang', '赣州市': 'Ganzhou', '九江市': 'Jiujiang',
  '济南市': 'Jinan', '青岛市': 'Qingdao', '烟台市': 'Yantai', '郑州市': 'Zhengzhou',
  '洛阳市': 'Luoyang', '南阳市': 'Nanyang', '武汉市': 'Wuhan', '宜昌市': 'Yichang',
  '襄阳市': 'Xiangyang', '长沙市': 'Changsha', '株洲市': 'Zhuzhou', '衡阳市': 'Hengyang',
  '广州市': 'Guangzhou', '深圳市': 'Shenzhen', '珠海市': 'Zhuhai', '佛山市': 'Foshan',
  '南宁市': 'Nanning', '桂林市': 'Guilin', '柳州市': 'Liuzhou', '海口市': 'Haikou',
  '三亚市': 'Sanya', '成都市': 'Chengdu', '绵阳市': 'Mianyang', '宜宾市': 'Yibin',
  '贵阳市': 'Guiyang', '遵义市': 'Zunyi', '昆明市': 'Kunming', '大理白族自治州': 'Dali',
  '拉萨市': 'Lhasa', '西安市': "Xi'an", '宝鸡市': 'Baoji', '咸阳市': 'Xianyang',
  '兰州市': 'Lanzhou', '天水市': 'Tianshui', '西宁市': 'Xining', '银川市': 'Yinchuan',
  '乌鲁木齐市': 'Urumqi', '喀什地区': 'Kashgar', '台北市': 'Taipei', '香港': 'Hong Kong', '澳门': 'Macao'
};

/** 地名翻译：中文名 → 当前语言名称（非中文统一用英文地名） */
function placeName(zhName, lang) {
  var l = lang || getLang();
  if (l === 'zh') {
    return zhName;
  }
  return PLACES[zhName] || zhName;
}

/* 常见区县标准英文名（多音字/约定译名优先于拼音转换） */
var DISTRICTS_EN = {
  /* 广州 */
  '荔湾区': 'Liwan District', '越秀区': 'Yuexiu District', '海珠区': 'Haizhu District',
  '天河区': 'Tianhe District', '白云区': 'Baiyun District', '黄埔区': 'Huangpu District',
  '番禺区': 'Panyu District', '花都区': 'Huadu District', '南沙区': 'Nansha District',
  '从化区': 'Conghua District', '增城区': 'Zengcheng District',
  /* 深圳 */
  '罗湖区': 'Luohu District', '福田区': 'Futian District', '南山区': 'Nanshan District',
  '宝安区': "Bao'an District", '龙岗区': 'Longgang District', '盐田区': 'Yantian District',
  '龙华区': 'Longhua District', '坪山区': 'Pingshan District', '光明区': 'Guangming District',
  '大鹏新区': 'Dapeng New Area',
  /* 珠海 */
  '香洲区': 'Xiangzhou District', '斗门区': 'Doumen District', '金湾区': 'Jinwan District',
  /* 佛山 */
  '禅城区': 'Chancheng District', '南海区': 'Nanhai District', '顺德区': 'Shunde District',
  '三水区': 'Sanshui District', '高明区': 'Gaoming District',
  /* 北京 */
  '东城区': 'Dongcheng District', '西城区': 'Xicheng District', '朝阳区': 'Chaoyang District',
  '丰台区': 'Fengtai District', '石景山区': 'Shijingshan District', '海淀区': 'Haidian District',
  '门头沟区': 'Mentougou District', '房山区': 'Fangshan District', '通州区': 'Tongzhou District',
  '顺义区': 'Shunyi District', '昌平区': 'Changping District', '大兴区': 'Daxing District',
  '怀柔区': 'Huairou District', '平谷区': 'Pinggu District', '密云区': 'Miyun District',
  '延庆区': 'Yanqing District',
  /* 上海 */
  '黄浦区': 'Huangpu District', '徐汇区': 'Xuhui District', '长宁区': 'Changning District',
  '静安区': "Jing'an District", '普陀区': 'Putuo District', '虹口区': 'Hongkou District',
  '杨浦区': 'Yangpu District', '闵行区': 'Minhang District', '宝山区': 'Baoshan District',
  '嘉定区': 'Jiading District', '浦东新区': 'Pudong New Area', '金山区': 'Jinshan District',
  '松江区': 'Songjiang District', '青浦区': 'Qingpu District', '奉贤区': 'Fengxian District',
  '崇明区': 'Chongming District',
  /* 天津 */
  '和平区': 'Heping District', '河东区': 'Hedong District', '河西区': 'Hexi District',
  '南开区': 'Nankai District', '河北区': 'Hebei District', '红桥区': 'Hongqiao District',
  '东丽区': 'Dongli District', '西青区': 'Xiqing District', '津南区': 'Jinnan District',
  '北辰区': 'Beichen District', '武清区': 'Wuqing District', '宝坻区': 'Baodi District',
  '滨海新区': 'Binhai New Area', '宁河区': 'Ninghe District', '静海区': 'Jinghai District',
  '蓟州区': 'Jizhou District',
  /* 重庆 */
  '渝中区': 'Yuzhong District', '江北区': 'Jiangbei District', '沙坪坝区': 'Shapingba District',
  '九龙坡区': 'Jiulongpo District', '南岸区': "Nan'an District", '北碚区': 'Beibei District',
  '綦江区': 'Qijiang District', '大足区': 'Dazu District', '渝北区': 'Yubei District',
  '巴南区': 'Banan District', '黔江区': 'Qianjiang District', '万州区': 'Wanzhou District',
  '涪陵区': 'Fuling District',
  /* 成都 */
  '锦江区': 'Jinjiang District', '青羊区': 'Qingyang District', '金牛区': 'Jinniu District',
  '武侯区': 'Wuhou District', '成华区': 'Chenghua District', '龙泉驿区': 'Longquanyi District',
  '青白江区': 'Qingbaijiang District', '新都区': 'Xindu District', '温江区': 'Wenjiang District',
  '双流区': 'Shuangliu District', '郫都区': 'Pidu District',
  /* 武汉 */
  '江岸区': "Jiang'an District", '江汉区': 'Jianghan District', '硚口区': 'Qiaokou District',
  '汉阳区': 'Hanyang District', '武昌区': 'Wuchang District', '青山区': 'Qingshan District',
  '洪山区': 'Hongshan District', '东西湖区': 'Dongxihu District', '汉南区': 'Hannan District',
  '蔡甸区': 'Caidian District', '江夏区': 'Jiangxia District', '黄陂区': 'Huangpi District',
  '新洲区': 'Xinzhou District',
  /* 杭州 */
  '上城区': 'Shangcheng District', '拱墅区': 'Gongshu District', '西湖区': 'Xihu District',
  '滨江区': 'Binjiang District', '萧山区': 'Xiaoshan District', '余杭区': 'Yuhang District',
  '临平区': 'Linping District', '钱塘区': 'Qiantang District', '富阳区': 'Fuyang District',
  '临安区': "Lin'an District",
  /* 南京 */
  '玄武区': 'Xuanwu District', '秦淮区': 'Qinhuai District', '建邺区': 'Jianye District',
  '鼓楼区': 'Gulou District', '浦口区': 'Pukou District', '栖霞区': 'Qixia District',
  '雨花台区': 'Yuhuatai District', '江宁区': 'Jiangning District', '六合区': 'Luhe District',
  '溧水区': 'Lishui District', '高淳区': 'Gaochun District',
  /* 西安 */
  '新城区': 'Xincheng District', '碑林区': 'Beilin District', '莲湖区': 'Lianhu District',
  '灞桥区': 'Baqiao District', '未央区': 'Weiyang District', '雁塔区': 'Yanta District',
  '阎良区': 'Yanliang District', '临潼区': 'Lintong District', '长安区': "Chang'an District",
  '高陵区': 'Gaoling District', '鄠邑区': 'Huyi District',
  /* 香港 */
  '中西区': 'Central & Western District', '湾仔区': 'Wan Chai District', '东区': 'Eastern District',
  '南区': 'Southern District', '油尖旺区': 'Yau Tsim Mong District', '深水埗区': 'Sham Shui Po District',
  '九龙城区': 'Kowloon City District', '黄大仙区': 'Wong Tai Sin District', '观塘区': 'Kwun Tong District',
  '荃湾区': 'Tsuen Wan District', '屯门区': 'Tuen Mun District', '元朗区': 'Yuen Long District',
  '北区': 'North District', '大埔区': 'Tai Po District', '西贡区': 'Sai Kung District',
  '沙田区': 'Sha Tin District', '葵青区': 'Kwai Tsing District', '离岛区': 'Islands District'
};

/* 行政区后缀英文（顺序：先匹配长后缀） */
var SUFFIX_EN = [
  ['自治县', 'Autonomous County'], ['自治旗', 'Autonomous Banner'],
  ['新区', 'New Area'], ['区', 'District'], ['县', 'County'],
  ['县级市', 'City'], ['旗', 'Banner'], ['市', 'City'],
  ['地区', 'Prefecture'], ['盟', 'League']
];

/** 区县名翻译：字典优先，其余按拼音 + 行政后缀；非中文语言统一使用英文 */
function districtName(zhName, lang) {
  var l = lang || getLang();
  if (l === 'zh' || !zhName) {
    return zhName;
  }
  var name = String(zhName);
  /* 若后缀后还有多余描述（如“天河区最严重”），截取到后缀为止 */
  for (var i = 0; i < SUFFIX_EN.length; i++) {
    var idx = name.indexOf(SUFFIX_EN[i][0]);
    if (idx > 0 && idx + SUFFIX_EN[i][0].length < name.length) {
      name = name.slice(0, idx + SUFFIX_EN[i][0].length);
      break;
    }
  }
  if (DISTRICTS_EN[name]) {
    return DISTRICTS_EN[name];
  }
  var suffix = '';
  for (var j = 0; j < SUFFIX_EN.length; j++) {
    var s = SUFFIX_EN[j][0];
    if (name.length > s.length && name.slice(-s.length) === s) {
      suffix = SUFFIX_EN[j][1];
      name = name.slice(0, -s.length);
      break;
    }
  }
  var py = name;
  if (window.pinyinPro && name) {
    var arr = window.pinyinPro.pinyin(name, { toneType: 'none', type: 'array' }) || [];
    py = arr.join('');
    py = py ? py.charAt(0).toUpperCase() + py.slice(1) : name;
  }
  return py + (suffix ? ' ' + suffix : '');
}

/** 预警级别名称（red→“红色预警” / Red Alert / Alerta Roja ...） */
function levelName(level, lang) {
  var l = lang || getLang();
  var key = {
    red: 'redAlert',
    orange: 'orangeAlert',
    yellow: 'yellowAlert',
    blue: 'blueAlert'
  }[level];
  return key ? t(key, l) : ({ zh: '级别未知', en: 'Unknown severity', es: 'Gravedad desconocida', fr: 'Gravité inconnue', it: 'Gravità sconosciuta', ja: 'レベル不明' })[l] || 'Unknown severity';
}

// 单字级别词（防御指南“预警信号”里的红/橙/黄/蓝）
var LEVEL_WORDS = {
  zh: { 红: '红', 橙: '橙', 黄: '黄', 蓝: '蓝', 红色: '红色', 橙色: '橙色', 黄色: '黄色', 蓝色: '蓝色' },
  en: { 红: 'Red', 橙: 'Orange', 黄: 'Yellow', 蓝: 'Blue', 红色: 'Red', 橙色: 'Orange', 黄色: 'Yellow', 蓝色: 'Blue' },
  es: { 红: 'Rojo', 橙: 'Naranja', 黄: 'Amarillo', 蓝: 'Azul', 红色: 'Rojo', 橙色: 'Naranja', 黄色: 'Amarillo', 蓝色: 'Azul' },
  fr: { 红: 'Rouge', 橙: 'Orange', 黄: 'Jaune', 蓝: 'Bleu', 红色: 'Rouge', 橙色: 'Orange', 黄色: 'Jaune', 蓝色: 'Bleu' },
  it: { 红: 'Rosso', 橙: 'Arancio', 黄: 'Giallo', 蓝: 'Blu', 红色: 'Rosso', 橙色: 'Arancio', 黄色: 'Giallo', 蓝色: 'Blu' },
  ja: { 红: '赤', 橙: '橙', 黄: '黄', 蓝: '青', 红色: '赤色', 橙色: '橙色', 黄色: '黄色', 蓝色: '青色' }
};

/** 级别单字翻译（防御指南预警信号） */
function levelWord(zhWord, lang) {
  var l = lang || getLang();
  var map = LEVEL_WORDS[l] || LEVEL_WORDS.zh;
  return map[zhWord] || zhWord;
}

// 数据源名称翻译
var SOURCE_NAMES = {
  '华风爱科天气API': {
    en: 'WeatherCN API', es: 'API WeatherCN', fr: 'API WeatherCN', it: 'API WeatherCN', ja: 'WeatherCN API'
  },
  '华风爱科天气API（中国气象局授权）': {
    en: 'WeatherCN API (CMA-authorized)',
    es: 'API WeatherCN (autorizada por la AMC)',
    fr: 'API WeatherCN (autorisée par l’AMC)',
    it: 'API WeatherCN (autorizzata dall’AMC)',
    ja: 'WeatherCN API（中国気象局公認）'
  },

};

/** 数据源名称翻译 */
function dataSourceName(zhName, lang) {
  var l = lang || getLang();
  if (l === 'zh') {
    return zhName;
  }
  var e = SOURCE_NAMES[zhName];
  if (!e) { return zhName; }
  return typeof e === 'string' ? e : (e[l] || e.en || zhName);
}

// 天气现象翻译表（华风实况接口返回中文 WeatherText，按当前语言翻译）
var WEATHER_WORDS = {
  "冻毛毛雨": { en: "Freezing drizzle", es: "Llovizna helada", fr: "Bruine verglaçante", it: "Pioviggine gelata", ja: "着氷性の霧雨" },
  "雷暴伴冰雹": { en: "Thunderstorm with hail", es: "Tormenta con granizo", fr: "Orage avec grêle", it: "Temporale con grandine", ja: "ひょうを伴う雷雨" },
  "晴": { en: "Clear", es: "Despejado", fr: "Dégagé", it: "Sereno", ja: "晴れ" },
  "晴朗": { en: "Clear", es: "Despejado", fr: "Dégagé", it: "Sereno", ja: "快晴" },
  "碧空": { en: "Clear Sky", es: "Cielo despejado", fr: "Ciel dégagé", it: "Cielo sereno", ja: "快晴" },
  "大部晴朗": { en: "Mostly Clear", es: "Mayormente despejado", fr: "Plutôt dégagé", it: "Prevalentemente sereno", ja: "おおむね晴れ" },
  "少云": { en: "Few Clouds", es: "Pocas nubes", fr: "Quelques nuages", it: "Poche nuvole", ja: "薄曇り" },
  "晴间多云": { en: "Partly Cloudy", es: "Parcialmente nublado", fr: "Partiellement nuageux", it: "Parzialmente nuvoloso", ja: "晴れ時々曇り" },
  "局部多云": { en: "Partly Cloudy", es: "Parcialmente nublado", fr: "Partiellement nuageux", it: "Parzialmente nuvoloso", ja: "所により曇り" },
  "多云": { en: "Cloudy", es: "Nublado", fr: "Nuageux", it: "Nuvoloso", ja: "曇り" },
  "大部多云": { en: "Mostly Cloudy", es: "Mayormente nublado", fr: "Plutôt nuageux", it: "Prevalentemente nuvoloso", ja: "おおむね曇り" },
  "阴": { en: "Overcast", es: "Cubierto", fr: "Couvert", it: "Coperto", ja: "曇天" },
  "阴天": { en: "Overcast", es: "Cubierto", fr: "Couvert", it: "Coperto", ja: "曇天" },
  "雨": { en: "Rain", es: "Lluvia", fr: "Pluie", it: "Pioggia", ja: "雨" },
  "小雨": { en: "Light Rain", es: "Lluvia ligera", fr: "Pluie légère", it: "Pioggia leggera", ja: "小雨" },
  "小到中雨": { en: "Light to Moderate Rain", es: "Lluvia ligera a moderada", fr: "Pluie légère à modérée", it: "Pioggia da leggera a moderata", ja: "弱〜並の雨" },
  "中雨": { en: "Moderate Rain", es: "Lluvia moderada", fr: "Pluie modérée", it: "Pioggia moderata", ja: "並の雨" },
  "中到大雨": { en: "Moderate to Heavy Rain", es: "Lluvia moderada a fuerte", fr: "Pluie modérée à forte", it: "Pioggia da moderata a forte", ja: "並〜強い雨" },
  "大雨": { en: "Heavy Rain", es: "Lluvia fuerte", fr: "Pluie forte", it: "Pioggia forte", ja: "強い雨" },
  "大到暴雨": { en: "Heavy to Torrential Rain", es: "Lluvia fuerte a torrencial", fr: "Pluie forte à torrentielle", it: "Pioggia da forte a torrenziale", ja: "強〜激しい雨" },
  "暴雨": { en: "Torrential Rain", es: "Lluvia torrencial", fr: "Pluie torrentielle", it: "Pioggia torrenziale", ja: "豪雨" },
  "大暴雨": { en: "Extreme Rain", es: "Lluvia extrema", fr: "Pluie extrême", it: "Pioggia estrema", ja: "非常に激しい雨" },
  "特大暴雨": { en: "Extreme Rain", es: "Lluvia extrema", fr: "Pluie extrême", it: "Pioggia estrema", ja: "猛烈な雨" },
  "阵雨": { en: "Showers", es: "Chubascos", fr: "Averses", it: "Rovesci", ja: "にわか雨" },
  "零星阵雨": { en: "Isolated Showers", es: "Chubascos aislados", fr: "Averses éparses", it: "Rovesci isolati", ja: "所によりにわか雨" },
  "雷阵雨": { en: "Thunderstorms", es: "Tormentas", fr: "Orages", it: "Temporali", ja: "雷雨" },
  "雷雨": { en: "Thunderstorms", es: "Tormentas", fr: "Orages", it: "Temporali", ja: "雷雨" },
  "强雷阵雨": { en: "Strong Thunderstorms", es: "Tormentas fuertes", fr: "Forts orages", it: "Temporali forti", ja: "激しい雷雨" },
  "雷暴": { en: "Thunderstorm", es: "Tormenta", fr: "Orage", it: "Temporale", ja: "雷暴" },
  "雷雨大风": { en: "Thundery Wind", es: "Viento tormentoso", fr: "Vent orageux", it: "Vento temporalesco", ja: "強風を伴う雷雨" },
  "冻雨": { en: "Freezing Rain", es: "Lluvia helada", fr: "Pluie verglaçante", it: "Pioggia gelata", ja: "着氷性の雨" },
  "毛毛雨": { en: "Drizzle", es: "Llovizna", fr: "Bruine", it: "Pioggerella", ja: "霧雨" },
  "冰雹": { en: "Hail", es: "Granizo", fr: "Grêle", it: "Grandine", ja: "ひょう" },
  "雨夹雪": { en: "Sleet", es: "Aguanieve", fr: "Neige fondue", it: "Nevischio", ja: "みぞれ" },
  "冰粒": { en: "Ice Pellets", es: "Graupel", fr: "Grésil", it: "Granelli di ghiaccio", ja: "凍雨粒" },
  "米雪": { en: "Snow Grains", es: "Granos de nieve", fr: "Grains de neige", it: "Granelli di neve", ja: "霧雪" },
  "雪": { en: "Snow", es: "Nieve", fr: "Neige", it: "Neve", ja: "雪" },
  "小雪": { en: "Light Snow", es: "Nieve ligera", fr: "Neige légère", it: "Neve leggera", ja: "小雪" },
  "小到中雪": { en: "Light to Moderate Snow", es: "Nieve ligera a moderada", fr: "Neige légère à modérée", it: "Neve da leggera a moderata", ja: "弱〜並の雪" },
  "中雪": { en: "Moderate Snow", es: "Nieve moderada", fr: "Neige modérée", it: "Neve moderata", ja: "並の雪" },
  "中到大雪": { en: "Moderate to Heavy Snow", es: "Nieve moderada a fuerte", fr: "Neige modérée à forte", it: "Neve da moderata a forte", ja: "並〜強い雪" },
  "大雪": { en: "Heavy Snow", es: "Nieve fuerte", fr: "Neige forte", it: "Neve forte", ja: "大雪" },
  "暴雪": { en: "Blizzard", es: "Ventisca", fr: "Blizzard", it: "Bufera di neve", ja: "暴風雪" },
  "阵雪": { en: "Snow Showers", es: "Chubascos de nieve", fr: "Averses de neige", it: "Rovesci di neve", ja: "にわか雪" },
  "雾": { en: "Fog", es: "Niebla", fr: "Brouillard", it: "Nebbia", ja: "霧" },
  "轻雾": { en: "Mist", es: "Neblina", fr: "Brume", it: "Foschia", ja: "もや" },
  "浓雾": { en: "Dense Fog", es: "Niebla densa", fr: "Brouillard dense", it: "Nebbia fitta", ja: "濃霧" },
  "霾": { en: "Haze", es: "Calima", fr: "Brume sèche", it: "Foschia secca", ja: "煙霧" },
  "浮尘": { en: "Floating Dust", es: "Polvo flotante", fr: "Poussière en suspension", it: "Polvere sospesa", ja: "浮遊じん" },
  "扬沙": { en: "Blowing Dust", es: "Polvo levantado", fr: "Poussière soufflée", it: "Polvere sollevata", ja: "砂じん" },
  "沙尘暴": { en: "Dust Storm", es: "Tormenta de polvo", fr: "Tempête de sable", it: "Tempesta di sabbia", ja: "砂嵐" },
  "强沙尘暴": { en: "Severe Dust Storm", es: "Tormenta de polvo severa", fr: "Tempête de sable sévère", it: "Tempesta di sabbia severa", ja: "激しい砂嵐" },
  "烟霾": { en: "Smoke", es: "Humo", fr: "Fumée", it: "Fumo", ja: "煙" },
  "风": { en: "Windy", es: "Ventoso", fr: "Venteux", it: "Ventoso", ja: "風" },
  "微风": { en: "Light Wind", es: "Viento ligero", fr: "Vent léger", it: "Vento leggero", ja: "弱い風" },
  "强风": { en: "Strong Wind", es: "Viento fuerte", fr: "Vent fort", it: "Vento forte", ja: "強い風" },
  "大风": { en: "Strong Wind", es: "Viento fuerte", fr: "Vent fort", it: "Vento forte", ja: "強風" },
  "狂风": { en: "Gale", es: "Vendaval", fr: "Coup de vent", it: "Burrasca", ja: "暴風" },
  "暴风": { en: "Storm", es: "Tormenta", fr: "Tempête", it: "Tempesta", ja: "嵐" },
  "龙卷风": { en: "Tornado", es: "Tornado", fr: "Tornade", it: "Tornado", ja: "竜巻" },
  "炎热": { en: "Hot", es: "Caluroso", fr: "Chaud", it: "Caldo", ja: "暑い" },
  "酷热": { en: "Extremely Hot", es: "Muy caluroso", fr: "Très chaud", it: "Molto caldo", ja: "猛暑" },
  "热": { en: "Hot", es: "Caluroso", fr: "Chaud", it: "Caldo", ja: "暑い" },
  "温暖": { en: "Mild", es: "Templado", fr: "Doux", it: "Mite", ja: "温暖" },
  "冷": { en: "Cold", es: "Frío", fr: "Froid", it: "Freddo", ja: "寒い" },
  "寒冷": { en: "Cold", es: "Frío", fr: "Froid", it: "Freddo", ja: "寒冷" },
  "严寒": { en: "Freezing", es: "Helado", fr: "Glacial", it: "Gelido", ja: "厳寒" }
};

// “转/到”组合词的连词（多云转晴 → Cloudy to Clear；小到中雨 → Light to Moderate Rain）
var WEATHER_JUNCTIONS = {
  en: { to: ' to ', between: ' to ' },
  es: { to: ' a ', between: ' a ' },
  fr: { to: ' puis ', between: ' à ' },
  it: { to: ' poi ', between: ' a ' },
  ja: { to: ' のち ', between: '〜' }
};

/** 天气现象翻译（华风返回中文，按当前语言显示） */
function weatherName(text, lang) {
  var l = lang || getLang();
  if (!text) {
    return '';
  }
  if (l === 'zh') {
    return text;
  }
  var hit = WEATHER_WORDS[text];
  if (hit) {
    return hit[l] || hit.en || text;
  }
  // 含“转”的组合（如 多云转晴）
  if (text.indexOf('转') > -1) {
    var junct = (WEATHER_JUNCTIONS[l] || WEATHER_JUNCTIONS.en).to;
    return text.split('转').map(function (p) {
      var h = WEATHER_WORDS[p];
      return h ? (h[l] || h.en || p) : p;
    }).join(junct);
  }
  // 含“到”的组合（如 小到中雨，若未命中全词表）
  if (text.indexOf('到') > -1) {
    var junct2 = (WEATHER_JUNCTIONS[l] || WEATHER_JUNCTIONS.en).between;
    return text.split('到').map(function (p) {
      var h = WEATHER_WORDS[p];
      return h ? (h[l] || h.en || p) : p;
    }).join(junct2);
  }
  // 子串兜底（长键优先，如“强降雨”“分散性小雨”）
  var allKeys = Object.keys(WEATHER_WORDS).sort(function (a, b) { return b.length - a.length; });
  for (var ki = 0; ki < allKeys.length; ki++) {
    if (text.indexOf(allKeys[ki]) > -1) {
      var fh = WEATHER_WORDS[allKeys[ki]];
      return fh[l] || fh.en || text;
    }
  }
  return text;
}
var WIND_DIRECTIONS = {
  '北': { en: 'N', es: 'N', fr: 'N', it: 'N', ja: 'N' },
  '北北东': { en: 'NNE', es: 'NNE', fr: 'NNE', it: 'NNE', ja: 'NNE' },
  '东北': { en: 'NE', es: 'NE', fr: 'NE', it: 'NE', ja: 'NE' },
  '东北东': { en: 'ENE', es: 'ENE', fr: 'ENE', it: 'ENE', ja: 'ENE' },
  '东': { en: 'E', es: 'E', fr: 'E', it: 'E', ja: 'E' },
  '东南东': { en: 'ESE', es: 'ESE', fr: 'ESE', it: 'ESE', ja: 'ESE' },
  '东南': { en: 'SE', es: 'SE', fr: 'SE', it: 'SE', ja: 'SE' },
  '南南东': { en: 'SSE', es: 'SSE', fr: 'SSE', it: 'SSE', ja: 'SSE' },
  '南': { en: 'S', es: 'S', fr: 'S', it: 'S', ja: 'S' },
  '南南西': { en: 'SSW', es: 'SSW', fr: 'SSW', it: 'SSW', ja: 'SSW' },
  '西南': { en: 'SW', es: 'SW', fr: 'SO', it: 'SW', ja: 'SW' },
  '西南西': { en: 'WSW', es: 'WSW', fr: 'OSO', it: 'WSW', ja: 'WSW' },
  '西': { en: 'W', es: 'W', fr: 'O', it: 'W', ja: 'W' },
  '西北西': { en: 'WNW', es: 'WNW', fr: 'ONO', it: 'WNW', ja: 'WNW' },
  '西北': { en: 'NW', es: 'NO', fr: 'NO', it: 'NW', ja: 'NW' },
  '北北西': { en: 'NNW', es: 'NNW', fr: 'NNO', it: 'NNW', ja: 'NNW' }
};
var WIND_DIRECTION_KEYS = [
  '北北东', '东北东', '东南东', '南南东', '南南西', '西南西', '西北西', '北北西',
  '东北', '东南', '西南', '西北', '北', '东', '南', '西'
];

/** 风向翻译（如“东南14km/h”→ “SE14km/h”），未识别返回原文 */
function windName(windText, lang) {
  var l = lang || getLang();
  if (!windText || l === 'zh') {
    return windText;
  }
  for (var i = 0; i < WIND_DIRECTION_KEYS.length; i++) {
    var dir = WIND_DIRECTION_KEYS[i];
    if (windText.indexOf(dir) === 0) {
      var hit = WIND_DIRECTIONS[dir];
      return (hit[l] || hit.en || dir) + windText.slice(dir.length);
    }
  }
  return windText;
}

// 次生灾害风险项翻译（key 与 utils/risk.js 一致；非中文语言显示对应翻译）
var RISK_ITEMS = {
  "urban_flooding": {
    "zh": {
      "name": "城市内涝",
      "note": "低洼路段积水、下穿隧道进水"
    },
    "en": {
      "name": "Urban Flooding",
      "note": "Waterlogging on low-lying roads and underpasses"
    },
    "es": {
      "name": "Inundaciones urbanas",
      "note": "Acumulación de agua en vías bajas y pasos subterráneos"
    },
    "fr": {
      "name": "Inondations urbaines",
      "note": "Eaux stagnantes sur les routes basses et sous-passages"
    },
    "it": {
      "name": "Allagamenti urbani",
      "note": "Ristagni su strade basse e sottopassi"
    },
    "ja": {
      "name": "都市型浸水",
      "note": "低い道路や地下道の冠水"
    }
  },
  "flash_flood_geo": {
    "zh": {
      "name": "山洪/地质灾害",
      "note": "山区中小河流洪水、滑坡、泥石流"
    },
    "en": {
      "name": "Flash Flood / Geo-hazard",
      "note": "Floods on mountain rivers, landslides, mudflows"
    },
    "es": {
      "name": "Inundación repentina / riesgo geológico",
      "note": "Crecidas de ríos de montaña, deslizamientos"
    },
    "fr": {
      "name": "Crue soudaine / risque géologique",
      "note": "Crues des rivières de montagne, glissements"
    },
    "it": {
      "name": "Piena improvvisa / rischio geologico",
      "note": "Piene di fiumi montani, frane"
    },
    "ja": {
      "name": "鉄砲水・土砂災害",
      "note": "山地河川の増水・地すべり・土石流"
    }
  },
  "farmland_waterlogging": {
    "zh": {
      "name": "农田渍涝",
      "note": "农田积水、作物受淹"
    },
    "en": {
      "name": "Farmland Waterlogging",
      "note": "Standing water in fields, crops submerged"
    },
    "es": {
      "name": "Anegamiento de campos",
      "note": "Agua estancada en campos, cultivos anegados"
    },
    "fr": {
      "name": "Engorgement des terres",
      "note": "Eaux stagnantes, cultures submergées"
    },
    "it": {
      "name": "Ristagno nei campi",
      "note": "Acqua stagnante, colture sommerse"
    },
    "ja": {
      "name": "農地の冠水",
      "note": "田畑の滞水・作物の水没"
    }
  },
  "gale": {
    "zh": {
      "name": "大风灾害",
      "note": "广告牌、临时构筑物、树木倒伏"
    },
    "en": {
      "name": "Gale Damage",
      "note": "Billboards, temporary structures, fallen trees"
    },
    "es": {
      "name": "Daños por vendaval",
      "note": "Carteles, estructuras temporales, árboles caídos"
    },
    "fr": {
      "name": "Dégâts de vent violent",
      "note": "Panneaux, structures provisoires, arbres tombés"
    },
    "it": {
      "name": "Danni da vento forte",
      "note": "Insegne, strutture provvisorie, alberi caduti"
    },
    "ja": {
      "name": "強風被害",
      "note": "看板・仮設構造物・倒木"
    }
  },
  "storm_surge": {
    "zh": {
      "name": "风暴潮/巨浪",
      "note": "沿海增水、海浪翻越堤坝"
    },
    "en": {
      "name": "Storm Surge / Huge Waves",
      "note": "Coastal water rise, waves overtopping dykes"
    },
    "es": {
      "name": "Marejada / olas gigantes",
      "note": "Subida del agua costera, olas sobre diques"
    },
    "fr": {
      "name": "Onde de tempête / grosses vagues",
      "note": "Montée des eaux côtières, vagues sur les digues"
    },
    "it": {
      "name": "Mareggiata / onde alte",
      "note": "Innalzamento costiero, onde oltre le dighe"
    },
    "ja": {
      "name": "高潮・高波",
      "note": "沿岸水位上昇・越波"
    }
  },
  "typhoon_rain_flood": {
    "zh": {
      "name": "暴雨次生洪水",
      "note": "台风外围环流带来的强降雨"
    },
    "en": {
      "name": "Typhoon Rain Flooding",
      "note": "Heavy rain from the typhoon outer bands"
    },
    "es": {
      "name": "Inundaciones por lluvias de tifón",
      "note": "Fuertes lluvias de las bandas exteriores"
    },
    "fr": {
      "name": "Crues dues aux pluies du typhon",
      "note": "Fortes pluies des bandes périphériques"
    },
    "it": {
      "name": "Alluvioni da piogge del tifone",
      "note": "Forti piogge delle bande esterne"
    },
    "ja": {
      "name": "台風に伴う大雨・浸水",
      "note": "台風の外側雨雲による大雨"
    }
  },
  "heatstroke": {
    "zh": {
      "name": "中暑等健康风险",
      "note": "户外作业、老人儿童更需注意"
    },
    "en": {
      "name": "Heatstroke & Health Risk",
      "note": "Outdoor workers, elderly and children at higher risk"
    },
    "es": {
      "name": "Golpe de calor y riesgo para la salud",
      "note": "Trabajadores al aire libre, mayores y niños"
    },
    "fr": {
      "name": "Coup de chaleur et risque sanitaire",
      "note": "Travailleurs en extérieur, personnes âgées et enfants"
    },
    "it": {
      "name": "Colpo di calore e rischio salute",
      "note": "Lavoratori all’aperto, anziani e bambini"
    },
    "ja": {
      "name": "熱中症・健康リスク",
      "note": "屋外作業者・高齢者・子どもは高リスク"
    }
  },
  "forest_fire_heat": {
    "zh": {
      "name": "森林火险",
      "note": "天干物燥，火源管理风险上升"
    },
    "en": {
      "name": "Forest Fire Risk",
      "note": "Dry weather raises ignition risk; manage fire sources"
    },
    "es": {
      "name": "Riesgo de incendio forestal",
      "note": "Tiempo seco aumenta el riesgo de ignición"
    },
    "fr": {
      "name": "Risque d’incendie de forêt",
      "note": "Temps sec, risque d’ignition accru"
    },
    "it": {
      "name": "Rischio incendi boschivi",
      "note": "Tempo secco aumenta il rischio di innesco"
    },
    "ja": {
      "name": "林野火災リスク",
      "note": "乾燥で発火リスク上昇、火気管理が必要"
    }
  },
  "drought_trend": {
    "zh": {
      "name": "干旱趋势",
      "note": "持续高温加剧土壤失墒"
    },
    "en": {
      "name": "Drought Trend",
      "note": "Prolonged heat accelerates soil moisture loss"
    },
    "es": {
      "name": "Tendencia a la sequía",
      "note": "El calor prolongado agrava la pérdida de humedad"
    },
    "fr": {
      "name": "Tendance à la sécheresse",
      "note": "La chaleur prolongée accélère la perte d’humidité"
    },
    "it": {
      "name": "Tendenza alla siccità",
      "note": "Il caldo prolungato aggrava la perdita di umidità"
    },
    "ja": {
      "name": "干ばつ傾向",
      "note": "高温継続による土壌水分の減少"
    }
  },
  "freezing_damage": {
    "zh": {
      "name": "冻害",
      "note": "农作物、果树、养殖业受冻"
    },
    "en": {
      "name": "Frost Damage",
      "note": "Crops, orchards and livestock affected"
    },
    "es": {
      "name": "Daños por heladas",
      "note": "Cultivos, frutales y ganadería afectados"
    },
    "fr": {
      "name": "Dégâts de gel",
      "note": "Cultures, vergers et élevage touchés"
    },
    "it": {
      "name": "Danni da gelo",
      "note": "Colture, frutteti e allevamenti colpiti"
    },
    "ja": {
      "name": "霜・凍結被害",
      "note": "農作物・果樹・家畜への影響"
    }
  },
  "road_ice_cold": {
    "zh": {
      "name": "道路结冰",
      "note": "路面湿滑，早晚高峰事故风险"
    },
    "en": {
      "name": "Icy Roads",
      "note": "Slippery roads, higher accident risk at rush hours"
    },
    "es": {
      "name": "Carreteras con hielo",
      "note": "Calzadas resbaladizas, riesgo en horas punta"
    },
    "fr": {
      "name": "Verglas",
      "note": "Chaussées glissantes, risque aux heures de pointe"
    },
    "it": {
      "name": "Ghiaccio sulle strade",
      "note": "Asfalto scivoloso, rischio nelle ore di punta"
    },
    "ja": {
      "name": "路面凍結",
      "note": "滑りやすい路面、通勤時の事故リスク上昇"
    }
  },
  "health_cold": {
    "zh": {
      "name": "健康风险",
      "note": "心脑血管疾病、呼吸道疾病高发"
    },
    "en": {
      "name": "Health Risk",
      "note": "Cardiovascular and respiratory illness peaks"
    },
    "es": {
      "name": "Riesgo para la salud",
      "note": "Picos de enfermedades cardiovasculares y respiratorias"
    },
    "fr": {
      "name": "Risque sanitaire",
      "note": "Pics de maladies cardiovasculaires et respiratoires"
    },
    "it": {
      "name": "Rischio salute",
      "note": "Picchi di malattie cardiovascolari e respiratorie"
    },
    "ja": {
      "name": "健康リスク",
      "note": "心血管・呼吸器疾患のリスク増加"
    }
  },
  "snow_road_ice": {
    "zh": {
      "name": "道路积雪结冰",
      "note": "高速公路封闭、车辆打滑"
    },
    "en": {
      "name": "Snow & Ice on Roads",
      "note": "Highways closed, vehicles skidding"
    },
    "es": {
      "name": "Nieve y hielo en carreteras",
      "note": "Autopistas cerradas, vehículos derrapando"
    },
    "fr": {
      "name": "Neige et verglas routiers",
      "note": "Autoroutes fermées, véhicules dérapant"
    },
    "it": {
      "name": "Neve e ghiaccio sulle strade",
      "note": "Autostrade chiuse, veicoli che slittano"
    },
    "ja": {
      "name": "積雪・路面凍結",
      "note": "高速道路の通行止め・スリップ事故"
    }
  },
  "structure_collapse": {
    "zh": {
      "name": "设施压垮",
      "note": "简易棚、大棚、老旧房屋承压"
    },
    "en": {
      "name": "Structure Collapse",
      "note": "Sheds, greenhouses and old houses under pressure"
    },
    "es": {
      "name": "Colapso de estructuras",
      "note": "Cobertizos, invernaderos y casas viejas bajo presión"
    },
    "fr": {
      "name": "Effondrement de structures",
      "note": "Abris, serres et vieux bâtiments sous pression"
    },
    "it": {
      "name": "Crollo di strutture",
      "note": "Tettoie, serre e vecchie case sotto pressione"
    },
    "ja": {
      "name": "建物・設備の倒壊",
      "note": "車庫・ビニールハウス・老朽建物の荷重"
    }
  },
  "traffic_block": {
    "zh": {
      "name": "交通受阻",
      "note": "航班延误、公交停运"
    },
    "en": {
      "name": "Traffic Disruption",
      "note": "Flight delays, bus services suspended"
    },
    "es": {
      "name": "Interrupción del tráfico",
      "note": "Retrasos de vuelos, autobuses suspendidos"
    },
    "fr": {
      "name": "Perturbation du trafic",
      "note": "Retards de vols, bus suspendus"
    },
    "it": {
      "name": "Interruzione del traffico",
      "note": "Ritardi voli, bus sospesi"
    },
    "ja": {
      "name": "交通障害",
      "note": "航空便遅延・バス運休"
    }
  },
  "traffic_accident": {
    "zh": {
      "name": "交通事故",
      "note": "能见度低，高速追尾风险"
    },
    "en": {
      "name": "Traffic Accidents",
      "note": "Low visibility, rear-end collision risk"
    },
    "es": {
      "name": "Accidentes de tráfico",
      "note": "Baja visibilidad, riesgo de alcance"
    },
    "fr": {
      "name": "Accidents de la route",
      "note": "Visibilité réduite, risque de carambolage"
    },
    "it": {
      "name": "Incidenti stradali",
      "note": "Bassa visibilità, rischio tamponamenti"
    },
    "ja": {
      "name": "交通事故",
      "note": "視程不良・追突リスク"
    }
  },
  "flight_delay": {
    "zh": {
      "name": "航班延误",
      "note": "机场能见度不达标"
    },
    "en": {
      "name": "Flight Delays",
      "note": "Visibility below airport minima"
    },
    "es": {
      "name": "Retrasos de vuelos",
      "note": "Visibilidad inferior al mínimo aeroportuario"
    },
    "fr": {
      "name": "Retards de vols",
      "note": "Visibilité sous le minimum aéroportuaire"
    },
    "it": {
      "name": "Ritardi dei voli",
      "note": "Visibilità sotto il minimo aeroportuale"
    },
    "ja": {
      "name": "航空便の遅延",
      "note": "空港の運航基準未満の視程"
    }
  },
  "respiratory_fog": {
    "zh": {
      "name": "呼吸道影响",
      "note": "雾中污染物不易扩散"
    },
    "en": {
      "name": "Respiratory Effects",
      "note": "Pollutants linger in fog"
    },
    "es": {
      "name": "Efectos respiratorios",
      "note": "Los contaminantes persisten en la niebla"
    },
    "fr": {
      "name": "Effets respiratoires",
      "note": "Les polluants stagnent dans le brouillard"
    },
    "it": {
      "name": "Effetti respiratori",
      "note": "Gli inquinanti ristagnano nella nebbia"
    },
    "ja": {
      "name": "呼吸器への影響",
      "note": "汚染物質が霧中に滞留"
    }
  },
  "lightning_fire": {
    "zh": {
      "name": "雷击火灾",
      "note": "森林、易燃场所雷击起火"
    },
    "en": {
      "name": "Lightning Fire",
      "note": "Forests and flammable sites struck"
    },
    "es": {
      "name": "Incendios por rayos",
      "note": "Bosques y zonas inflamables alcanzados"
    },
    "fr": {
      "name": "Incendie par foudre",
      "note": "Forêts et sites inflammables touchés"
    },
    "it": {
      "name": "Incendi da fulmine",
      "note": "Foreste e luoghi infiammabili colpiti"
    },
    "ja": {
      "name": "落雷による火災",
      "note": "森林・可燃物への落雷"
    }
  },
  "power_damage": {
    "zh": {
      "name": "电力设施损坏",
      "note": "雷击导致跳闸、设备受损"
    },
    "en": {
      "name": "Power Facility Damage",
      "note": "Lightning trips breakers, damages equipment"
    },
    "es": {
      "name": "Daños en instalaciones eléctricas",
      "note": "Rayos provocan cortes y daños"
    },
    "fr": {
      "name": "Dommages aux installations électriques",
      "note": "La foudre provoque coupures et dommages"
    },
    "it": {
      "name": "Danni a impianti elettrici",
      "note": "I fulmini causano sbalzi e danni"
    },
    "ja": {
      "name": "電力設備の損傷",
      "note": "落雷による停電・機器損傷"
    }
  },
  "outdoor_work": {
    "zh": {
      "name": "户外作业风险",
      "note": "高处、空旷地带作业危险"
    },
    "en": {
      "name": "Outdoor Work Risk",
      "note": "Work at height or open areas is dangerous"
    },
    "es": {
      "name": "Riesgo en trabajos al aire libre",
      "note": "Peligro en alturas y zonas abiertas"
    },
    "fr": {
      "name": "Risque du travail en extérieur",
      "note": "Danger en hauteur et zones découvertes"
    },
    "it": {
      "name": "Rischio lavoro all’aperto",
      "note": "Pericolo in quota e aree aperte"
    },
    "ja": {
      "name": "屋外作業リスク",
      "note": "高所・開けた場所での作業は危険"
    }
  },
  "falling_objects": {
    "zh": {
      "name": "高空坠物",
      "note": "塔吊、广告牌、外墙脱落"
    },
    "en": {
      "name": "Falling Objects",
      "note": "Tower cranes, billboards, facade panels"
    },
    "es": {
      "name": "Caída de objetos",
      "note": "Grúas, carteles, fachadas"
    },
    "fr": {
      "name": "Chutes d’objets",
      "note": "Grues, panneaux, façades"
    },
    "it": {
      "name": "Caduta di oggetti",
      "note": "Gru, insegne, facciate"
    },
    "ja": {
      "name": "落下物",
      "note": "クレーン・看板・外壁材"
    }
  },
  "structure_fall": {
    "zh": {
      "name": "设施倒塌",
      "note": "临时建筑、围挡、简易棚"
    },
    "en": {
      "name": "Structure Toppling",
      "note": "Temporary buildings, fences, sheds"
    },
    "es": {
      "name": "Derrumbe de estructuras",
      "note": "Construcciones temporales, vallas, cobertizos"
    },
    "fr": {
      "name": "Renversement de structures",
      "note": "Bâtiments provisoires, clôtures, abris"
    },
    "it": {
      "name": "Crollo di strutture temporanee",
      "note": "Costruzioni provvisorie, recinzioni, tettoie"
    },
    "ja": {
      "name": "構造物の倒壊",
      "note": "仮設建物・フェンス・小屋"
    }
  },
  "fire_spread": {
    "zh": {
      "name": "森林火险助燃",
      "note": "大风加快火势蔓延"
    },
    "en": {
      "name": "Fire Spread Fuel",
      "note": "Strong wind accelerates fire spread"
    },
    "es": {
      "name": "Propagación de incendios",
      "note": "El viento acelera la propagación"
    },
    "fr": {
      "name": "Accélération des feux",
      "note": "Le vent fort accélère la propagation"
    },
    "it": {
      "name": "Propagazione incendi",
      "note": "Il vento forte accelera la diffusione"
    },
    "ja": {
      "name": "延焼拡大",
      "note": "強風による火の広がり"
    }
  },
  "crop_damage": {
    "zh": {
      "name": "农作物受损",
      "note": "砸伤作物、果树、蔬菜大棚"
    },
    "en": {
      "name": "Crop Damage",
      "note": "Crops, orchards and greenhouses hit"
    },
    "es": {
      "name": "Daños en cultivos",
      "note": "Cultivos, frutales e invernaderos afectados"
    },
    "fr": {
      "name": "Dégâts aux cultures",
      "note": "Cultures, vergers et serres touchés"
    },
    "it": {
      "name": "Danni alle colture",
      "note": "Colture, frutteti e serre colpiti"
    },
    "ja": {
      "name": "農作物被害",
      "note": "作物・果樹園・ハウスへの被害"
    }
  },
  "vehicle_home_damage": {
    "zh": {
      "name": "车辆/房屋损坏",
      "note": "车窗、屋面被砸破损"
    },
    "en": {
      "name": "Vehicle / Property Damage",
      "note": "Windows and roofs broken"
    },
    "es": {
      "name": "Daños en vehículos/viviendas",
      "note": "Ventanales y tejados dañados"
    },
    "fr": {
      "name": "Dommages véhicules/habitations",
      "note": "Vitres et toitures endommagées"
    },
    "it": {
      "name": "Danni a veicoli/abitazioni",
      "note": "Vetri e tetti danneggiati"
    },
    "ja": {
      "name": "車両・住宅被害",
      "note": "窓ガラスや屋根の破損"
    }
  },
  "injury_risk": {
    "zh": {
      "name": "人员受伤风险",
      "note": "户外人员暴露风险"
    },
    "en": {
      "name": "Injury Risk",
      "note": "People outdoors are exposed"
    },
    "es": {
      "name": "Riesgo de lesiones",
      "note": "Personas al aire libre expuestas"
    },
    "fr": {
      "name": "Risque de blessure",
      "note": "Personnes exposées à l’extérieur"
    },
    "it": {
      "name": "Rischio ferimenti",
      "note": "Persone esposte all’aperto"
    },
    "ja": {
      "name": "負傷リスク",
      "note": "屋外にいる人への危険"
    }
  },
  "air_quality": {
    "zh": {
      "name": "空气质量恶化",
      "note": "PM10 浓度显著升高"
    },
    "en": {
      "name": "Air Quality Deterioration",
      "note": "PM10 concentration rises sharply"
    },
    "es": {
      "name": "Deterioro de la calidad del aire",
      "note": "La concentración de PM10 aumenta"
    },
    "fr": {
      "name": "Dégradation de la qualité de l’air",
      "note": "La concentration de PM10 augmente fortement"
    },
    "it": {
      "name": "Peggioramento dell’aria",
      "note": "La concentrazione di PM10 aumenta nettamente"
    },
    "ja": {
      "name": "大気質の悪化",
      "note": "PM10濃度の急上昇"
    }
  },
  "traffic_dust": {
    "zh": {
      "name": "交通影响",
      "note": "能见度下降，风沙遮挡视线"
    },
    "en": {
      "name": "Traffic Impact",
      "note": "Visibility drops, sand obstructs view"
    },
    "es": {
      "name": "Impacto en el tráfico",
      "note": "Visibilidad reducida, arena en la vista"
    },
    "fr": {
      "name": "Impact sur le trafic",
      "note": "Visibilité réduite, sable dans le champ de vision"
    },
    "it": {
      "name": "Impatto sul traffico",
      "note": "Visibilità ridotta, sabbia che ostacola la vista"
    },
    "ja": {
      "name": "交通への影響",
      "note": "視程低下・砂による視界不良"
    }
  },
  "respiratory_dust": {
    "zh": {
      "name": "呼吸道健康风险",
      "note": "敏感人群减少外出"
    },
    "en": {
      "name": "Respiratory Health Risk",
      "note": "Sensitive groups should limit time outside"
    },
    "es": {
      "name": "Riesgo respiratorio",
      "note": "Grupos sensibles deben reducir salidas"
    },
    "fr": {
      "name": "Risque respiratoire",
      "note": "Les personnes sensibles doivent limiter les sorties"
    },
    "it": {
      "name": "Rischio respiratorio",
      "note": "I soggetti sensibili limitino le uscite"
    },
    "ja": {
      "name": "呼吸器健康リスク",
      "note": "敏感な方は外出を控えてください"
    }
  },
  "crop_loss": {
    "zh": {
      "name": "农作物减产",
      "note": "土壤墒情持续恶化"
    },
    "en": {
      "name": "Crop Yield Loss",
      "note": "Soil moisture keeps worsening"
    },
    "es": {
      "name": "Pérdida de cosechas",
      "note": "La humedad del suelo empeora"
    },
    "fr": {
      "name": "Perte de rendement",
      "note": "L’humidité du sol se dégrade"
    },
    "it": {
      "name": "Perdita di raccolti",
      "note": "L’umidità del suolo peggiora"
    },
    "ja": {
      "name": "農作物減収",
      "note": "土壌水分のさらなる悪化"
    }
  },
  "water_shortage": {
    "zh": {
      "name": "饮水困难",
      "note": "水库蓄水不足地区突出"
    },
    "en": {
      "name": "Water Shortage",
      "note": "Most acute where reservoirs are low"
    },
    "es": {
      "name": "Escasez de agua",
      "note": "Más aguda donde los embalses están bajos"
    },
    "fr": {
      "name": "Pénurie d’eau",
      "note": "Plus aiguë où les réservoirs sont bas"
    },
    "it": {
      "name": "Carenza d’acqua",
      "note": "Più acuta dove i serbatoi sono bassi"
    },
    "ja": {
      "name": "水不足",
      "note": "貯水量が少ない地域で特に深刻"
    }
  },
  "forest_fire_drought": {
    "zh": {
      "name": "森林火险",
      "note": "植被干燥，易燃物增多"
    },
    "en": {
      "name": "Forest Fire Risk",
      "note": "Dry vegetation, more flammable material"
    },
    "es": {
      "name": "Riesgo de incendio forestal",
      "note": "Vegetación seca, más material inflamable"
    },
    "fr": {
      "name": "Risque d’incendie de forêt",
      "note": "Végétation sèche, plus de combustible"
    },
    "it": {
      "name": "Rischio incendi boschivi",
      "note": "Vegetazione secca, più materiale infiammabile"
    },
    "ja": {
      "name": "林野火災リスク",
      "note": "乾燥した植生と可燃物の増加"
    }
  },
  "landslide_mudflow": {
    "zh": {
      "name": "滑坡/泥石流",
      "note": "持续浸泡易诱发次生灾害"
    },
    "en": {
      "name": "Landslide / Mudflow",
      "note": "Prolonged soaking can trigger secondary hazards"
    },
    "es": {
      "name": "Deslizamiento / alud de barro",
      "note": "La saturación prolongada puede desencadenarlos"
    },
    "fr": {
      "name": "Glissement / coulée de boue",
      "note": "La saturation prolongée peut les déclencher"
    },
    "it": {
      "name": "Frana / colata di fango",
      "note": "La saturazione prolungata può innescarle"
    },
    "ja": {
      "name": "地すべり・土石流",
      "note": "長時間の浸水による二次災害"
    }
  },
  "dyke_risk": {
    "zh": {
      "name": "堤防风险",
      "note": "中小河流、水库超警"
    },
    "en": {
      "name": "Dyke Risk",
      "note": "Small rivers and reservoirs above alert level"
    },
    "es": {
      "name": "Riesgo de diques",
      "note": "Ríos y embalses por encima del nivel de alerta"
    },
    "fr": {
      "name": "Risque de digues",
      "note": "Rivières et réservoirs au-dessus du seuil"
    },
    "it": {
      "name": "Rischio argini",
      "note": "Fiumi e bacini sopra la soglia di allerta"
    },
    "ja": {
      "name": "堤防・ダムリスク",
      "note": "中小河川や貯水池の警戒水位超過"
    }
  },
  "landslide": {
    "zh": {
      "name": "滑坡",
      "note": "边坡失稳，依山住户注意"
    },
    "en": {
      "name": "Landslide",
      "note": "Unstable slopes; hillside residents beware"
    },
    "es": {
      "name": "Deslizamiento",
      "note": "Laderas inestables; residentes de laderas"
    },
    "fr": {
      "name": "Glissement de terrain",
      "note": "Pentes instables; habitants à proximité"
    },
    "it": {
      "name": "Frana",
      "note": "Pendii instabili; residenti sui versanti"
    },
    "ja": {
      "name": "地すべり",
      "note": "不安定な斜面、山際住民は警戒"
    }
  },
  "mudflow": {
    "zh": {
      "name": "泥石流",
      "note": "沟谷地带暴雨后高发"
    },
    "en": {
      "name": "Mudflow",
      "note": "Frequent after heavy rain in gullies"
    },
    "es": {
      "name": "Alud de barro",
      "note": "Frecuente tras lluvias en barrancos"
    },
    "fr": {
      "name": "Coulée de boue",
      "note": "Fréquente après les pluies dans les ravins"
    },
    "it": {
      "name": "Colata di fango",
      "note": "Frequente dopo piogge nei canaloni"
    },
    "ja": {
      "name": "土石流",
      "note": "豪雨後の沢・谷間で発生しやすい"
    }
  },
  "collapse_rockfall": {
    "zh": {
      "name": "塌方/落石",
      "note": "山区道路通行风险"
    },
    "en": {
      "name": "Collapse / Rockfall",
      "note": "Mountain road travel risk"
    },
    "es": {
      "name": "Derrumbe / caída de rocas",
      "note": "Riesgo en carreteras de montaña"
    },
    "fr": {
      "name": "Éboulement / chute de pierres",
      "note": "Risque sur routes de montagne"
    },
    "it": {
      "name": "Smottamento / caduta massi",
      "note": "Rischio su strade di montagna"
    },
    "ja": {
      "name": "崖崩れ・落石",
      "note": "山間部道路の通行リスク"
    }
  },
  "fire_spread_forest": {
    "zh": {
      "name": "火势蔓延",
      "note": "风干物燥，火情扩散快"
    },
    "en": {
      "name": "Fire Spread",
      "note": "Dry and windy; flames spread fast"
    },
    "es": {
      "name": "Propagación del fuego",
      "note": "Seco y ventoso; propagación rápida"
    },
    "fr": {
      "name": "Propagation du feu",
      "note": "Sec et venteux; propagation rapide"
    },
    "it": {
      "name": "Propagazione del fuoco",
      "note": "Secco e ventoso; diffusione rapida"
    },
    "ja": {
      "name": "延焼拡大",
      "note": "乾燥と強風により急速に拡大"
    }
  },
  "smoke_pollution": {
    "zh": {
      "name": "烟霾污染",
      "note": "下风向能见度与空气质量"
    },
    "en": {
      "name": "Smoke Pollution",
      "note": "Downwind visibility and air quality"
    },
    "es": {
      "name": "Contaminación por humo",
      "note": "Visibilidad y calidad del aire a sotavento"
    },
    "fr": {
      "name": "Pollution par la fumée",
      "note": "Visibilité et qualité de l’air sous le vent"
    },
    "it": {
      "name": "Inquinamento da fumo",
      "note": "Visibilità e qualità dell’aria sottovento"
    },
    "ja": {
      "name": "煙による大気汚染",
      "note": "風下の視程低下と大気質悪化"
    }
  },
  "crop_frost": {
    "zh": {
      "name": "农作物冻害",
      "note": "花期/幼果期作物敏感"
    },
    "en": {
      "name": "Crop Frost Damage",
      "note": "Blooming / young fruit crops are sensitive"
    },
    "es": {
      "name": "Helada en cultivos",
      "note": "Cultivos en floración/fruto joven sensibles"
    },
    "fr": {
      "name": "Gel des cultures",
      "note": "Cultures en fleur / jeunes fruits sensibles"
    },
    "it": {
      "name": "Gelate alle colture",
      "note": "Colture in fiore / frutti giovani sensibili"
    },
    "ja": {
      "name": "農作物の霜害",
      "note": "開花期・幼果期の作物は敏感"
    }
  },
  "fruit_tree_damage": {
    "zh": {
      "name": "果树受损",
      "note": "幼芽、新梢受冻"
    },
    "en": {
      "name": "Fruit Tree Damage",
      "note": "Buds and new shoots frozen"
    },
    "es": {
      "name": "Daños en frutales",
      "note": "Yemas y brotes nuevos helados"
    },
    "fr": {
      "name": "Dégâts aux arbres fruitiers",
      "note": "Bourgeons et pousses gelés"
    },
    "it": {
      "name": "Danni agli alberi da frutto",
      "note": "Gemme e nuovi germogli gelati"
    },
    "ja": {
      "name": "果樹被害",
      "note": "花芽・新梢の凍結"
    }
  },
  "sea_work": {
    "zh": {
      "name": "海上作业风险",
      "note": "渔船、养殖平台注意回港避浪"
    },
    "en": {
      "name": "Offshore Work Risk",
      "note": "Fishing boats and farms should return to port"
    },
    "es": {
      "name": "Riesgo en trabajos marítimos",
      "note": "Barcos y plataformas deben volver a puerto"
    },
    "fr": {
      "name": "Risque du travail en mer",
      "note": "Bateaux et fermes marines doivent rentrer"
    },
    "it": {
      "name": "Rischio lavoro in mare",
      "note": "Pescherecci e allevamenti rientrino in porto"
    },
    "ja": {
      "name": "海上作業リスク",
      "note": "漁船・養殖業者は帰港・退避"
    }
  },
  "coastal_flooding": {
    "zh": {
      "name": "沿岸淹没",
      "note": "巨浪翻越防波堤、海堤"
    },
    "en": {
      "name": "Coastal Flooding",
      "note": "Huge waves overtop breakwaters and seawalls"
    },
    "es": {
      "name": "Inundación costera",
      "note": "Olas sobre rompeolas y malecones"
    },
    "fr": {
      "name": "Inondation côtière",
      "note": "Vagues par-dessus digues et brise-lames"
    },
    "it": {
      "name": "Allagamento costiero",
      "note": "Onde oltre frangiflutti e moli"
    },
    "ja": {
      "name": "沿岸浸水",
      "note": "高波による防波堤・護岸の越波"
    }
  },
  "traffic_accident_ice": {
    "zh": {
      "name": "交通事故",
      "note": "桥面、背阴路段冰面湿滑"
    },
    "en": {
      "name": "Traffic Accidents",
      "note": "Bridges and shaded stretches are icy and slick"
    },
    "es": {
      "name": "Accidentes de tráfico",
      "note": "Puentes y tramos en sombra helados"
    },
    "fr": {
      "name": "Accidents de la route",
      "note": "Ponts et sections à l’ombre verglacés"
    },
    "it": {
      "name": "Incidenti stradali",
      "note": "Ponti e tratti in ombra ghiacciati"
    },
    "ja": {
      "name": "交通事故",
      "note": "橋や日陰での路面凍結によるスリップ"
    }
  },
  "travel_block": {
    "zh": {
      "name": "出行受阻",
      "note": "公交延误、高速管制"
    },
    "en": {
      "name": "Travel Disruption",
      "note": "Bus delays, highway restrictions"
    },
    "es": {
      "name": "Dificultad para viajar",
      "note": "Retrasos de autobuses, restricciones"
    },
    "fr": {
      "name": "Difficultés de déplacement",
      "note": "Retards de bus, restrictions autoroutières"
    },
    "it": {
      "name": "Difficoltà di spostamento",
      "note": "Ritardi bus, limitazioni autostradali"
    },
    "ja": {
      "name": "移動障害",
      "note": "バス遅延・高速道路規制"
    }
  },
  "traffic_impact": {
    "zh": {
      "name": "交通出行影响",
      "note": "恶劣天气导致道路通行受阻"
    },
    "en": {
      "name": "Traffic Impact",
      "note": "Bad weather blocks road travel"
    },
    "es": {
      "name": "Impacto en desplazamientos",
      "note": "El mal tiempo bloquea las vías"
    },
    "fr": {
      "name": "Impact sur les déplacements",
      "note": "Le mauvais temps bloque les routes"
    },
    "it": {
      "name": "Impatto sugli spostamenti",
      "note": "Il maltempo blocca le strade"
    },
    "ja": {
      "name": "交通への影響",
      "note": "悪天候による道路通行の妨げ"
    }
  },
  "facility_damage": {
    "zh": {
      "name": "设施受损",
      "note": "户外设施、管线受天气影响"
    },
    "en": {
      "name": "Facility Damage",
      "note": "Outdoor facilities and lines affected by weather"
    },
    "es": {
      "name": "Daños en instalaciones",
      "note": "Instalaciones y líneas afectadas por el clima"
    },
    "fr": {
      "name": "Dommages aux installations",
      "note": "Installations et lignes affectées"
    },
    "it": {
      "name": "Danni alle strutture",
      "note": "Impianti e linee colpiti dal maltempo"
    },
    "ja": {
      "name": "設備被害",
      "note": "屋外設備・電線への天候影響"
    }
  },
  "health_safety": {
    "zh": {
      "name": "健康安全风险",
      "note": "户外活动人员注意防护"
    },
    "en": {
      "name": "Health & Safety Risk",
      "note": "People outdoors should take precautions"
    },
    "es": {
      "name": "Riesgo para la salud y seguridad",
      "note": "Precaución para quienes estén al aire libre"
    },
    "fr": {
      "name": "Risque santé et sécurité",
      "note": "Prudence pour les personnes à l’extérieur"
    },
    "it": {
      "name": "Rischio salute e sicurezza",
      "note": "Prudenza per chi è all’aperto"
    },
    "ja": {
      "name": "健康・安全リスク",
      "note": "屋外活動時は十分な注意が必要"
    }
  }
};

/** 按风险 key 取当前语言的名称与提示 */
function riskItem(key, lang) {
  var l = lang || getLang();
  var item = key && RISK_ITEMS[key];
  if (!item) {
    return { name: '', note: '' };
  }
  var v = item[l] || item.en || {};
  return { name: v.name || '', note: v.note || '' };
}

// 机构名精确翻译（发布单位等）
var ORG_NAMES = {
  '国家预警信息发布中心': {
    en: 'National Early Warning Center',
    es: 'Centro Nacional de Alerta Temprana',
    fr: "Centre national d'alerte précoce",
    it: 'Centro Nazionale di Allerta Precoce',
    ja: '国家早期警報発表センター'
  },
  '中国气象局': {
    en: 'China Meteorological Administration',
    es: 'Administración Meteorológica de China',
    fr: 'Administration météorologique de Chine',
    it: 'Amministrazione Meteorologica della Cina',
    ja: '中国気象局'
  }
};

// 机构名后缀翻译（“XX气象台/气象局”等）
var ORG_SUFFIXES = {
  '气象台': {
    en: 'Meteorological Observatory',
    es: 'Observatorio Meteorológico',
    fr: 'Observatoire météorologique',
    it: 'Osservatorio Meteorologico',
    ja: '気象台'
  },
  '气象局': {
    en: 'Meteorological Bureau',
    es: 'Oficina Meteorológica',
    fr: 'Bureau météorologique',
    it: 'Ufficio Meteorologico',
    ja: '気象局'
  },
  '应急管理厅': {
    en: 'Department of Emergency Management',
    es: 'Departamento de Gestión de Emergencias',
    fr: 'Département de gestion des urgences',
    it: 'Dipartimento di Gestione delle Emergenze',
    ja: '緊急管理庁'
  },
  '应急管理局': {
    en: 'Bureau of Emergency Management',
    es: 'Oficina de Gestión de Emergencias',
    fr: 'Bureau de gestion des urgences',
    it: 'Ufficio di Gestione delle Emergenze',
    ja: '緊急管理局'
  },
  '人民政府': {
    en: "People's Government",
    es: 'Gobierno Popular',
    fr: 'Gouvernement populaire',
    it: 'Governo Popolare',
    ja: '人民政府'
  }
};

/** 机构名翻译（精确表 → 地名+后缀规则 → 原样） */
function orgName(zhName, lang) {
  var l = lang || getLang();
  if (!zhName || l === 'zh') {
    return zhName;
  }
  var hit = ORG_NAMES[zhName];
  if (hit) {
    return hit[l] || hit.en || zhName;
  }
  var suffixList = ['气象台', '气象局', '应急管理厅', '应急管理局', '人民政府'];
  for (var i = 0; i < suffixList.length; i++) {
    var suffix = suffixList[i];
    if (zhName.indexOf(suffix) > 0) {
      var prefix = zhName.slice(0, zhName.indexOf(suffix));
      var sfx = ORG_SUFFIXES[suffix];
      var p = placeName(prefix, l);
      return (p ? p + ' ' : '') + (sfx[l] || sfx.en);
    }
  }
  return zhName;
}

/** Localize Chinese provider headlines using known hazard and severity fields. */
function alertTitle(title, type, level, lang) {
  var l = lang || getLang();
  if (l === 'zh' || !title) {
    return title;
  }
  if (!/[\u3400-\u9fff]/u.test(title)) { return title; }
  var map = DISASTERS[l] || DISASTERS.en;
  var candidates = Object.keys(map).concat(['地震', '洪水内涝']).sort(function (a, b) { return b.length - a.length; });
  var inferred = candidates.find(function (name) { return name !== '气象' && String(title).indexOf(name) >= 0; });
  var knownType = type && disasterName(type, l) !== type;
  var hazard = knownType && type !== '气象' ? type : (inferred || '气象');
  var colors = String(title).match(/红色|橙色|黄色|蓝色/g);
  var color = colors && colors[colors.length - 1];
  var headlineLevel = color && { '红色': 'red', '橙色': 'orange', '黄色': 'yellow', '蓝色': 'blue' }[color];
  var severity = headlineLevel || level;
  var translated = disasterName(hazard, l) + (severity ? ' ' + levelName(severity, l) : '');
  // Do not turn cancellation or update notices into an unqualified active alert.
  var status = /解除|取消|撤销|终止/.test(title) ? 'cancelled' : /降级/.test(title) ? 'downgraded' : /升级/.test(title) ? 'upgraded' : /更新/.test(title) ? 'updated' : '';
  var statuses = {
    en: { cancelled: 'cancelled', downgraded: 'downgraded', upgraded: 'upgraded', updated: 'updated' },
    es: { cancelled: 'cancelada', downgraded: 'nivel reducido', upgraded: 'nivel elevado', updated: 'actualizada' },
    fr: { cancelled: 'levée', downgraded: 'niveau abaissé', upgraded: 'niveau relevé', updated: 'mise à jour' },
    it: { cancelled: 'revocata', downgraded: 'livello ridotto', upgraded: 'livello aumentato', updated: 'aggiornata' },
    ja: { cancelled: '解除', downgraded: '引き下げ', upgraded: '引き上げ', updated: '更新' }
  };
  return translated.trim() + (status ? ' (' + (statuses[l] || statuses.en)[status] + ')' : '');
}

/** 影响区域本地化：翻译城市前缀（“广州市”→“Guangzhou”），其余区县名保留 */
function areaName(area, cityName, lang) {
  var l = lang || getLang();
  if (l === 'zh' || !area) {
    return area;
  }
  var tokens = String(area).split(/[、,，;；]/);
  var out = tokens.map(function (tok) {
    tok = tok.trim();
    if (!tok) {
      return '';
    }
    /* 去除中文引导词（其中/包括/重点关注/特别是等） */
    tok = tok.replace(/^(重点关注|其中|尤其是|特别是|包括|预计|位于|主要在|重点|关注|全市|及|和|点)/, '');
    if (!tok) {
      return '';
    }
    var city = '';
    if (cityName && tok.indexOf(cityName) === 0) {
      city = placeName(cityName, l);
      tok = tok.slice(cityName.length);
    }
    var rest = tok ? districtName(tok, l) : '';
    if (city && rest) {
      return city + ' ' + rest;
    }
    if (rest) {
      var m = rest.match(/^(.+?市)\s+(.+)$/);
      if (m && PLACES[m[1]]) {
        return PLACES[m[1]] + ' ' + m[2];
      }
      return rest;
    }
    return city || tok;
  }).filter(Boolean);
  return out.join(', ');
}

// ---- 防御要点（非中文界面：按预警类型给出本地化标准防御要点） ----
var DEFENSE_SENTENCES = {
  "stayIndoors": {
    "zh": "减少不必要的户外活动",
    "en": "Limit unnecessary outdoor activities",
    "es": "Reduzca las actividades innecesarias al aire libre",
    "fr": "Limitez les activités en extérieur inutiles",
    "it": "Riduci le attività non necessarie all’aperto",
    "ja": "不要不急の外出を控えてください"
  },
  "elderKids": {
    "zh": "老人、儿童等敏感人群减少外出",
    "en": "Elderly people and children should stay indoors",
    "es": "Mayores y niños deben quedarse en casa",
    "fr": "Les personnes âgées et les enfants doivent rester à l’intérieur",
    "it": "Anziani e bambini restino in casa",
    "ja": "高齢者や子どもは外出を控えてください"
  },
  "hydrate": {
    "zh": "注意及时补水",
    "en": "Stay hydrated",
    "es": "Manténgase hidratado",
    "fr": "Restez hydraté",
    "it": "Mantieniti idratato",
    "ja": "こまめに水分を補給してください"
  },
  "electricFire": {
    "zh": "注意用电用火安全",
    "en": "Be careful with electricity and fire",
    "es": "Tenga cuidado con la electricidad y el fuego",
    "fr": "Attention à l’électricité et au feu",
    "it": "Attenzione a elettricità e fuoco",
    "ja": "電気や火気の取り扱いに注意してください"
  },
  "avoidLowland": {
    "zh": "避开低洼积水路段",
    "en": "Avoid low-lying flooded areas",
    "es": "Evite zonas bajas inundadas",
    "fr": "Évitez les zones basses inondées",
    "it": "Evita le zone basse allagate",
    "ja": "低い土地や冠水しやすい道路を避けてください"
  },
  "stayAwayRivers": {
    "zh": "远离河道、山体等危险区域",
    "en": "Stay away from rivers, slopes and other danger zones",
    "es": "Aléjese de ríos, laderas y otras zonas de peligro",
    "fr": "Tenez-vous éloigné des rivières, pentes et autres zones dangereuses",
    "it": "Stai lontano da fiumi, pendii e altre zone pericolose",
    "ja": "河川や斜面などの危険な場所から離れてください"
  },
  "secureItems": {
    "zh": "加固门窗及易被吹动的设施",
    "en": "Secure doors, windows and loose items",
    "es": "Asegure puertas, ventanas y objetos sueltos",
    "fr": "Fixez portes, fenêtres et objets susceptibles de bouger",
    "it": "Fissa porte, finestre e oggetti che possono essere spostati",
    "ja": "窓や扉、飛ばされやすい物を固定してください"
  },
  "coastalCare": {
    "zh": "沿海地区注意防范风浪",
    "en": "Coastal areas should beware of strong waves",
    "es": "Las zonas costeras deben tener cuidado con las olas",
    "fr": "Les zones côtières doivent se méfier des vagues",
    "it": "Le zone costiere devono fare attenzione alle onde",
    "ja": "沿岸部では高波に警戒してください"
  },
  "driveSafe": {
    "zh": "减速慢行，注意交通安全",
    "en": "Drive slowly and stay safe on the road",
    "es": "Conduzca despacio y con precaución",
    "fr": "Conduisez prudemment et soyez vigilant",
    "it": "Guida piano e fai attenzione",
    "ja": "速度を落とし、安全運転を心がけてください"
  },
  "avoidBillboards": {
    "zh": "远离广告牌、临时构筑物",
    "en": "Stay away from billboards and temporary structures",
    "es": "Aléjese de carteles y estructuras temporales",
    "fr": "Éloignez-vous des panneaux et structures provisoires",
    "it": "Stai lontano da insegne e strutture temporanee",
    "ja": "看板や仮設構造物から離れてください"
  },
  "stopOutdoorWork": {
    "zh": "停止户外作业和高空作业",
    "en": "Stop outdoor and high-altitude work",
    "es": "Detenga los trabajos al aire libre y en altura",
    "fr": "Arrêtez les travaux en extérieur et en hauteur",
    "it": "Ferma i lavori all’aperto e in quota",
    "ja": "屋外作業や高所作業を中止してください"
  },
  "takeShelter": {
    "zh": "尽快进入室内或坚固建筑躲避",
    "en": "Take shelter indoors or in a sturdy building quickly",
    "es": "Refúgiese rápidamente en un lugar cerrado o sólido",
    "fr": "Mettez-vous rapidement à l’abri dans un bâtiment solide",
    "it": "Riparati subito al chiuso o in un edificio robusto",
    "ja": "速やかに屋内や頑丈な建物に避難してください"
  },
  "protectVehicles": {
    "zh": "妥善保护车辆等易损财产",
    "en": "Protect vehicles and other vulnerable property",
    "es": "Proteja vehículos y otros bienes vulnerables",
    "fr": "Protégez les véhicules et autres biens vulnérables",
    "it": "Proteggi veicoli e altri beni vulnerabili",
    "ja": "車両など被害を受けやすい財産を保護してください"
  },
  "wearMask": {
    "zh": "外出佩戴口罩，做好呼吸防护",
    "en": "Wear a mask outdoors and protect your breathing",
    "es": "Use mascarilla al aire libre y proteja su respiración",
    "fr": "Portez un masque à l’extérieur et protégez votre respiration",
    "it": "Indossa la mascherina all’aperto e proteggi le vie respiratorie",
    "ja": "外出時はマスクを着用し呼吸器を保護してください"
  },
  "keepWarm": {
    "zh": "注意防寒保暖",
    "en": "Keep warm and dress appropriately",
    "es": "Abríguese bien",
    "fr": "Couvrez-vous bien",
    "it": "Tieniti al caldo",
    "ja": "防寒対策をしっかり行ってください"
  },
  "cropFrost": {
    "zh": "做好农作物防冻措施",
    "en": "Take measures to protect crops from frost",
    "es": "Proteja los cultivos de las heladas",
    "fr": "Protégez les cultures du gel",
    "it": "Proteggi le colture dal gelo",
    "ja": "農作物の霜・凍結対策を行ってください"
  },
  "iceRoads": {
    "zh": "注意道路结冰，谨防滑倒",
    "en": "Beware of icy roads and slippery surfaces",
    "es": "Cuidado con el hielo en las carreteras",
    "fr": "Attention au verglas et aux surfaces glissantes",
    "it": "Attenzione al ghiaccio stradale e alle superfici scivolose",
    "ja": "路面凍結や転倒に注意してください"
  },
  "saveWater": {
    "zh": "节约用水，合理调配水资源",
    "en": "Save water and use it wisely",
    "es": "Ahorre agua y úsela con prudencia",
    "fr": "Économisez l’eau et utilisez-la avec prudence",
    "it": "Risparmia acqua e usala con prudenza",
    "ja": "節水を心がけ水資源を大切に利用してください"
  },
  "noFire": {
    "zh": "严禁野外用火",
    "en": "No open fires outdoors",
    "es": "Prohibido hacer fuego al aire libre",
    "fr": "Interdiction de feu à l’extérieur",
    "it": "Vietato accendere fuochi all’aperto",
    "ja": "屋外での火気使用を禁止してください"
  },
  "evacuate": {
    "zh": "服从安排，及时转移避险",
    "en": "Follow instructions and evacuate to safety in time",
    "es": "Siga las instrucciones y evacúe a tiempo",
    "fr": "Suivez les consignes et évacuez à temps",
    "it": "Segui le istruzioni ed evacua in tempo",
    "ja": "指示に従い速やかに安全な場所へ避難してください"
  },
  "geoHazard": {
    "zh": "山区注意防范滑坡、泥石流",
    "en": "Beware of landslides and mudflows in mountain areas",
    "es": "Cuidado con deslizamientos y aludes en zonas de montaña",
    "fr": "Méfiez-vous des glissements et coulées de boue en montagne",
    "it": "Attenzione a frane e colate di fango in montagna",
    "ja": "山間部では地すべりや土石流に警戒してください"
  },
  "followOfficial": {
    "zh": "关注官方发布的预警最新信息",
    "en": "Follow the latest official warning updates",
    "es": "Siga las últimas alertas oficiales",
    "fr": "Suivez les dernières informations officielles",
    "it": "Segui gli ultimi aggiornamenti ufficiali",
    "ja": "公式発表の最新警報情報を確認してください"
  }
};

// 预警类型 → 防御要点句子 key 列表
var DEFENSE_MAP = {
  '高温': ['stayIndoors', 'elderKids', 'hydrate', 'followOfficial'],
  '暴雨': ['avoidLowland', 'stayAwayRivers', 'stayIndoors', 'followOfficial'],
  '台风': ['secureItems', 'stayIndoors', 'coastalCare', 'followOfficial'],
  '寒潮': ['keepWarm', 'elderKids', 'iceRoads', 'followOfficial'],
  '暴雪': ['stayIndoors', 'iceRoads', 'driveSafe', 'followOfficial'],
  '大雾': ['driveSafe', 'wearMask', 'followOfficial'],
  '雷电': ['stopOutdoorWork', 'takeShelter', 'avoidBillboards', 'followOfficial'],
  '大风': ['avoidBillboards', 'secureItems', 'stopOutdoorWork', 'followOfficial'],
  '冰雹': ['takeShelter', 'protectVehicles', 'stayIndoors', 'followOfficial'],
  '沙尘': ['wearMask', 'stayIndoors', 'followOfficial'],
  '干旱': ['saveWater', 'noFire', 'followOfficial'],
  '洪水': ['stayAwayRivers', 'avoidLowland', 'evacuate', 'followOfficial'],
  '地质灾害': ['geoHazard', 'evacuate', 'followOfficial'],
  '森林火险': ['noFire', 'followOfficial'],
  '霜冻': ['cropFrost', 'keepWarm', 'followOfficial'],
  '海浪': ['coastalCare', 'stopOutdoorWork', 'followOfficial'],
  '道路结冰': ['iceRoads', 'driveSafe', 'followOfficial']
};
var DEFENSE_FALLBACK = ['stayIndoors', 'followOfficial'];

/** 按预警类型取本地化防御要点（非中文界面用；中文界面仍展示官方原文） */
function defenseByType(type, lang) {
  var l = lang || getLang();
  var keys = DEFENSE_MAP[type] || DEFENSE_FALLBACK;
  return keys.map(function (key) {
    var s = DEFENSE_SENTENCES[key];
    if (!s) {
      return '';
    }
    return s[l] || s.en || s.zh;
  }).filter(Boolean);
}

/**
 * 正文本地化摘要（非中文界面替代官方中文正文）。
 * 由已翻译字段组装：标题 + 影响区域 + 生效时间 + 主要风险。
 */
function alertSummary(alert, lang) {
  var l = lang || getLang();
  if (!alert) {
    return '';
  }
  var title = alertTitle(alert.title, alert.type, alert.level, l);
  var area = areaName(alert.area, alert.cityName, l);
  var dur = String(alert.duration || '')
    .replace(/ 至 /, ' ' + t('durationTo', l) + ' ');
  var risks = (alert.risks || []).map(function (r) {
    var item = riskItem(r.key, l);
    return item.name || r.name;
  });
  var parts = [title];
  if (area) {
    parts.push(t('summaryAffect', l) + ': ' + area);
  }
  if (dur) {
    parts.push(t('summaryValid', l) + ': ' + dur);
  }
  if (risks.length) {
    parts.push(t('summaryRisk', l) + ': ' + risks.join(', '));
  }
  return parts.join('. ');
}

/* ---- 扩展：测验 / 急救 / 成因（五语言） ---- */
var QUIZ_DATA = {"zh":{"rain1":{"q":"暴雨预警期间，以下哪种做法最安全？","o":["涉水通过积水的下穿隧道","留在室内高处，远离低洼地带","去河边观察水情"],"a":1,"why":"积水深度难以判断，下穿隧道与河道风险最高，应留在室内并关注官方信息。"},"rain2":{"q":"户外积水已没过脚踝且还在上涨，应该？","o":["快速蹚水回家","就近向高处转移并求救","原地等待水退"],"a":1,"why":"仅15厘米深的流水就可能把人冲倒，应立即向高处转移。"},"typhoon1":{"q":"台风来临前，窗户应如何处理？","o":["大开保持通风","关紧并用胶带贴“米”字，必要时加挡板","只拉上窗帘"],"a":1,"why":"胶带可减少玻璃破碎飞溅，关紧门窗能防止强风灌入。"},"typhoon2":{"q":"台风天在户外，最应远离什么？","o":["高楼、广告牌与大树","空旷的草地","便利店"],"a":0,"why":"高空坠物、倒伏的广告牌和树木是台风主要伤害来源。"},"quake1":{"q":"室内突发地震，第一反应是？","o":["立刻跑出门外","蹲下、掩护、抓牢，躲在坚固桌下","乘电梯下楼"],"a":1,"why":"晃动时奔跑极易摔倒，电梯可能断电，应先就近掩护。"},"quake2":{"q":"地震后撤离大楼，正确做法是？","o":["走楼梯，避开外墙与电线杆","乘电梯最快","回屋拿贵重物品"],"a":0,"why":"余震可能持续，电梯会断电，外墙与高处物品可能坠落。"},"heat1":{"q":"出现头晕、大量出汗、恶心等中暑征兆，应？","o":["继续活动多出汗","转移到阴凉处，补水并降温","喝冰啤酒解暑"],"a":1,"why":"中暑须立即降温并补充水分，酒精反而加重脱水。"},"heat2":{"q":"高温红色预警期间，最不建议做的是？","o":["上午10点到下午4点户外锻炼","留在空调房","少量多次喝水"],"a":0,"why":"正午前后气温与地表温度最高，户外剧烈活动极易中暑。"},"thunder1":{"q":"户外打雷闪电，正确做法是？","o":["到大树下避雨","双脚并拢蹲在低洼处，远离金属与高处","撑金属伞快跑"],"a":1,"why":"树木与金属易引雷，蹲下可降低高度，双脚并拢减少跨步电压。"},"thunder2":{"q":"室内打雷时应避免什么？","o":["使用接水管或外接天线的设备，关窗远离阳台","坐在木椅上","安静看书"],"a":0,"why":"雷电可沿水管、天线侵入室内，金属窗栏同样危险。"}},"en":{"rain1":{"q":"During a rainstorm alert, which action is safest?","o":["Wading through a flooded underpass","Staying indoors on a high level, away from low ground","Going to watch the river"],"a":1,"why":"Flood depth is hard to judge; underpasses and rivers are the deadliest spots—stay indoors."},"rain2":{"q":"Floodwater outdoors is already over your ankles and rising. You should:","o":["Wade home quickly","Move immediately to high ground and call for help","Wait where you are"],"a":1,"why":"Just 15 cm of flowing water can knock you down; move to high ground at once."},"typhoon1":{"q":"Before a typhoon arrives, windows should be:","o":["Left wide open","Closed tightly and taped in an X pattern, with boards if needed","Curtains only"],"a":1,"why":"Tape reduces flying shards; tightly closed windows stop wind forcing its way in."},"typhoon2":{"q":"Outdoors during a typhoon, stay farthest from:","o":["Tall buildings, billboards and large trees","Open grassland","Convenience stores"],"a":0,"why":"Falling debris, toppling billboards and trees cause most typhoon injuries."},"quake1":{"q":"An earthquake strikes while you are indoors. First move:","o":["Run outside immediately","Drop, cover and hold on under a sturdy table","Take the elevator down"],"a":1,"why":"Running while shaking is dangerous and elevators may fail; take cover first."},"quake2":{"q":"Evacuating the building after an earthquake, you should:","o":["Use the stairs, away from outer walls and utility poles","Take the elevator for speed","Go back for valuables"],"a":0,"why":"Aftershocks continue, elevators may fail, and outer walls can shed debris."},"heat1":{"q":"Dizziness, heavy sweating and nausea suggest heat illness. You should:","o":["Keep exercising to sweat it out","Move to shade, drink water and cool down","Drink iced beer"],"a":1,"why":"Heat illness demands immediate cooling and fluids; alcohol worsens dehydration."},"heat2":{"q":"During a red high-temperature alert, the least advisable action is:","o":["Exercising outdoors between 10 a.m. and 4 p.m.","Staying in an air-conditioned room","Drinking water often"],"a":0,"why":"Midday brings peak air and surface temperatures; outdoor exertion risks heatstroke."},"thunder1":{"q":"Lightning while outdoors. The correct action is to:","o":["Shelter under a large tree","Crouch with feet together in a low spot, away from metal and heights","Run with a metal umbrella"],"a":1,"why":"Trees and metal attract lightning; crouching lowers your height and closed feet reduce step voltage."},"thunder2":{"q":"Indoors during a thunderstorm, avoid:","o":["Devices connected to pipes or external antennas; close windows and stay off balconies","Sitting on a wooden chair","Reading quietly"],"a":0,"why":"Lightning can travel indoors through pipes and antennas; metal window frames are also risky."}},"es":{"rain1":{"q":"Durante una alerta por lluvia intensa, ¿qué acción es más segura?","o":["Atravesar un paso inferior inundado","Permanecer en interiores, en zonas altas y lejos de zonas bajas","Ir a ver el río"],"a":1,"why":"La profundidad del agua es difícil de calcular; pasos inferiores y ríos son los puntos más peligrosos."},"rain2":{"q":"El agua en la calle ya supera los tobillos y sigue subiendo. ¿Qué hacer?","o":["Cruzar rápido a casa","Subir de inmediato a un lugar alto y pedir ayuda","Esperar quieto"],"a":1,"why":"Solo 15 cm de agua en movimiento pueden derribarte; sube a un lugar alto."},"typhoon1":{"q":"Antes de que llegue un tifón, las ventanas deben:","o":["Quedar abiertas de par en par","Cerrarse bien y ponerse cinta en X, con tablas si hace falta","Solo correr las cortinas"],"a":1,"why":"La cinta reduce los cristales rotos; ventanas bien cerradas impiden la entrada del viento."},"typhoon2":{"q":"En la calle durante un tifón, aléjese sobre todo de:","o":["Edificios altos, vallas publicitarias y árboles grandes","Praderas abiertas","Tiendas"],"a":0,"why":"Los objetos que caen, las vallas y los árboles causan la mayoría de las lesiones."},"quake1":{"q":"Un terremoto sorprende en interiores. La primera reacción es:","o":["Salir corriendo","Agacharse, cubrirse y sujetarse bajo una mesa firme","Bajar en ascensor"],"a":1,"why":"Correr durante el temblor es peligroso y el ascensor puede fallar; cúbrase primero."},"quake2":{"q":"Al evacuar el edificio tras un terremoto, debe:","o":["Usar las escaleras, lejos de muros exteriores y postes","Usar el ascensor, más rápido","Volver por objetos de valor"],"a":0,"why":"Las réplicas continúan, el ascensor puede fallar y los muros pueden desprender material."},"heat1":{"q":"Mareos, sudor abundante y náuseas sugieren golpe de calor. ¿Qué hacer?","o":["Seguir moviéndose para sudar","Ir a la sombra, beber agua y refrescarse","Beber cerveza fría"],"a":1,"why":"El golpe de calor exige enfriarse y beber agua; el alcohol empeora la deshidratación."},"heat2":{"q":"Durante una alerta roja por calor, lo menos aconsejable es:","o":["Hacer ejercicio al aire libre entre las 10 y las 16","Quedarse con aire acondicionado","Beber agua con frecuencia"],"a":0,"why":"A mediodía el aire y el suelo están más calientes; el esfuerzo al aire libre puede causar golpe de calor."},"thunder1":{"q":"Hay rayos al aire libre. La acción correcta es:","o":["Refugiarse bajo un árbol grande","Agacharse con los pies juntos en un punto bajo, lejos de metal y alturas","Correr con paraguas metálico"],"a":1,"why":"Los árboles y el metal atraen rayos; agacharse reduce la altura y los pies juntos reducen la tensión de paso."},"thunder2":{"q":"En casa durante una tormenta, evite:","o":["Aparatos conectados a tuberías o antenas exteriores; cierre ventanas y aléjese de balcones","Sentarse en una silla de madera","Leer en silencio"],"a":0,"why":"Los rayos pueden entrar por tuberías y antenas; los marcos metálicos también son peligrosos."}},"fr":{"rain1":{"q":"Pendant une alerte pluie torrentielle, quelle conduite est la plus sûre ?","o":["Traverser un passage souterrain inondé","Rester à l’intérieur en hauteur, loin des points bas","Aller observer la rivière"],"a":1,"why":"La profondeur de l’eau est difficile à estimer ; passages souterrains et rivières sont les zones les plus meurtrières."},"rain2":{"q":"L’eau dehors dépasse déjà les chevilles et monte encore. Il faut :","o":["Rentrer vite à gué","Gagner immédiatement un point haut et appeler à l’aide","Attendre sur place"],"a":1,"why":"À peine 15 cm d’eau courante peuvent faire tomber ; gagnez un point haut."},"typhoon1":{"q":"Avant l’arrivée d’un typhon, les fenêtres doivent être :","o":["Grand ouvertes","Bien fermées et renforcées de ruban en X, avec des planches si besoin","Rideaux seulement"],"a":1,"why":"Le ruban limite les éclats ; des fenêtres bien fermées empêchent le vent de s’engouffrer."},"typhoon2":{"q":"Dehors pendant un typhon, il faut surtout s’éloigner :","o":["Immeubles hauts, panneaux publicitaires et grands arbres","Prairies ouvertes","Commerces"],"a":0,"why":"Chutes d’objets, panneaux et arbres renversés causent la plupart des blessures."},"quake1":{"q":"Un séisme survient alors que vous êtes à l’intérieur. Premier réflexe :","o":["Sortir en courant","Se baisser, s’abriter et s’agripper sous une table solide","Prendre l’ascenseur"],"a":1,"why":"Courir pendant les secousses est dangereux et l’ascenseur peut se bloquer ; abritez-vous d’abord."},"quake2":{"q":"Pour évacuer l’immeuble après un séisme, il faut :","o":["Prendre les escaliers, loin des murs extérieurs et des poteaux","Prendre l’ascenseur, plus rapide","Récupérer ses objets de valeur"],"a":0,"why":"Les répliques continuent, l’ascenseur peut se bloquer et les murs peuvent lâcher des débris."},"heat1":{"q":"Vertiges, transpiration forte et nausées signalent un coup de chaleur. Il faut :","o":["Continuer à bouger pour transpirer","Aller à l’ombre, boire et se refroidir","Boire une bière fraîche"],"a":1,"why":"Le coup de chaleur impose de se refroidir et de boire ; l’alcool aggrave la déshydratation."},"heat2":{"q":"Pendant une alerte rouge canicule, l’action la plus déconseillée est :","o":["Faire du sport dehors entre 10 h et 16 h","Rester dans une pièce climatisée","Boire de l’eau régulièrement"],"a":0,"why":"En milieu de journée l’air et le sol sont brûlants ; l’effort dehors expose à l’insolation."},"thunder1":{"q":"Éclairs en extérieur. La bonne conduite est :","o":["S’abriter sous un grand arbre","S’accroupir pieds joints dans un creux, loin du métal et des hauteurs","Courir avec un parapluie métallique"],"a":1,"why":"Arbres et métal attirent la foudre ; s’accroupir réduit sa taille et les pieds joints limitent la tension de pas."},"thunder2":{"q":"À l’intérieur pendant un orage, évitez :","o":["Les appareils reliés à des tuyaux ou antennes extérieures ; fermez fenêtres et éloignez-vous des balcons","Vous asseoir sur une chaise en bois","Lire tranquillement"],"a":0,"why":"La foudre peut entrer par les tuyaux et antennes ; les cadres métalliques sont aussi dangereux."}},"it":{"rain1":{"q":"Durante un’allerta per pioggia intensa, quale comportamento è più sicuro?","o":["Attraversare un sottopassaggio allagato","Restare in casa in alto, lontano dalle zone basse","Andare a osservare il fiume"],"a":1,"why":"La profondità dell’acqua è difficile da giudicare; sottopassaggi e fiumi sono i punti più pericolosi."},"rain2":{"q":"L’acqua fuori supera già le caviglie e continua a salire. Cosa fare?","o":["Tornare a casa a guado","Spostarsi subito in alto e chiedere aiuto","Aspettare sul posto"],"a":1,"why":"Bastano 15 cm di acqua corrente per cadere; spostatevi subito in alto."},"typhoon1":{"q":"Prima dell’arrivo di un tifone, le finestre vanno:","o":["Lasciate spalancate","Chiuse bene e rinforzate con nastro a X, con assi se serve","Solo tende chiuse"],"a":1,"why":"Il nastro riduce i frammenti; finestre chiuse impediscono al vento di entrare."},"typhoon2":{"q":"All’aperto durante un tifone, state soprattutto lontano da:","o":["Palazzi alti, cartelloni e alberi grandi","Prati aperti","Negozi"],"a":0,"why":"Oggetti in caduta, cartelloni e alberi causano la maggior parte delle lesioni."},"quake1":{"q":"Un terremoto arriva mentre siete in casa. Prima reazione:","o":["Correre fuori","Abbassarsi, ripararsi e aggrapparsi sotto un tavolo robusto","Prendere l’ascensore"],"a":1,"why":"Correre durante la scossa è pericoloso e l’ascensore può bloccarsi; riparatevi prima."},"quake2":{"q":"Per evacuare il palazzo dopo un terremoto, bisogna:","o":["Usare le scale, lontano da muri esterni e pali","Prendere l’ascensore, più veloce","Tornare per gli oggetti di valore"],"a":0,"why":"Le scosse continuano, l’ascensore può bloccarsi e i muri possono cedere detriti."},"heat1":{"q":"Vertigini, sudorazione forte e nausea suggeriscono colpo di calore. Cosa fare?","o":["Continuare a muoversi per sudare","Andare all’ombra, bere e rinfrescarsi","Bere birra ghiacciata"],"a":1,"why":"Il colpo di calore richiede subito raffreddamento e liquidi; l’alcol peggiora la disidratazione."},"heat2":{"q":"Durante un’allerta rossa per caldo, l’azione più sconsigliata è:","o":["Fare sport all’aperto tra le 10 e le 16","Restare con aria condizionata","Bere spesso acqua"],"a":0,"why":"A metà giornata aria e suolo sono roventi; lo sforzo all’aperto rischia il colpo di calore."},"thunder1":{"q":"Fulmini all’aperto. Il comportamento corretto è:","o":["Ripararsi sotto un grande albero","Accovacciarsi a piedi uniti in un punto basso, lontano da metalli e altezze","Correre con ombrello metallico"],"a":1,"why":"Alberi e metalli attirano i fulmini; accovacciarsi abbassa la figura e i piedi uniti riducono la tensione di passo."},"thunder2":{"q":"In casa durante un temporale, evitate:","o":["Apparecchi collegati a tubi o antenne esterne; chiudete finestre e state lontani dai balconi","Sedervi su una sedia di legno","Leggere in silenzio"],"a":0,"why":"I fulmini possono entrare da tubi e antenne; anche i telai metallici delle finestre sono pericolosi."}},"ja":{"rain1":{"q":"大雨警報発表中、最も安全な行動はどれですか？","o":["冠水した地下道を歩いて渡る","低い場所を避け、屋内の高い階に留まる","川の様子を見に行く"],"a":1,"why":"冠水の深さは判断しにくく、地下道や河川は最も危険です。屋内に留まり公式情報を確認してください。"},"rain2":{"q":"屋外の浸水が足首を超え、さらに増水しています。どうすべきですか？","o":["急いで歩いて帰宅する","直ちに近くの高台へ移動して救助を求める","その場で水が引くのを待つ"],"a":1,"why":"深さ15cmの流れでも転倒する危険があります。すぐに高台へ移動してください。"},"typhoon1":{"q":"台風が来る前、窓はどう対策すべきですか？","o":["換気のため大きく開ける","しっかり閉めてテープを貼り、必要に応じて養生する","カーテンだけ閉める"],"a":1,"why":"テープはガラス片の飛散を減らし、窓をしっかり閉めることで強風の吹き込みを防ぎます。"},"typhoon2":{"q":"台風時の屋外で、最も離れるべきものは何ですか？","o":["高層ビル・看板・大木","開けた草地","コンビニエンスストア"],"a":0,"why":"落下物や倒れた看板・樹木が台風時の負傷の主な原因です。"},"quake1":{"q":"屋内で突然地震が起きました。最初の行動は？","o":["すぐ外へ飛び出す","姿勢を低くし、頑丈な机の下で頭を守ってつかまる","エレベーターで降りる"],"a":1,"why":"揺れている間の移動は転倒の危険があり、エレベーターは停止するおそれがあります。"},"quake2":{"q":"地震の後に建物から避難する際の正しい行動は？","o":["外壁や電柱を避けて階段を使う","早いのでエレベーターを使う","貴重品を取りに戻る"],"a":0,"why":"余震が続くおそれがあり、エレベーターの停止や外壁からの落下が危険です。"},"heat1":{"q":"めまい・大量発汗・吐き気など熱中症の兆候があります。どうすべきですか？","o":["そのまま動いて汗をかく","日陰に移動し、水分補給と冷却を行う","冷たいビールを飲む"],"a":1,"why":"熱中症は直ちに冷却と水分補給が必要です。アルコールは脱水を悪化させます。"},"heat2":{"q":"高温の赤色警報期間中、最も避けるべき行動は？","o":["午前10時〜午後4時に屋外で運動する","冷房のある室内に留まる","こまめに水分補給する"],"a":0,"why":"日中は気温と地表温度が最も高くなり、屋外での激しい運動は熱中症の危険が極めて高くなります。"},"thunder1":{"q":"屋外で雷が鳴っています。正しい行動は？","o":["大きな木の下で雨宿りする","金属や高い場所から離れ、低い場所で両足を揃えてしゃがむ","金属製の傘をさして走る"],"a":1,"why":"木や金属は雷を引き寄せます。しゃがんで高さを下げ、足を揃えて歩幅電圧を減らします。"},"thunder2":{"q":"屋内で雷雨の時に避けるべきことは？","o":["配管や外部アンテナにつながる機器の使用、窓際・ベランダへの接近","木の椅子に座る","静かに読書する"],"a":0,"why":"雷は水道管やアンテナを通じて屋内に入ることがあり、金属製の窓枠も危険です。"}}};
var FIRSTAID_DATA = {
  "zh": [
    {
      "id": "cpr",
      "name": "心肺复苏（CPR）",
      "steps": [
        "确保现场安全。若成人无反应，请人拨打当地急救电话并取 AED。检查呼吸。若无正常呼吸或仅有喘息，立即开始胸外按压。",
        "双手叠放于乳头连线中点，胸外按压深5–6厘米，每分钟100–120次",
        "每30次按压配合2次人工呼吸（受过培训时），尽量不中断",
        "AED到达后按语音提示使用，坚持到急救人员接手"
      ]
    },
    {
      "id": "bleeding",
      "name": "严重出血",
      "steps": [
        "在确保安全的情况下，请人立即拨打当地急救电话。尽量用手套或其他屏障避免接触血液。",
        "用纱布或干净的布直接持续用力压住出血处。若伤口内有异物，压住异物周围，不要拔出。",
        "保持按压，避免反复揭开敷料查看。若四肢大出血危及生命，且你受过训练，可按所学使用合适的止血带。",
        "让伤者保持温暖，关注呼吸，并按急救接线员的指示等待救援。"
      ]
    },
    {
      "id": "burns",
      "name": "烧烫伤",
      "steps": [
        "立即用流动凉水冲洗15–20分钟降温",
        "剪开周围衣物，粘连处不要强行撕脱，不挑破水泡",
        "用干净保鲜膜或纱布轻轻覆盖，不涂牙膏、酱油",
        "大面积、面部或关节处烧烫伤立即送医"
      ]
    },
    {
      "id": "heimlich",
      "name": "气道异物梗阻",
      "steps": [
        "若成人能有力咳嗽，鼓励继续咳嗽。若不能说话、呼吸或有效咳嗽，请人立即拨打当地急救电话。",
        "让清醒者向前倾，在两肩胛骨之间用掌根用力拍背最多 5 次。每次后检查异物是否排出。",
        "若仍梗阻，做最多 5 次腹部冲击。对于孕妇或无法环抱腹部的人，改做胸部冲击。交替拍背和冲击，直到异物排出或伤者失去反应。",
        "若失去反应，将其平放并开始心肺复苏。仅移除能看见的异物，不要盲目用手指探取。"
      ]
    }
  ],
  "en": [
    {
      "id": "cpr",
      "name": "Cardiopulmonary Resuscitation (CPR)",
      "steps": [
        "If the scene is safe and the adult is unresponsive, send someone to call local emergency services and get an AED. Check breathing. Start compressions if they are not breathing normally or are only gasping.",
        "Hands centered between the nipples; compress 5–6 cm deep at 100–120 per minute",
        "Give 2 rescue breaths per 30 compressions (if trained); minimize interruptions",
        "When an AED arrives, follow voice prompts; continue until responders take over"
      ]
    },
    {
      "id": "bleeding",
      "name": "Severe Bleeding",
      "steps": [
        "Make sure the scene is safe. Have someone call local emergency services immediately. Use gloves or another barrier if available.",
        "Apply firm, continuous pressure with gauze or a clean cloth. If an object is embedded, press around it and leave it in place.",
        "Maintain pressure without repeatedly lifting the dressing. For life-threatening bleeding from a limb, use a suitable tourniquet if trained.",
        "Keep the person warm, monitor breathing and follow the emergency dispatcher’s instructions until help arrives."
      ]
    },
    {
      "id": "burns",
      "name": "Burns & Scalds",
      "steps": [
        "Cool immediately under running cool water for 15–20 minutes",
        "Cut away clothing; do not force off stuck fabric and do not pop blisters",
        "Cover loosely with clean cling film or gauze; never apply toothpaste or soy sauce",
        "Large, facial or joint burns require immediate hospital care"
      ]
    },
    {
      "id": "heimlich",
      "name": "Choking",
      "steps": [
        "If the adult can cough forcefully, encourage coughing. If they cannot speak, breathe or cough effectively, have someone call local emergency services immediately.",
        "Lean the conscious person forward. Give up to five firm blows between the shoulder blades with the heel of your hand. Check after each blow.",
        "If still choking, give up to five abdominal thrusts. Use chest thrusts in pregnancy or if you cannot encircle the abdomen. Alternate back blows and thrusts until the obstruction clears or the person becomes unresponsive.",
        "If they become unresponsive, lower them to the ground and start CPR. Remove only a visible object from the mouth. Avoid blind finger sweeps."
      ]
    }
  ],
  "es": [
    {
      "id": "cpr",
      "name": "Reanimación Cardiopulmonar (RCP)",
      "steps": [
        "Si el lugar es seguro y el adulto no responde, pide que llamen a emergencias y traigan un DEA. Comprueba la respiración. Inicia compresiones si no respira normalmente o solo jadea.",
        "Manos en el centro del pecho, entre los pezones; comprima 5–6 cm, 100–120 veces por minuto",
        "2 ventilaciones cada 30 compresiones (si tiene formación); no interrumpa",
        "Al llegar un DEA, siga las instrucciones de voz; continúe hasta que llegue el personal sanitario"
      ]
    },
    {
      "id": "bleeding",
      "name": "Hemorragia Grave",
      "steps": [
        "Comprueba que el lugar sea seguro. Pide que llamen de inmediato a emergencias. Usa guantes u otra barrera si la tienes.",
        "Aplica presión firme y continua con una gasa o un paño limpio. Si hay un objeto clavado, presiona alrededor sin retirarlo.",
        "Mantén la presión sin levantar repetidamente el apósito. Para una hemorragia en una extremidad que pone en peligro la vida, usa un torniquete adecuado si tienes formación.",
        "Abriga a la persona, vigila su respiración y sigue las indicaciones del servicio de emergencias hasta que llegue ayuda."
      ]
    },
    {
      "id": "burns",
      "name": "Quemaduras",
      "steps": [
        "Enfríe de inmediato con agua corriente fresca durante 15–20 minutos",
        "Corte la ropa; no arranque la que esté pegada ni rompa las ampollas",
        "Cubra sin apretar con film limpio o gasas; no ponga pasta de dientes ni salsa de soja",
        "Las quemaduras grandes, faciales o en articulaciones requieren hospital inmediato"
      ]
    },
    {
      "id": "heimlich",
      "name": "Atragantamiento",
      "steps": [
        "Si el adulto puede toser con fuerza, anímalo a toser. Si no puede hablar, respirar o toser eficazmente, pide que llamen a emergencias de inmediato.",
        "Inclina hacia delante a la persona consciente. Da hasta cinco golpes firmes entre los omóplatos con el talón de la mano. Comprueba después de cada golpe.",
        "Si persiste la obstrucción, da hasta cinco compresiones abdominales. En caso de embarazo o si no puedes rodear el abdomen, haz compresiones torácicas. Alterna golpes y compresiones hasta que se resuelva o pierda el conocimiento.",
        "Si pierde el conocimiento, bájala al suelo e inicia la RCP. Retira solo los objetos visibles de la boca. Evita barrer a ciegas con los dedos."
      ]
    }
  ],
  "fr": [
    {
      "id": "cpr",
      "name": "Réanimation Cardiopulmonaire (RCP)",
      "steps": [
        "Si les lieux sont sûrs et que l’adulte ne répond pas, faites appeler les secours et apporter un défibrillateur. Vérifiez la respiration. Commencez les compressions si elle est absente ou anormale, notamment en cas de gasps.",
        "Mains au milieu de la poitrine, entre les mamelons ; compression de 5–6 cm, 100–120 par minute",
        "2 bouffées pour 30 compressions (si formé) ; limitez les interruptions",
        "À l’arrivée d’un DAE, suivez les instructions vocales ; continuez jusqu’au relais des secours"
      ]
    },
    {
      "id": "bleeding",
      "name": "Hémorragie Grave",
      "steps": [
        "Assurez-vous que les lieux sont sûrs. Faites appeler immédiatement les secours. Utilisez si possible des gants ou une autre protection.",
        "Comprimez fermement et sans interruption avec une compresse ou un linge propre. Si un objet est planté, appuyez autour et laissez-le en place.",
        "Maintenez la pression sans soulever le pansement pour vérifier. En cas d’hémorragie d’un membre menaçant la vie, utilisez un garrot adapté si vous y êtes formé.",
        "Gardez la personne au chaud, surveillez sa respiration et suivez les consignes des secours."
      ]
    },
    {
      "id": "burns",
      "name": "Brûlures",
      "steps": [
        "Refroidissez aussitôt sous l’eau courante fraîche 15–20 minutes",
        "Coupez les vêtements ; n’arrachez pas ce qui colle et ne percez pas les cloques",
        "Couvrez sans serrer avec un film propre ou une compresse ; ni dentifrice ni sauce soja",
        "Brûlures étendues, au visage ou aux articulations : hôpital immédiat"
      ]
    },
    {
      "id": "heimlich",
      "name": "Étouffement",
      "steps": [
        "Si l’adulte peut tousser efficacement, encouragez-le à le faire. S’il ne peut ni parler, ni respirer, ni tousser efficacement, faites appeler les secours immédiatement.",
        "Penchez la personne consciente vers l’avant. Donnez jusqu’à cinq claques fermes entre les omoplates avec le talon de la main. Vérifiez après chaque claque.",
        "Si l’obstruction persiste, effectuez jusqu’à cinq compressions abdominales. En cas de grossesse ou si vous ne pouvez entourer l’abdomen, pratiquez des compressions thoraciques. Alternez jusqu’à la désobstruction ou la perte de connaissance.",
        "Si la personne perd connaissance, accompagnez-la au sol et commencez la réanimation. Retirez uniquement un objet visible dans la bouche. Évitez de chercher à l’aveugle avec les doigts."
      ]
    }
  ],
  "it": [
    {
      "id": "cpr",
      "name": "Rianimazione Cardiopolmonare (RCP)",
      "steps": [
        "Se la scena è sicura e l’adulto non risponde, fai chiamare i soccorsi e portare un DAE. Controlla il respiro. Inizia le compressioni se non respira normalmente o boccheggia soltanto.",
        "Mani al centro del petto, tra i capezzoli; compressioni di 5–6 cm, 100–120 al minuto",
        "2 ventilazioni ogni 30 compressioni (se addestrati); poche interruzioni",
        "Quando arriva un DAE, seguite le istruzioni vocali; continuate fino all’arrivo dei soccorsi"
      ]
    },
    {
      "id": "bleeding",
      "name": "Emorragia Grave",
      "steps": [
        "Assicurati che la scena sia sicura. Fai chiamare immediatamente i soccorsi. Se disponibili, usa guanti o un’altra barriera.",
        "Applica una pressione forte e continua con una garza o un panno pulito. Se c’è un oggetto conficcato, premi intorno senza estrarlo.",
        "Mantieni la pressione senza sollevare ripetutamente la medicazione. Per un’emorragia a un arto che mette in pericolo la vita, usa un laccio emostatico adatto se hai ricevuto formazione.",
        "Tieni la persona al caldo, controlla il respiro e segui le istruzioni dei soccorritori."
      ]
    },
    {
      "id": "burns",
      "name": "Ustioni",
      "steps": [
        "Raffreddate subito sotto acqua corrente fresca per 15–20 minuti",
        "Tagliate i vestiti; non strappate ciò che è attaccato e non rompete le vesciche",
        "Coprite senza stringere con pellicola pulita o garze; niente dentifricio o salsa di soia",
        "Ustioni estese, al viso o alle articolazioni: ospedale subito"
      ]
    },
    {
      "id": "heimlich",
      "name": "Soffocamento",
      "steps": [
        "Se l’adulto riesce a tossire con forza, incoraggialo a farlo. Se non riesce a parlare, respirare o tossire efficacemente, fai chiamare subito i soccorsi.",
        "Inclina in avanti la persona cosciente. Dai fino a cinque colpi decisi fra le scapole con il palmo della mano. Controlla dopo ogni colpo.",
        "Se l’ostruzione persiste, esegui fino a cinque spinte addominali. In gravidanza o se non puoi circondare l’addome, usa spinte toraciche. Alterna colpi e spinte fino alla disostruzione o alla perdita di coscienza.",
        "Se perde conoscenza, accompagnala a terra e inizia la RCP. Rimuovi dalla bocca solo un oggetto visibile. Evita di cercarlo alla cieca con le dita."
      ]
    }
  ],
  "ja": [
    {
      "id": "cpr",
      "name": "心肺蘇生法（CPR）",
      "steps": [
        "周囲の安全を確認し、成人に反応がない場合は誰かに緊急通報とAEDの調達を依頼します。呼吸を確認し、正常な呼吸がないか死戦期呼吸の場合は胸骨圧迫を開始します。",
        "胸の真ん中（両乳頭の間）に両手を重ね、深さ5〜6cm、1分間に100〜120回のテンポで圧迫します。",
        "講習を受けている場合は、圧迫30回ごとに人工呼吸を2回行います。中断は最小限にしてください。",
        "AEDが到着したら音声ガイドに従い、救急隊に引き継ぐまで続けます。"
      ]
    },
    {
      "id": "bleeding",
      "name": "大出血の止血",
      "steps": [
        "周囲の安全を確認し、直ちに緊急通報を依頼します。可能であれば手袋などの防護具を使います。",
        "ガーゼや清潔な布で強く継続的に圧迫します。異物が刺さっている場合は抜かずに周囲を圧迫してください。",
        "ガーゼを何度も持ち上げず圧迫を維持します。四肢の生命に関わる大出血で訓練を受けている場合は、適切な止血帯を使用します。",
        "傷病者を保温して呼吸を観察し、救助が到着するまで指令員の指示に従います。"
      ]
    },
    {
      "id": "burns",
      "name": "やけど",
      "steps": [
        "直ちに冷たい流水で15〜20分間冷やします。",
        "衣服は無理に剥がさずハサミなどで切り、水ぶくれは破らないでください。",
        "清潔なラップやガーゼで軽く覆い、歯磨き粉や醤油などは絶対に塗らないでください。",
        "広範囲・顔面・関節のやけどは直ちに医療機関を受診してください。"
      ]
    },
    {
      "id": "heimlich",
      "name": "窒息（のど詰まり）",
      "steps": [
        "強く咳ができる場合は咳を促します。声が出ない・呼吸できない場合は、直ちに誰かに緊急通報を依頼します。",
        "意識のある方を前かがみにし、手のひらの付け根で肩甲骨の間を最大5回強く叩き、1回ごとに確認します。",
        "改善しない場合は腹部突き上げ法を最大5回行います（妊娠中や腹部に腕が回らない場合は胸部突き上げ法）。異物が取れるか反応がなくなるまで交互に続けます。",
        "反応がなくなったら床に寝かせてCPRを開始します。口の中に見える異物のみ取り除き、手探りでの指かき出しは避けてください。"
      ]
    }
  ]
};
var CAUSES_DATA = {"zh":{"typhoon":"热带洋面水汽蒸发形成低压，在科里奥利力作用下旋转增强，登陆时带来狂风、暴雨与风暴潮。","rainstorm":"暖湿气流受锋面、地形或对流作用抬升，水汽快速凝结形成强降水；城市不透水地面加剧内涝。","flood":"短时强降水或上游来水超过河道与排水系统能力，漫过河槽或在低洼区汇集。","earthquake":"板块边界应力积累后突然释放，断层错动产生地震波；需警惕余震、滑坡与海啸。","heat":"副热带高压控制下空气下沉增温，城市热岛与夜间高湿使热量难以散出。","coldwave":"高纬强冷空气大规模南下，气温骤降并伴大风、雨雪与冰冻。","thunder":"强对流云内电荷分离，云地间放电产生雷击，伴短时强风、暴雨、冰雹。","gale":"冷锋、台风外围或强对流造成气压梯度增大，空气高速流动，易吹坠物、倒伏。","hail":"强对流云内水滴反复冻结、碰撞增大，超过上升气流承载后坠落。","fog":"近地面水汽遇冷凝结成悬浮小水滴，能见度骤降，影响交通。","forestfire":"干燥高温条件叠加火源（雷击或人为）引燃植被，大风加速蔓延并产生飞火。","drought":"长期降水偏少、蒸发旺盛，土壤失墒、水源枯竭。"},"en":{"typhoon":"Warm, moist air rises over tropical oceans to form a low-pressure system; the Coriolis effect spins it into a storm bringing violent wind, rain and storm surge.","rainstorm":"Moist air is forced upward by fronts, terrain or convection and condenses rapidly into heavy rain; impermeable city surfaces worsen flooding.","flood":"Heavy rainfall or upstream inflow exceeds the capacity of rivers and drains, overflowing channels or pooling in low-lying areas.","earthquake":"Accumulated stress at plate boundaries releases suddenly as faults slip, sending out seismic waves; aftershocks, landslides and tsunamis may follow.","heat":"Under a subtropical high, sinking air warms the ground; urban heat islands and humid nights trap the heat.","coldwave":"Frigid air masses surge southward, causing a sudden temperature drop with strong winds, snow and freezing rain.","thunder":"Charge separates inside strong convective clouds; cloud-to-ground discharge produces lightning, with brief strong wind, rain and hail.","gale":"Strong pressure gradients from cold fronts, typhoon outflow or convection drive high-speed air that topples objects and structures.","hail":"Droplets inside convective clouds repeatedly freeze and grow until too heavy for updrafts, then fall as hail.","fog":"Near-surface moisture condenses into suspended droplets, sharply reducing visibility and disrupting traffic.","forestfire":"Dry, hot conditions plus an ignition source (lightning or humans) set vegetation alight; wind spreads the fire and carries embers.","drought":"Long periods of below-average rainfall with high evaporation dry the soil and deplete water supplies."},"es":{"typhoon":"El aire cálido y húmedo sube sobre océanos tropicales formando una baja presión; el efecto de Coriolis lo hace girar hasta convertirse en tormenta con viento, lluvia y marea ciclónica.","rainstorm":"El aire húmedo asciende por frentes, relieve o convección y se condensa con rapidez; las superficies impermeables de la ciudad agravan las inundaciones.","flood":"La lluvia intensa o el caudal aguas arriba superan la capacidad de ríos y desagües, que se desbordan o anegan zonas bajas.","earthquake":"La tensión acumulada en los bordes de placas se libera bruscamente al moverse fallas, generando ondas sísmicas; pueden seguir réplicas, deslizamientos y tsunamis.","heat":"Bajo un alta subtropical el aire desciende y se calienta; las islas de calor urbanas y las noches húmedas atrapan el calor.","coldwave":"Masas de aire gélido avanzan hacia el sur con descenso brusco de temperatura, vientos fuertes, nieve y lluvia helada.","thunder":"Las cargas se separan dentro de nubes convectivas; la descarga nube-tierra produce rayos, con viento, lluvia y granizo breves e intensos.","gale":"Los fuertes gradientes de presión de frentes, bordes de tifones o convección generan aire a gran velocidad que derriba objetos.","hail":"Las gotas dentro de nubes convectivas se congelan y crecen repetidamente hasta superar la corriente ascendente y caer como granizo.","fog":"La humedad cerca del suelo se condensa en gotas en suspensión, reduciendo la visibilidad y afectando al tráfico.","forestfire":"El tiempo seco y caluroso, junto con un foco de ignición (rayo o acción humana), prende la vegetación; el viento propaga el fuego y transporta brasas.","drought":"Largos periodos con lluvia escasa y evaporación alta secan el suelo y agotan las reservas de agua."},"fr":{"typhoon":"L’air chaud et humide s’élève au-dessus des océans tropicaux et forme une dépression ; l’effet de Coriolis le fait tourner en tempête, avec vent violent, pluies et onde de tempête.","rainstorm":"L’air humide est soulevé par des fronts, le relief ou la convection et se condense vite en pluies fortes ; les surfaces imperméables urbaines aggravent les inondations.","flood":"Des pluies fortes ou un afflux en amont dépassent la capacité des rivières et égouts, qui débordent ou inondent les creux.","earthquake":"La contrainte accumulée aux limites de plaques se libère brutalement par le glissement de failles, émettant des ondes sismiques ; répliques, glissements de terrain et tsunamis peuvent suivre.","heat":"Sous une dorsale subtropicale l’air descend et se réchauffe ; îlots de chaleur urbains et nuits humides emprisonnent la chaleur.","coldwave":"Des masses d’air glacial dévalent vers le sud avec une chute brutale de température, vents forts, neige et pluie verglaçante.","thunder":"Les charges se séparent dans les nuages convectifs ; la décharge nuage-sol donne la foudre, accompagnée de brefs coups de vent, pluie et grêle.","gale":"De forts gradients de pression (fronts froids, bord de typhon, convection) créent un vent rapide qui renverse objets et structures.","hail":"Les gouttes dans les nuages convectifs gèlent et grossissent à répétition, puis tombent quand elles dépassent les courants ascendants.","fog":"L’humidité près du sol se condense en gouttelettes en suspension, réduisant fortement la visibilité et perturbant la circulation.","forestfire":"Sécheresse et chaleur, ajoutées à une source de feu (foudre ou homme), enflamment la végétation ; le vent propage le feu et porte les braises.","drought":"De longues périodes sans pluie avec forte évaporation dessèchent les sols et épuisent les réserves d’eau."},"it":{"typhoon":"L’aria calda e umida sale sugli oceani tropicali formando una bassa pressione; l’effetto di Coriolis la fa ruotare in tempesta con vento fortissimo, pioggia e marea ciclonica.","rainstorm":"L’aria umida è sollevata da fronti, rilievi o convezione e condensa rapidamente in forti piogge; le superfici impermeabili urbane peggiorano le inondazioni.","flood":"Piogge intense o afflusso a monte superano la capacità di fiumi e scarichi, che esondano o allagano le zone basse.","earthquake":"Lo stress accumulato ai confini delle placche si libera bruscamente con lo scorrimento di faglie, emettendo onde sismiche; possono seguire scosse, frane e tsunami.","heat":"Sotto un’alta subtropicale l’aria scende e si riscalda; isole di calore urbane e notti umide intrappolano il calore.","coldwave":"Masse d’aria gelida scendono a sud con calo brusco di temperatura, venti forti, neve e pioggia gelata.","thunder":"Le cariche si separano nei nuvoloni convettivi; la scarica nuvola-suolo dà il fulmine, con brevi raffiche, pioggia e grandine.","gale":"Forti gradienti di pressione (fronti freddi, bordo di tifoni, convezione) creano vento veloce che rovescia oggetti e strutture.","hail":"Le gocce nei nuvoloni convettivi gelano e crescono a ripetizione, poi cadono quando superano le correnti ascensionali.","fog":"L’umidità vicino al suolo condensa in goccioline sospese, riducendo la visibilità e bloccando il traffico.","forestfire":"Secchezza e caldo, più un innesco (fulmine o uomo), incendiano la vegetazione; il vento propaga il fuoco e porta braci.","drought":"Lunghi periodi di poca pioggia con forte evaporazione disseccano il suolo ed esauriscono le riserve d’acqua."},"ja":{"typhoon":"熱帯の海上で暖かく湿った空気が上昇して低気圧となり、コリオリの力で回転・発達して、上陸時に暴風・豪雨・高潮をもたらします。","rainstorm":"湿った空気が前線・地形・対流によって上昇し急速に凝結して大雨になります。都市の不透水面は浸水を悪化させます。","flood":"豪雨や上流からの流入が河川や排水能力を超え、堤防を越えるか低い土地に流れ込んで発生します。","earthquake":"プレート境界に蓄積したひずみが断層のずれで急解放され、地震波が広がります。余震・地すべり・津波が続く場合があります。","heat":"亜熱帯高気圧の下で下降気流が地上を暖め、都市のヒートアイランド現象や湿度の高い夜によって熱がこもります。","coldwave":"強い寒気団が南下し、急激な気温低下とともに強風・雪・着氷性の雨をもたらします。","thunder":"発達した積乱雲の中で電荷が分離し、地表への放電で雷が発生します。一時的な強風・雨・ひょうを伴います。","gale":"寒冷前線や台風の外側、対流に伴う強い気圧傾度が強風を生み、物や構造物を転倒させます。","hail":"積乱雲の中で水滴が凍結と成長を繰り返し、上昇気流で支えきれなくなった氷粒が降ります。","fog":"地表付近の水蒸気が凝結して微小な水滴が浮遊し、見通しを大きく低下させて交通を妨げます。","forestfire":"乾燥・高温の条件に落雷や人為的な火源が加わって植生が燃え、風が炎や飛び火を広げます。","drought":"長期間の少雨と高い蒸発量により土壌が乾燥し、水資源が不足します。"}};
var QUIZ_TYPE = { rain1:"rainstorm", rain2:"rainstorm", typhoon1:"typhoon", typhoon2:"typhoon", quake1:"earthquake", quake2:"earthquake", heat1:"heat", heat2:"heat", thunder1:"thunder", thunder2:"thunder" };
var TYPE_ALIAS = {
  '暴雨':'rainstorm','台风':'typhoon','地震':'earthquake','高温':'heat','热浪':'heat',
  '雷电':'thunder','雷暴':'thunder','雷雨':'thunder',
  '洪水':'flood','洪涝':'flood','寒潮':'coldwave','大风':'gale','强风':'gale',
  '冰雹':'hail','大雾':'fog','雾':'fog','霾':'fog',
  '森林火险':'forestfire','森林火灾':'forestfire','干旱':'drought'
};
function normType(ty){ return TYPE_ALIAS[ty] || ty; }
function quizByType(type, lang){
  var l = lang || getLang();
  var data = QUIZ_DATA[l] || QUIZ_DATA.zh;
  var key = normType(type);
  return Object.keys(data).filter(function(id){ return QUIZ_TYPE[id] === key; }).map(function(id){ return Object.assign({id:id}, data[id]); });
}
function firstaid(lang){
  var l = lang || getLang();
  return FIRSTAID_DATA[l] || FIRSTAID_DATA.zh;
}
function causes(type, lang){
  var l = lang || getLang();
  var d = CAUSES_DATA[l] || CAUSES_DATA.zh;
  return d[normType(type)] || "";
}

module.exports = {
  LANGUAGES: LANGUAGES,
  LANG_STORAGE_KEY: LANG_STORAGE_KEY,
  getLang: getLang,
  setLang: setLang,
  t: t,
  tpl: tpl,
  pack: pack,
  disasterName: disasterName,
  placeName: placeName,
  districtName: districtName,
  levelName: levelName,
  levelWord: levelWord,
  dataSourceName: dataSourceName,
  weatherName: weatherName,
  windName: windName,
  riskItem: riskItem,
  orgName: orgName,
  alertTitle: alertTitle,
  areaName: areaName,
  defenseByType: defenseByType,
  alertSummary: alertSummary,
  phones: phones,
  usPhones: usPhones,
  materials: materials,
  tips: tips,
  quizByType: quizByType,
  firstaid: firstaid,
  causes: causes
};
  window.__modules['i18n'] = module.exports;
})();
