import { api } from '/api.js';

document.addEventListener('contextmenu', (e) => {
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.closest?.('pre, code, .mono, .selectable')) return;
  e.preventDefault();
});

const I18N = {
  tr: {
    nav: {
      home: 'Ana sayfa',
      agents: 'Araçların',
      skills: 'Yetenekler',
      packs: 'Paketler',
      plugins: 'Pluginler',
      appstore: 'App Store',
      prompts: 'Promptlar',
      mcp: 'Bağlantılar',
      doctor: 'Sistem doktoru',
      security: 'Güvenlik ve yedek',
      settings: 'Ayarlar',
    },
    wizardBtn: 'Kurulum sihirbazı',
    lightTheme: 'Açık tema',
    darkTheme: 'Koyu tema',
    lightShort: 'Açık',
    darkShort: 'Koyu',
    refresh: 'Yenile',
    close: 'Kapat',
    loading: 'Yükleniyor...',
    loadError: 'Veri yüklenemedi',
    headers: {
      home: ['Ana sayfa', 'Bilgisayarındaki yapay zeka araçlarının güncel durumu'],
      agents: ['Araçların', 'Algılanan yapay zeka araçlarını yönet ve uyumluluğunu kontrol et'],
      skills: ['Yetenekler', 'Orijinal GitHub kaynaklarından indirilen yetenekleri incele ve kur'],
      packs: ['Paketler', 'İhtiyacına göre hazırlanmış hazır yetenek setlerini tek seferde kur'],
      plugins: ['Pluginler', 'Antigravity için slash komutlu yerel pluginleri tek tıkla kur ve yönet'],
      appstore: ['App Store', '1.258 doğrulanmış araç — resmi indirme linkleri, gereksinimler ve winget desteği'],
      prompts: ['Promptlar', 'Model, tür ve jailbreak etiketine göre prompt paylaş ve sakla'],
      mcp: ['Bağlantılar', 'Araçlarına dosya, tarayıcı, veritabanı ve servis bağlantıları ekle'],
      doctor: ['Sistem doktoru', 'Geliştirme araçları, bağımlılıklar ve profil yedekleme/geri yükleme'],
      security: ['Güvenlik ve yedek', 'Yapılan tüm değişikliklerin yedeğini gör ve tek tıkla geri al'],
      settings: ['Ayarlar', 'Dil, görünüm teması, varsayılan proje klasörü ve sihirbaz'],
    },
    wiz: {
      welcomeTitle: 'Yapay zeka araçlarını birkaç tıkla hazırla.',
      welcomeCopy: 'Orbit bilgisayarındaki araçları kendisi bulur, katalog verisini %APPDATA%\\Orbit klasörüne kurar ve eski ayarlarını her işlemden önce yedekler.',
      start: 'Kuruluma başla',
      skip: 'Doğrudan panele geç',
      stepMktTitle: 'Yetenek kataloğunu bilgisayarına kuralım',
      stepMktCopy: 'Orbit tüm gerçek skill dosyalarını %APPDATA%\\Orbit\\marketplace konumuna kopyalar. Böylece indirdiğin klasörü taşısan bile uygulama sorunsuz çalışır.',
      stepMktReady: 'Katalog zaten kurulu ve güncel.',
      stepMktStart: 'Kurulumu başlat',
      stepMktScanning: 'Dosyalar hesaplanıyor...',
      stepMktDone: 'Katalog %APPDATA%\\Orbit konumuna kuruldu.',
      stepMktMissing: 'marketplace klasörü yanında bulunamadı; doğrudan devam edebilirsin.',
      stepMktStats: (cf, tf, cmb, tmb, rem, eta) => `${cf} / ${tf} dosya · ${cmb} / ${tmb} MB · kalan ${rem} MB${eta > 0 ? ` (~${eta} sn)` : ''}`,
      stepAgentsTitle: 'Hangi araçlara kurulum yapalım?',
      stepAgentsCopy: 'Bilgisayarında otomatik olarak bulduğumuz araçlar aşağıda işaretli. İstediklerini açıp kapatabilirsin.',
      foundOnPc: 'Bilgisayarında bulundu',
      notDetected: 'Kurulu olarak algılanmadı',
      noAgents: 'Standart konumlarda araç bulunamadı.',
      noAgentsSub: 'Aşağıdan kurulum yapmak istediğin aracı seçebilirsin.',
      otherAgents: 'Diğer desteklenen araçlar',
      stepPacksTitle: 'Ne üzerinde çalışıyorsun?',
      stepPacksCopy: 'Seçtiğin paketler kaynak repolardan indirilmiş gerçek yeteneklerle otomatik kurulur.',
      stepReviewTitle: 'Her şey hazır',
      stepReviewDoneTitle: 'Kurulum tamamlandı.',
      stepReviewCopy: (a, p, s) => `${a} araca ${p} paket içinden ${s} benzersiz yetenek kurulacak. Mevcut ayarların değiştirilmeden önce yedeklenir.`,
      stepDoneCopy: (ok, fail) => `${ok} kurulum başarıyla tamamlandı${fail ? `, ${fail} işlem atlandı veya hata verdi.` : '. Tüm eski ayarların yedeklendi.'}`,
      scopeGlobal: 'Tüm projelerde kullan',
      scopeGlobalSub: 'Genel ayar klasörüne kurulur, ayrı ayrı uğraşmazsın.',
      scopeWs: 'Yalnızca seçili proje klasörü',
      scopeWsSub: 'Sadece belirttiğin proje içinde etkin olur.',
      selected: 'Seçili',
      pick: 'Seç',
      wsPlaceholder: 'Örnek: C:\\Projeler\\WebSitesi',
      preparing: 'Hazırlanıyor...',
      installing: 'Kuruluyor...',
      installSelected: 'Seçilenleri kur',
      openPanel: 'Orbit panelini aç',
      back: 'Geri',
      next: 'Devam et',
    },
    home: {
      foundAgents: 'Bulunan araç',
      installedSkills: (n) => `Kurulu yetenek (${n} hazır)`,
      activeMcp: (n) => `Aktif bağlantı (${n} hazır)`,
      yourAgents: 'Bilgisayarındaki araçlar',
      seeAll: 'Tümünü gör',
      noLocal: 'Standart konumlarda araç bulunamadı.',
      localCount: (n) => `${n} yerel yetenek mevcut`,
      readyToAdd: 'Yetenek eklemeye hazır',
      check: 'Kontrol et',
      quickPacks: 'Hızlı başlangıç paketleri',
      allPacks: 'Tüm paketler',
      skillsUnit: 'yetenek',
      install: 'Kur',
    },
    agents: {
      detected: 'Bulunan araçlar',
      others: 'Diğer desteklenen araçlar',
      installedSub: 'Bilgisayarında kurulu ve kullanıma hazır',
      missingSub: 'Henüz bu bilgisayarda bulunmadı',
      pathDetails: 'Konum ve teknik bilgi',
      noPath: 'Konum yok',
      statusTitle: (n) => `${n} durumu`,
      full: 'Tam uyumlu',
      partial: 'Kısmi uyumlu',
      exp: 'Deneysel',
    },
    skills: {
      all: 'Tümü',
      search: 'Yetenek ara...',
      allRisk: 'Tüm güvenlik seviyeleri',
      cleanOnly: 'Yalnızca temiz',
      lowWarn: 'Düşük uyarı',
      medWarn: 'Orta uyarı',
      allRepos: 'Tüm kaynaklar',
      none: 'Aramana uygun yetenek bulunamadı.',
      installed: 'Kurulu',
      inspectInstall: 'İncele ve kur',
      showing: (v, t) => `${v} / ${t} yetenek gösteriliyor`,
      total: (t) => `Toplam ${t} yetenek`,
      showMore: 'Daha fazla göster',
      selectTargets: 'Kurulacak araçları seç',
      scopeGlobal: 'Tüm projelerde kullan',
      scopeWs: 'Yalnızca seçili klasörde',
      wsPath: 'Proje klasörü yolu',
      remove: 'Kaldır',
      sourceInfo: 'Kaynak ve lisans bilgisi',
      content: 'Yetenek içeriği',
      pickAgentErr: 'En az bir araç seç.',
      pickWsErr: 'Bir proje klasörü yolu gir.',
      installedMsg: (n, c) => `${n} ${c} araca kuruldu.`,
      removedMsg: (n) => `${n} kaldırıldı (yedeği saklandı).`,
    },
    packs: {
      oneClick: 'Tek tıkla kur',
      installMsg: (n) => `Bu paket ${n} gerçek yeteneği tek seferde kurar.`,
      installPack: 'Paketi kur',
      doneMsg: (t, c) => `${t} paketi ${c} araca kuruldu.`,
    },
    mcp: {
      search: 'Bağlantı ara...',
      target: 'Hedef',
      added: 'Ekli',
      check: 'Kontrol',
      add: 'Ekle',
      addedMsg: (m, a) => `${m} bağlantısı ${a} aracına eklendi.`,
    },
    security: {
      backups: 'Yedekler',
      blacklist: 'Kara liste (engellenen yetenekler)',
      noBlacklist: 'Kara listede kayıt yok.',
      runScan: 'Güvenlik taraması yap',
      noBackups: 'Henüz oluşturulmuş bir yedek yok. Bir kurulum yaptığında otomatik kaydedilir.',
      restore: 'Geri al',
      recentScans: 'Son güvenlik taramaları',
      noScans: 'Henüz tarama yapılmadı.',
      findings: (n) => `${n} bulgu`,
      scanDone: (l, c) => `Tarama tamamlandı: ${l} (${c} bulgu).`,
      restored: 'Seçili yedek başarıyla geri yüklendi.',
      clean: 'Temiz',
      low: 'Düşük uyarı',
      medium: 'İncele',
      high: 'Dikkat',
    },
    settings: {
      language: 'Dil tercihi',
      languageSub: 'İlk açılışta sistem dilinden otomatik algılanır.',
      langAuto: 'Otomatik',
      theme: 'Görünüm teması',
      themeSub: 'Koyu temada OrbitWhite, açık temada OrbitBlack logosu kullanılır.',
      switchLight: 'Açık temaya geç',
      switchDark: 'Koyu temaya geç',
      workspace: 'Varsayılan proje klasörü',
      promptsApi: 'Topluluk Prompt API (Cloudflare D1)',
      promptsApiSub: 'Boş bırakırsan gömülü topluluk sunucusu kullanılır. İstersen kendi API adresinle değiştirebilirsin.',
      save: 'Kaydet',
      rerun: 'Kurulum sihirbazını tekrar aç',
      dataDir: 'Yerel veri klasörü',
      saved: 'Ayarlar kaydedildi.',
      uninstallTitle: 'Orbit uygulamasını kaldır',
      uninstallSub: 'Kısayolları temizler. Yapay zeka araçlarındaki mevcut ayarların korunur.',
      uninstallBtn: 'Kaldır',
      uninstallDrawerTitle: 'Orbit kaldırma',
      uninstallRemoveData: 'Yerel Orbit verilerini ve yedeklerini de sil',
      uninstallConfirm: 'Kaldırmayı onayla',
      uninstallDone: 'Kısayollar kaldırıldı. Pencere kapanıyor.',
    },
    categories: {
      'web-design': 'Web ve arayüz',
      'windows-kernel': 'Windows kernel ve sürücü',
      'software-engineering': 'Yazılım mühendisliği',
      'qa-testing': 'Test ve kalite',
      'devops-cloud': 'DevOps ve bulut',
      'data-ai-ml': 'Veri ve yapay zeka',
      'security-re': 'Güvenlik ve analiz',
      'game-development': 'Oyun geliştirme',
      '3d-design': '3D tasarım',
      'graphic-brand-design': 'Marka ve sunum',
      'mobile-development': 'Mobil geliştirme',
      'product-strategy': 'Ürün ve strateji',
      'marketing-growth': 'Pazarlama ve büyüme',
      'business-legal-compliance': 'İş, hukuk ve finans',
      'docs-writing-office': 'Doküman ve ofis',
    },
    packsTr: {
      'web-designer': ['Web ve arayüz tasarımı', 'Arayüz, düzen, erişilebilirlik ve tasarım kalitesi yetenekleri.'],
      'frontend-engineer': ['Frontend ve React', 'Bileşen mimarisi, performans ve tarayıcı uyumluluğu.'],
      'software-engineer': ['Yazılım geliştirme', 'Temiz mimari, kod inceleme, hata ayıklama ve yeniden düzenleme.'],
      'qa-testing': ['Test ve kalite güvence', 'Otomatik testler, API doğrulama ve tarayıcı kontrolleri.'],
      'devops-cloud': ['DevOps ve dağıtım', 'Otomasyon hatları, sunucu dağıtımı ve bulut altyapısı.'],
      'data-ai-ml': ['Veri ve yapay zeka', 'Model araçları, veri analizi, SQL ve tablo işleme.'],
      'security-re': ['Güvenlik ve tersine mühendislik', 'Güvenlik incelemesi, tehdit kontrolü ve REA araçları.'],
      'windows-kernel': ['Windows kernel ve sürücü', 'KMDF/WDM, WinDbg, DSE, PatchGuard ve Windows internals kaynakları.'],
      'game-developer': ['Oyun geliştirme', 'Unity entegrasyonu ve oyun akış yetenekleri.'],
      'graphic-brand-design': ['Marka, grafik ve sunum', 'Marka kuralları, görsel düzen ve sunum hazırlama.'],
      'mobile-development': ['Mobil geliştirme', 'iOS, Apple HIG ve React Native yetenekleri.'],
      'product-strategy': ['Ürün ve proje yönetimi', 'Gereksinim belgesi, yol haritası ve çevik planlama.'],
      'marketing-growth': ['Pazarlama ve büyüme', 'SEO, içerik stratejisi, reklam ve satış akışları.'],
      'docs-writing-office': ['Doküman ve araştırma', 'Word, PDF, teknik yazım ve kaynak sentezleme.'],
    },
  },
  en: {
    nav: {
      home: 'Home',
      agents: 'Agents',
      skills: 'Skills',
      packs: 'Packs',
      plugins: 'Plugins',
      appstore: 'App Store',
      prompts: 'Prompts',
      mcp: 'Connections',
      doctor: 'Doctor',
      security: 'Security & backups',
      settings: 'Settings',
    },
    wizardBtn: 'Setup wizard',
    lightTheme: 'Light theme',
    darkTheme: 'Dark theme',
    lightShort: 'Light',
    darkShort: 'Dark',
    refresh: 'Refresh',
    close: 'Close',
    loading: 'Loading...',
    loadError: 'Failed to load data',
    headers: {
      home: ['Home', 'Current state of AI tools detected on this computer'],
      agents: ['Agents', 'Manage detected AI tools and verify compatibility'],
      skills: ['Skills', 'Browse original upstream GitHub skills and install in one click'],
      packs: ['Packs', 'Install curated skill bundles tailored to your workflow'],
      plugins: ['Plugins', 'Browse and install native slash-command plugins for Antigravity in one click'],
      appstore: ['App Store', '1,258 verified tools from official upstream links with requirements and winget'],
      prompts: ['Prompts', 'Upload, tag, and filter prompts by AI model, type, and jailbreak flag'],
      mcp: ['Connections', 'Add filesystem, browser, database, and service tools via MCP'],
      doctor: ['Doctor', 'System dependencies, agent health checks, and profile export/import'],
      security: ['Security & backups', 'Inspect backups and restore any previous state in one click'],
      settings: ['Settings', 'Language, theme, default project folder, and setup wizard'],
    },
    wiz: {
      welcomeTitle: 'Set up your AI tools in a few clicks.',
      welcomeCopy: 'Orbit detects your tools, installs the skill catalog into %APPDATA%\\Orbit, and backs up existing settings before every change.',
      start: 'Start setup',
      skip: 'Go straight to panel',
      stepMktTitle: 'Install the skill catalog locally',
      stepMktCopy: 'Orbit copies the marketplace into %APPDATA%\\Orbit\\marketplace so the app keeps working even if you move the downloaded folder.',
      stepMktReady: 'Catalog is already installed and ready.',
      stepMktStart: 'Start copy',
      stepMktScanning: 'Counting files...',
      stepMktDone: 'Catalog installed to %APPDATA%\\Orbit.',
      stepMktMissing: 'marketplace folder not found beside exe; you can continue directly.',
      stepMktStats: (cf, tf, cmb, tmb, rem, eta) => `${cf} / ${tf} files · ${cmb} / ${tmb} MB · ${rem} MB left${eta > 0 ? ` (~${eta}s)` : ''}`,
      stepAgentsTitle: 'Which tools should we configure?',
      stepAgentsCopy: 'Tools found on your computer are pre-selected below. Toggle any item as needed.',
      foundOnPc: 'Detected on this computer',
      notDetected: 'Not detected',
      noAgents: 'No tools found in standard folders.',
      noAgentsSub: 'You can still pick a target tool from the list below.',
      otherAgents: 'Other supported tools',
      stepPacksTitle: 'What do you work on?',
      stepPacksCopy: 'Selected packs install real skills downloaded directly from upstream repositories.',
      stepReviewTitle: 'Ready to install',
      stepReviewDoneTitle: 'Setup complete.',
      stepReviewCopy: (a, p, s) => `${s} unique skills across ${p} packs will be installed to ${a} tool(s). Existing files are backed up first.`,
      stepDoneCopy: (ok, fail) => `${ok} installation(s) succeeded${fail ? `, ${fail} skipped or failed.` : '. Previous settings were backed up.'}`,
      scopeGlobal: 'Use across all projects',
      scopeGlobalSub: 'Installed in global tool folders automatically.',
      scopeWs: 'Selected project folder only',
      scopeWsSub: 'Active strictly inside the folder you enter.',
      selected: 'Selected',
      pick: 'Select',
      wsPlaceholder: 'Example: C:\\Projects\\MyApp',
      preparing: 'Preparing...',
      installing: 'Installing...',
      installSelected: 'Install selected',
      openPanel: 'Open Orbit panel',
      back: 'Back',
      next: 'Continue',
    },
    home: {
      foundAgents: 'Detected tools',
      installedSkills: (n) => `Installed skills (${n} available)`,
      activeMcp: (n) => `Active connections (${n} available)`,
      yourAgents: 'Detected tools on this computer',
      seeAll: 'See all',
      noLocal: 'No tools detected in standard locations.',
      localCount: (n) => `${n} local skills present`,
      readyToAdd: 'Ready to add skills',
      check: 'Check',
      quickPacks: 'Quick starter packs',
      allPacks: 'All packs',
      skillsUnit: 'skills',
      install: 'Install',
    },
    agents: {
      detected: 'Detected tools',
      others: 'Other supported tools',
      installedSub: 'Installed on this computer and ready',
      missingSub: 'Not detected yet on this computer',
      pathDetails: 'Paths and technical info',
      noPath: 'No path',
      statusTitle: (n) => `${n} status`,
      full: 'Fully supported',
      partial: 'Partial',
      exp: 'Experimental',
    },
    skills: {
      all: 'All',
      search: 'Search skills...',
      allRisk: 'All security levels',
      cleanOnly: 'Clean only',
      lowWarn: 'Low warning',
      medWarn: 'Medium warning',
      allRepos: 'All repositories',
      none: 'No skills matched your search.',
      installed: 'Installed',
      inspectInstall: 'Inspect & install',
      showing: (v, t) => `Showing ${v} of ${t} skills`,
      total: (t) => `${t} skills total`,
      showMore: 'Show more',
      selectTargets: 'Select target tools',
      scopeGlobal: 'Use across all projects',
      scopeWs: 'Selected project folder only',
      wsPath: 'Project folder path',
      remove: 'Remove',
      sourceInfo: 'Source & license',
      content: 'Skill content',
      pickAgentErr: 'Select at least one tool.',
      pickWsErr: 'Enter a project folder path.',
      installedMsg: (n, c) => `Installed ${n} to ${c} tool(s).`,
      removedMsg: (n) => `Removed ${n} (backup saved).`,
    },
    packs: {
      oneClick: 'Install pack',
      installMsg: (n) => `This pack installs ${n} real skills in one step.`,
      installPack: 'Install pack',
      doneMsg: (t, c) => `Installed ${t} to ${c} tool(s).`,
    },
    mcp: {
      search: 'Search connections...',
      target: 'Target',
      added: 'Added',
      check: 'Check',
      add: 'Add',
      addedMsg: (m, a) => `Added ${m} to ${a}.`,
    },
    security: {
      backups: 'Backups',
      blacklist: 'Blacklist (blocked skills)',
      noBlacklist: 'No blacklisted skills.',
      runScan: 'Run security scan',
      noBackups: 'No backups yet. Every install creates a backup automatically.',
      restore: 'Restore',
      recentScans: 'Recent security scans',
      noScans: 'No scans recorded yet.',
      findings: (n) => `${n} findings`,
      scanDone: (l, c) => `Scan finished: ${l} (${c} findings).`,
      restored: 'Backup restored successfully.',
      clean: 'Clean',
      low: 'Low warning',
      medium: 'Review',
      high: 'Caution',
    },
    settings: {
      language: 'Language',
      languageSub: 'Detected automatically from system language on first run.',
      langAuto: 'Auto',
      theme: 'Appearance',
      themeSub: 'Uses OrbitWhite in dark mode and OrbitBlack in light mode.',
      switchLight: 'Switch to light',
      switchDark: 'Switch to dark',
      workspace: 'Default project folder',
      promptsApi: 'Community Prompts API (Cloudflare D1)',
      promptsApiSub: 'Leave blank to use the built-in community server, or enter a custom API URL to override.',
      save: 'Save',
      rerun: 'Run setup wizard again',
      dataDir: 'Local data folder',
      saved: 'Settings saved.',
      uninstallTitle: 'Uninstall Orbit',
      uninstallSub: 'Removes shortcuts. Existing AI tool configurations are preserved.',
      uninstallBtn: 'Uninstall',
      uninstallDrawerTitle: 'Uninstall Orbit',
      uninstallRemoveData: 'Also delete local Orbit data and backups',
      uninstallConfirm: 'Confirm uninstall',
      uninstallDone: 'Shortcuts removed. Closing window.',
    },
    categories: {
      'web-design': 'Web & UI',
      'windows-kernel': 'Windows kernel & drivers',
      'software-engineering': 'Software eng',
      'qa-testing': 'QA & testing',
      'devops-cloud': 'DevOps & cloud',
      'data-ai-ml': 'Data & AI',
      'security-re': 'Security & RE',
      'game-development': 'Game dev',
      '3d-design': '3D design',
      'graphic-brand-design': 'Brand & slides',
      'mobile-development': 'Mobile dev',
      'product-strategy': 'Product & strategy',
      'marketing-growth': 'Marketing & growth',
      'business-legal-compliance': 'Business & legal',
      'docs-writing-office': 'Docs & office',
    },
    packsTr: {},
  },
};

const setupScreen = document.getElementById('setup-screen');
const appShell = document.getElementById('app-shell');
const viewRoot = document.getElementById('view-root');
const pageTitle = document.getElementById('page-title');
const pageSubtitle = document.getElementById('page-subtitle');
const noticeBar = document.getElementById('notice-bar');
const drawerBackdrop = document.getElementById('drawer-backdrop');
const drawerTitle = document.getElementById('drawer-title');
const drawerBody = document.getElementById('drawer-body');
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const barLangBtn = document.getElementById('bar-lang-btn');
const splashScreen = document.getElementById('splash-screen');

let activeView = 'home';
let noticeTimer = null;
let cachedTheme = 'dark';
let cachedLang = 'en';
let cachedWorkspace = '';
let inWizard = false;

function t() {
  return I18N[cachedLang] || I18N.en;
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

function categoryLabel(id) {
  return t().categories[id] || id;
}

function packMeta(col) {
  if (cachedLang === 'tr' && I18N.tr.packsTr[col.id]) {
    const [title, desc] = I18N.tr.packsTr[col.id];
    return { title, desc };
  }
  return { title: col.name, desc: col.description };
}

function syncChromeText() {
  const dict = t();
  document.documentElement.lang = cachedLang;
  barLangBtn.textContent = cachedLang.toUpperCase();
  document.querySelectorAll('#nav-list .nav-item').forEach((btn) => {
    btn.textContent = dict.nav[btn.dataset.view] || btn.dataset.view;
  });
  document.getElementById('open-wizard-btn').textContent = dict.wizardBtn;
  document.getElementById('refresh-btn').textContent = dict.refresh;
  document.getElementById('drawer-close').textContent = dict.close;
  themeToggleBtn.textContent = cachedTheme === 'light' ? dict.darkTheme : dict.lightTheme;
}

function applyTheme(theme) {
  cachedTheme = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', cachedTheme);
  const logoSrc = cachedTheme === 'light' ? '/assets/OrbitBlack.png' : '/assets/OrbitWhite.png';
  document.querySelectorAll('[data-orbit-logo]').forEach((img) => { img.src = logoSrc; });
  const fav = document.getElementById('favicon-link');
  if (fav) fav.href = logoSrc;
  syncChromeText();
  if (typeof window.orbitWinTheme === 'function') {
    window.orbitWinTheme(cachedTheme === 'dark');
  }
}

async function setLanguage(lang) {
  cachedLang = lang === 'tr' ? 'tr' : 'en';
  await api.saveSettings({ lang: cachedLang });
  syncChromeText();
  if (inWizard) {
    launchSetupWizard();
  } else {
    renderView(activeView);
  }
}

function showNotice(text, kind = 'ok') {
  noticeBar.textContent = text;
  noticeBar.className = `notice ${kind}`;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { noticeBar.className = 'notice hidden'; }, 5000);
}

function openDrawer(title, html) {
  drawerTitle.textContent = title;
  drawerBody.innerHTML = html;
  drawerBackdrop.classList.remove('hidden');
}

function closeDrawer() {
  drawerBackdrop.classList.add('hidden');
}

function supportLabel(level) {
  const a = t().agents;
  if (level === 'fully-supported') return `<span class="tag tag-ok">${esc(a.full)}</span>`;
  if (level === 'partially-supported') return `<span class="tag">${esc(a.partial)}</span>`;
  return `<span class="tag tag-warn">${esc(a.exp)}</span>`;
}

function riskLabel(risk) {
  const s = t().security;
  if (risk === 'clean') return `<span class="tag tag-ok">${esc(s.clean)}</span>`;
  if (risk === 'low') return `<span class="tag">${esc(s.low)}</span>`;
  if (risk === 'medium') return `<span class="tag tag-warn">${esc(s.medium)}</span>`;
  return `<span class="tag tag-danger">${esc(s.high)}</span>`;
}

async function detectInitialLanguage(savedLang) {
  if (savedLang === 'tr' || savedLang === 'en') return savedLang;
  if (typeof window.orbitSystemLang === 'function') {
    try {
      const osLang = await window.orbitSystemLang();
      if (osLang === 'tr' || osLang === 'en') return osLang;
    } catch {}
  }
  const nav = String(navigator.language || '').toLowerCase();
  return nav.startsWith('tr') ? 'tr' : 'en';
}

document.getElementById('drawer-close').addEventListener('click', closeDrawer);
drawerBackdrop.addEventListener('click', (e) => { if (e.target === drawerBackdrop) closeDrawer(); });

const dragEl = document.getElementById('window-drag');
dragEl.addEventListener('mousedown', (e) => {
  if (e.button === 0 && typeof window.orbitWinDrag === 'function') {
    window.orbitWinDrag();
  }
});
dragEl.addEventListener('dblclick', () => {
  if (typeof window.orbitWinMax === 'function') window.orbitWinMax();
});
document.getElementById('win-min-btn').addEventListener('click', () => {
  if (typeof window.orbitWinMin === 'function') window.orbitWinMin();
});
document.getElementById('win-max-btn').addEventListener('click', () => {
  if (typeof window.orbitWinMax === 'function') window.orbitWinMax();
});
document.getElementById('win-close-btn').addEventListener('click', () => {
  if (typeof window.orbitWinClose === 'function') window.orbitWinClose();
  else window.close();
});
barLangBtn.addEventListener('click', () => setLanguage(cachedLang === 'tr' ? 'en' : 'tr'));

async function launchSetupWizard() {
  inWizard = true;
  const [agentsRes, colsRes, initInst] = await Promise.all([api.agents(), api.collections(), api.installStatus().catch(() => ({ alreadyInstalled: true, state: 'idle' }))]);
  const detectedAgents = agentsRes.agents.filter((a) => a.detected && (a.capabilities.globalSkills || a.capabilities.workspaceSkills));
  const otherAgents = agentsRes.agents.filter((a) => !a.detected && (a.capabilities.globalSkills || a.capabilities.workspaceSkills));
  const collections = colsRes.collections;

  const state = {
    step: 0,
    mktStatus: initInst,
    mktTimer: null,
    selectedAgents: new Set(detectedAgents.filter((a) => ['antigravity', 'opencode', 'kimi', 'claude'].includes(a.id)).map((a) => a.id)),
    selectedPacks: new Set(['web-designer', 'software-engineer'].filter((id) => collections.some((c) => c.id === id))),
    scope: 'global',
    workspacePath: cachedWorkspace,
    installing: false,
    resultSummary: null,
  };
  if (state.selectedAgents.size === 0 && detectedAgents.length > 0) state.selectedAgents.add(detectedAgents[0].id);

  appShell.classList.add('hidden');
  setupScreen.classList.remove('hidden');

  const logoSrc = () => cachedTheme === 'light' ? '/assets/OrbitBlack.png' : '/assets/OrbitWhite.png';
  const fmtMb = (b) => (Number(b || 0) / 1048576).toFixed(1);

  const pollMarketplace = () => {
    clearInterval(state.mktTimer);
    state.mktTimer = setInterval(async () => {
      try {
        const st = await api.installStatus();
        state.mktStatus = st;
        const bar = document.getElementById('mkt-progress');
        const txt = document.getElementById('mkt-stats');
        const cur = document.getElementById('mkt-current');
        if (bar) bar.style.width = `${st.percent || 0}%`;
        if (txt) {
          txt.textContent = st.state === 'scanning'
            ? t().wiz.stepMktScanning
            : t().wiz.stepMktStats(st.copiedFiles, st.totalFiles, fmtMb(st.copiedBytes), fmtMb(st.totalBytes), fmtMb(st.remainingBytes), st.etaSeconds);
        }
        if (cur) cur.textContent = st.currentFile || '';
        if (st.state === 'done' || st.state === 'error') {
          clearInterval(state.mktTimer);
          draw();
        }
      } catch {
        clearInterval(state.mktTimer);
      }
    }, 250);
  };

  const draw = () => {
    const w = t().wiz;
    const pips = [0, 1, 2, 3, 4].map((idx) => `<span class="step-pip ${state.step >= idx ? 'done' : ''}"></span>`).join('');
    let bodyHtml = '';
    let leftBtn = '';
    let rightBtn = '';

    if (state.step === 0) {
      bodyHtml = `
        <div style="max-width:560px">
          <img src="${logoSrc()}" alt="Orbit" class="setup-hero-mark" data-orbit-logo />
          <h1 class="setup-heading">${esc(w.welcomeTitle)}</h1>
          <p class="setup-copy">${esc(w.welcomeCopy)}</p>
          <button class="btn btn-primary" id="wiz-start">${esc(w.start)}</button>
        </div>
      `;
      leftBtn = `<button class="btn btn-quiet btn-sm" id="wiz-skip">${esc(w.skip)}</button>`;
    } else if (state.step === 1) {
      const st = state.mktStatus || {};
      const busy = st.state === 'scanning' || st.state === 'copying';
      const done = st.alreadyInstalled || st.state === 'done';
      bodyHtml = `
        <h2 class="setup-step-heading">${esc(w.stepMktTitle)}</h2>
        <p class="setup-copy">${esc(w.stepMktCopy)}</p>
        <div class="list-surface" style="padding:18px 20px">
          <div class="mono muted" style="margin-bottom:10px">${esc(st.targetDir || '%APPDATA%\\Orbit\\marketplace')}</div>
          ${done ? `<span class="tag tag-ok">${esc(st.state === 'done' ? w.stepMktDone : w.stepMktReady)}</span>` : busy ? `
            <div class="progress-track"><div class="progress-fill" id="mkt-progress" style="width:${st.percent || 0}%"></div></div>
            <div id="mkt-stats" style="font-size:13px;font-weight:500">${esc(st.state === 'scanning' ? w.stepMktScanning : w.stepMktStats(st.copiedFiles || 0, st.totalFiles || 0, fmtMb(st.copiedBytes), fmtMb(st.totalBytes), fmtMb(st.remainingBytes), st.etaSeconds || 0))}</div>
            <div id="mkt-current" class="mono muted" style="font-size:11.5px;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(st.currentFile || '')}</div>
          ` : st.state === 'error' ? `<span class="tag tag-danger">${esc(st.error || w.stepMktMissing)}</span>` : !st.sourceDir ? `<span class="muted">${esc(w.stepMktMissing)}</span>` : `<button class="btn btn-primary btn-sm" id="mkt-start-btn">${esc(w.stepMktStart)}</button>`}
        </div>
      `;
      leftBtn = `<button class="btn btn-quiet" id="wiz-back" ${busy ? 'disabled' : ''}>${esc(w.back)}</button>`;
      rightBtn = `<button class="btn btn-primary" id="wiz-next" ${busy ? 'disabled' : ''}>${esc(w.next)}</button>`;
    } else if (state.step === 2) {
      bodyHtml = `
        <h2 class="setup-step-heading">${esc(w.stepAgentsTitle)}</h2>
        <p class="setup-copy">${esc(w.stepAgentsCopy)}</p>
        <div class="setup-list">
          ${detectedAgents.length === 0 ? `<div class="setup-row"><div class="setup-row-info"><span class="setup-row-title">${esc(w.noAgents)}</span><span class="setup-row-sub">${esc(w.noAgentsSub)}</span></div></div>` : detectedAgents.map((a) => `
            <label class="setup-row">
              <div class="setup-row-info">
                <span class="setup-row-title">${esc(a.name)}</span>
                <span class="setup-row-sub">${esc(w.foundOnPc)}</span>
              </div>
              <input class="sr-only" type="checkbox" data-wiz-agent="${esc(a.id)}" ${state.selectedAgents.has(a.id) ? 'checked' : ''} />
              <span class="switch" aria-hidden="true"></span>
            </label>
          `).join('')}
        </div>
        ${otherAgents.length ? `
          <details class="details-toggle">
            <summary>${esc(w.otherAgents)} (${otherAgents.length})</summary>
            <div class="setup-list" style="margin-top:10px">
              ${otherAgents.slice(0, 8).map((a) => `
                <label class="setup-row">
                  <div class="setup-row-info">
                    <span class="setup-row-title">${esc(a.name)}</span>
                    <span class="setup-row-sub">${esc(w.notDetected)}</span>
                  </div>
                  <input class="sr-only" type="checkbox" data-wiz-agent="${esc(a.id)}" ${state.selectedAgents.has(a.id) ? 'checked' : ''} />
                  <span class="switch" aria-hidden="true"></span>
                </label>
              `).join('')}
            </div>
          </details>
        ` : ''}
      `;
      leftBtn = `<button class="btn btn-quiet" id="wiz-back">${esc(w.back)}</button>`;
      rightBtn = `<button class="btn btn-primary" id="wiz-next" ${state.selectedAgents.size === 0 ? 'disabled' : ''}>${esc(w.next)}</button>`;
    } else if (state.step === 3) {
      bodyHtml = `
        <h2 class="setup-step-heading">${esc(w.stepPacksTitle)}</h2>
        <p class="setup-copy">${esc(w.stepPacksCopy)}</p>
        <div class="pack-select-grid">
          ${collections.map((c) => {
            const meta = packMeta(c);
            const selected = state.selectedPacks.has(c.id);
            return `
              <button type="button" class="pack-option ${selected ? 'selected' : ''}" data-wiz-pack="${esc(c.id)}">
                <div class="pack-option-head">
                  <span class="pack-option-title">${esc(meta.title)}</span>
                  <span class="pack-option-count">${c.availableSkillCount}</span>
                </div>
                <span class="pack-option-desc">${esc(meta.desc)}</span>
              </button>
            `;
          }).join('')}
        </div>
      `;
      leftBtn = `<button class="btn btn-quiet" id="wiz-back">${esc(w.back)}</button>`;
      rightBtn = `<button class="btn btn-primary" id="wiz-next" ${state.selectedPacks.size === 0 ? 'disabled' : ''}>${esc(w.next)}</button>`;
    } else if (state.step === 4) {
      const selectedCols = collections.filter((c) => state.selectedPacks.has(c.id));
      const uniqueSkills = new Set(selectedCols.flatMap((c) => c.skillIds));
      if (state.resultSummary) {
        bodyHtml = `
          <img src="${logoSrc()}" alt="Orbit" class="setup-hero-mark" data-orbit-logo />
          <h2 class="setup-step-heading">${esc(w.stepReviewDoneTitle)}</h2>
          <p class="setup-copy">${esc(w.stepDoneCopy(state.resultSummary.ok, state.resultSummary.fail))}</p>
          <button class="btn btn-primary" id="wiz-finish">${esc(w.openPanel)}</button>
        `;
      } else {
        bodyHtml = `
          <h2 class="setup-step-heading">${esc(w.stepReviewTitle)}</h2>
          <p class="setup-copy">${esc(w.stepReviewCopy(state.selectedAgents.size, selectedCols.length, uniqueSkills.size))}</p>
          <div class="setup-list" style="margin-bottom:18px">
            <label class="setup-row">
              <div class="setup-row-info">
                <span class="setup-row-title">${esc(w.scopeGlobal)}</span>
                <span class="setup-row-sub">${esc(w.scopeGlobalSub)}</span>
              </div>
              <input class="sr-only" type="radio" name="wiz-scope" value="global" ${state.scope === 'global' ? 'checked' : ''} />
              <span class="tag ${state.scope === 'global' ? 'tag-ok' : ''}">${esc(state.scope === 'global' ? w.selected : w.pick)}</span>
            </label>
            <label class="setup-row">
              <div class="setup-row-info">
                <span class="setup-row-title">${esc(w.scopeWs)}</span>
                <span class="setup-row-sub">${esc(w.scopeWsSub)}</span>
              </div>
              <input class="sr-only" type="radio" name="wiz-scope" value="workspace" ${state.scope === 'workspace' ? 'checked' : ''} />
              <span class="tag ${state.scope === 'workspace' ? 'tag-ok' : ''}">${esc(state.scope === 'workspace' ? w.selected : w.pick)}</span>
            </label>
          </div>
          ${state.scope === 'workspace' ? `<input id="wiz-ws-input" class="input" style="width:100%;margin-bottom:12px" placeholder="${esc(w.wsPlaceholder)}" value="${esc(state.workspacePath)}" />` : ''}
          ${state.installing ? `<div class="progress-track"><div class="progress-fill" id="wiz-progress"></div></div><p id="wiz-progress-text" class="muted">${esc(w.preparing)}</p>` : ''}
        `;
        leftBtn = `<button class="btn btn-quiet" id="wiz-back" ${state.installing ? 'disabled' : ''}>${esc(w.back)}</button>`;
        rightBtn = `<button class="btn btn-primary" id="wiz-install" ${state.installing ? 'disabled' : ''}>${esc(state.installing ? w.installing : w.installSelected)}</button>`;
      }
    }

    setupScreen.innerHTML = `
      <header class="setup-top">
        <div class="setup-brand">
          <img src="${logoSrc()}" alt="Orbit" data-orbit-logo />
          <span>Orbit</span>
        </div>
        <div class="setup-steps-indicator">
          ${pips}
          <button class="btn btn-quiet btn-sm" id="wiz-theme-btn" style="margin-left:10px">${esc(cachedTheme === 'light' ? t().darkShort : t().lightShort)}</button>
        </div>
      </header>
      <div class="setup-stage">${bodyHtml}</div>
      <footer class="setup-footer"><div>${leftBtn}</div><div>${rightBtn}</div></footer>
    `;

    document.getElementById('wiz-theme-btn')?.addEventListener('click', async () => {
      const next = cachedTheme === 'light' ? 'dark' : 'light';
      applyTheme(next);
      await api.saveSettings({ theme: next });
      draw();
    });
    document.getElementById('wiz-start')?.addEventListener('click', () => { state.step = 1; draw(); });
    document.getElementById('wiz-skip')?.addEventListener('click', async () => {
      await api.saveSettings({ setupCompleted: true });
      inWizard = false;
      setupScreen.classList.add('hidden');
      appShell.classList.remove('hidden');
      renderView('home');
    });
    document.getElementById('wiz-back')?.addEventListener('click', () => { clearInterval(state.mktTimer); state.step = Math.max(0, state.step - 1); draw(); });
    document.getElementById('wiz-next')?.addEventListener('click', () => { clearInterval(state.mktTimer); state.step = Math.min(4, state.step + 1); draw(); });
    document.getElementById('mkt-start-btn')?.addEventListener('click', async () => {
      state.mktStatus = await api.startMarketplaceInstall();
      draw();
      pollMarketplace();
    });
    setupScreen.querySelectorAll('[data-wiz-agent]').forEach((input) => {
      input.addEventListener('change', () => {
        if (input.checked) state.selectedAgents.add(input.dataset.wizAgent);
        else state.selectedAgents.delete(input.dataset.wizAgent);
        const nb = document.getElementById('wiz-next');
        if (nb) nb.disabled = state.selectedAgents.size === 0;
      });
    });
    setupScreen.querySelectorAll('[data-wiz-pack]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.wizPack;
        if (state.selectedPacks.has(id)) {
          state.selectedPacks.delete(id);
          btn.classList.remove('selected');
        } else {
          state.selectedPacks.add(id);
          btn.classList.add('selected');
        }
        const nb = document.getElementById('wiz-next');
        if (nb) nb.disabled = state.selectedPacks.size === 0;
      });
    });
    setupScreen.querySelectorAll('input[name="wiz-scope"]').forEach((r) => {
      r.addEventListener('change', () => { state.scope = r.value; draw(); });
    });
    document.getElementById('wiz-ws-input')?.addEventListener('input', (e) => { state.workspacePath = e.target.value.trim(); });
    document.getElementById('wiz-install')?.addEventListener('click', async () => {
      if (state.scope === 'workspace' && !state.workspacePath) return;
      state.installing = true;
      draw();
      const agentIds = Array.from(state.selectedAgents);
      const selectedCols = collections.filter((c) => state.selectedPacks.has(c.id));
      const uniqueSkillIds = Array.from(new Set(selectedCols.flatMap((c) => c.skillIds || [])));
      let ok = 0;
      let fail = 0;
      const bar = document.getElementById('wiz-progress');
      const txt = document.getElementById('wiz-progress-text');
      let nextIdx = 0;
      let doneCount = 0;
      const workerCount = Math.min(4, uniqueSkillIds.length);
      const runWorker = async () => {
        while (nextIdx < uniqueSkillIds.length) {
          const i = nextIdx;
          nextIdx += 1;
          const skillId = uniqueSkillIds[i];
          if (txt) txt.textContent = `${skillId} (${doneCount + 1} / ${uniqueSkillIds.length})`;
          try {
            const res = await api.installSkill({ skillId, agentIds, scope: state.scope, workspacePath: state.scope === 'workspace' ? state.workspacePath : null });
            for (const item of res.results || []) {
              if (item.ok) ok += 1;
              else fail += 1;
            }
          } catch {
            fail += 1;
          }
          doneCount += 1;
          if (bar) bar.style.width = `${Math.round((doneCount / Math.max(uniqueSkillIds.length, 1)) * 100)}%`;
          if (txt) txt.textContent = `${skillId} (${doneCount} / ${uniqueSkillIds.length})`;
        }
      };
      await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
      if (bar) bar.style.width = '100%';
      await api.saveSettings({ setupCompleted: true, defaultWorkspace: state.workspacePath });
      state.installing = false;
      state.resultSummary = { ok, fail };
      draw();
    });
    document.getElementById('wiz-finish')?.addEventListener('click', () => {
      inWizard = false;
      setupScreen.classList.add('hidden');
      appShell.classList.remove('hidden');
      renderView('home');
    });
  };
  draw();
}

async function renderView(view) {
  activeView = view;
  const [title, subtitle] = t().headers[view] || ['Orbit', ''];
  pageTitle.textContent = title;
  pageSubtitle.textContent = subtitle;
  document.querySelectorAll('.nav-item').forEach((btn) => btn.classList.toggle('active', btn.dataset.view === view));
  viewRoot.innerHTML = `<p class="muted">${esc(t().loading)}</p>`;
  viewRoot.style.animation = 'none';
  void viewRoot.offsetWidth;
  viewRoot.style.animation = '';

  try {
    if (view === 'home') await renderHome();
    else if (view === 'agents') await renderAgents();
    else if (view === 'skills') await renderSkills();
    else if (view === 'packs') await renderPacks();
    else if (view === 'plugins') await renderPlugins();
    else if (view === 'appstore') await renderAppStore();
    else if (view === 'prompts') await renderPrompts();
    else if (view === 'mcp') await renderMcp();
    else if (view === 'doctor') await renderDoctor();
    else if (view === 'security') await renderSecurity();
    else if (view === 'settings') await renderSettings();
  } catch (err) {
    viewRoot.innerHTML = `<div class="list-surface"><div class="list-row"><span style="color:var(--danger)">${esc(t().loadError)}: ${esc(err.message)}</span></div></div>`;
  }
}

async function renderHome() {
  const h = t().home;
  const [overview, colsRes] = await Promise.all([api.overview(), api.collections()]);
  const detectedAgents = overview.agents.list.filter((a) => a.detected);
  const quickPacks = colsRes.collections.slice(0, 4);

  viewRoot.innerHTML = `
    <div class="home-summary">
      <div class="summary-cell"><div class="summary-number">${overview.agents.detected}</div><div class="summary-label">${esc(h.foundAgents)}</div></div>
      <div class="summary-cell"><div class="summary-number">${overview.skills.installed}</div><div class="summary-label">${esc(h.installedSkills(overview.skills.total))}</div></div>
      <div class="summary-cell"><div class="summary-number">${overview.mcp.configured}</div><div class="summary-label">${esc(h.activeMcp(overview.mcp.total))}</div></div>
    </div>
    <div class="section-block">
      <div class="section-head"><h2 class="section-title">${esc(h.yourAgents)}</h2><button class="btn btn-secondary btn-sm" id="home-to-agents">${esc(h.seeAll)}</button></div>
      <div class="list-surface">
        ${detectedAgents.length === 0 ? `<div class="list-row"><span class="muted">${esc(h.noLocal)}</span></div>` : detectedAgents.map((a) => `
          <div class="list-row">
            <div class="list-row-main">
              <div class="list-row-title">${esc(a.name)}</div>
              <div class="list-row-desc">${esc(a.installedSkillsCount ? h.localCount(a.installedSkillsCount) : h.readyToAdd)}</div>
            </div>
            <div class="list-row-actions">
              ${supportLabel(a.supportLevel)}
              <button class="btn btn-secondary btn-sm" data-home-check="${esc(a.id)}">${esc(h.check)}</button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
    <div class="section-block">
      <div class="section-head"><h2 class="section-title">${esc(h.quickPacks)}</h2><button class="btn btn-secondary btn-sm" id="home-to-packs">${esc(h.allPacks)}</button></div>
      <div class="list-surface">
        ${quickPacks.map((c) => {
          const meta = packMeta(c);
          return `
            <div class="list-row">
              <div class="list-row-main"><div class="list-row-title">${esc(meta.title)}</div><div class="list-row-desc">${esc(meta.desc)}</div></div>
              <div class="list-row-actions"><span class="tag">${c.availableSkillCount} ${esc(h.skillsUnit)}</span><button class="btn btn-primary btn-sm" data-home-pack="${esc(c.id)}">${esc(h.install)}</button></div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  document.getElementById('home-to-agents').addEventListener('click', () => renderView('agents'));
  document.getElementById('home-to-packs').addEventListener('click', () => renderView('packs'));
  viewRoot.querySelectorAll('[data-home-check]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const res = await api.agentCheck(btn.dataset.homeCheck, null);
      openDrawer(t().agents.statusTitle(res.name), `<pre class="doc-preview">${esc(JSON.stringify(res.health.checks, null, 2))}</pre>`);
    });
  });
  viewRoot.querySelectorAll('[data-home-pack]').forEach((btn) => btn.addEventListener('click', () => openPackInstallDrawer(btn.dataset.homePack)));
}

async function renderAgents() {
  const dict = t().agents;
  const { agents } = await api.agents();
  const detected = agents.filter((a) => a.detected);
  const others = agents.filter((a) => !a.detected);
  const rowHtml = (a) => `
    <div class="list-row">
      <div class="list-row-main">
        <div class="list-row-title">${esc(a.name)}</div>
        <div class="list-row-desc">${esc(a.detected ? dict.installedSub : dict.missingSub)}</div>
        <details class="details-toggle"><summary>${esc(dict.pathDetails)}</summary><p class="mono muted" style="margin:6px 0 0">${esc(a.paths?.globalSkillsDir || a.paths?.workspaceSkillsRel || dict.noPath)}</p></details>
      </div>
      <div class="list-row-actions">${supportLabel(a.supportLevel)}<button class="btn btn-secondary btn-sm" data-check-agent="${esc(a.id)}">${esc(t().home.check)}</button></div>
    </div>
  `;
  viewRoot.innerHTML = `
    <div class="section-block"><div class="section-head"><h2 class="section-title">${esc(dict.detected)} (${detected.length})</h2></div><div class="list-surface">${detected.map(rowHtml).join('')}</div></div>
    <div class="section-block"><details class="details-toggle"><summary>${esc(dict.others)} (${others.length})</summary><div class="list-surface" style="margin-top:12px">${others.map(rowHtml).join('')}</div></details></div>
  `;
  viewRoot.querySelectorAll('[data-check-agent]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const res = await api.agentCheck(btn.dataset.checkAgent, null);
      openDrawer(dict.statusTitle(res.name), `<pre class="doc-preview">${esc(JSON.stringify(res, null, 2))}</pre>`);
    });
  });
}

async function openSkillDrawer(skillId) {
  const s = t().skills;
  const [skill, agentsRes] = await Promise.all([api.skillDetail(skillId), api.agents()]);
  const targets = agentsRes.agents.filter((a) => a.detected && (a.capabilities.globalSkills || a.capabilities.workspaceSkills));
  const fallbackTargets = targets.length ? targets : agentsRes.agents.filter((a) => ['antigravity', 'opencode', 'kimi', 'claude'].includes(a.id));

  openDrawer(skill.name, `
    <p class="muted" style="margin-top:0">${esc(skill.description)}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px">
      <span class="tag">${esc(categoryLabel(skill.category))}</span>
      ${riskLabel(skill.securityStatus)}
      <span class="tag">${esc(skill.license)}</span>
    </div>
    <div class="list-surface" style="padding:16px;margin-bottom:18px">
      <div style="font-weight:600;margin-bottom:8px">${esc(s.selectTargets)}</div>
      <div class="check-grid">
        ${fallbackTargets.map((a, idx) => `<label class="check-item"><input type="checkbox" value="${esc(a.id)}" ${idx === 0 || a.id === 'antigravity' ? 'checked' : ''} /><span>${esc(a.name)}</span></label>`).join('')}
      </div>
      <div class="toolbar" style="margin-bottom:10px">
        <select id="drawer-scope" class="select"><option value="global">${esc(s.scopeGlobal)}</option><option value="workspace">${esc(s.scopeWs)}</option></select>
        <input id="drawer-ws" class="input input-grow hidden" placeholder="${esc(s.wsPath)}" value="${esc(cachedWorkspace)}" />
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn btn-primary btn-sm" id="drawer-install-btn">${esc(t().home.install)}</button>
        ${skill.installations?.some((x) => x.status === 'installed') ? `<button class="btn btn-danger btn-sm" id="drawer-remove-btn">${esc(s.remove)}</button>` : ''}
      </div>
    </div>
    <details class="details-toggle" style="margin-bottom:14px">
      <summary>${esc(s.sourceInfo)}</summary>
      <p class="mono muted" style="margin:6px 0 0">${esc(skill.sourceRepository)}</p>
      <p class="mono muted" style="margin:4px 0 0">${esc(skill.manifest?.source_path || '')} (${esc(String(skill.sourceCommit || '').slice(0, 10))})</p>
    </details>
    <div style="font-weight:600;margin-bottom:8px">${esc(s.content)}</div>
    <pre class="doc-preview">${esc(skill.skillMd)}</pre>
  `);

  const scopeSel = document.getElementById('drawer-scope');
  const wsInput = document.getElementById('drawer-ws');
  scopeSel.addEventListener('change', () => wsInput.classList.toggle('hidden', scopeSel.value !== 'workspace'));

  document.getElementById('drawer-install-btn').addEventListener('click', async () => {
    const agentIds = Array.from(drawerBody.querySelectorAll('input[type="checkbox"]:checked')).map((c) => c.value);
    if (agentIds.length === 0) return showNotice(s.pickAgentErr, 'error');
    const scope = scopeSel.value;
    const workspacePath = scope === 'workspace' ? wsInput.value.trim() : null;
    if (scope === 'workspace' && !workspacePath) return showNotice(s.pickWsErr, 'error');
    const res = await api.installSkill({ skillId: skill.id, agentIds, scope, workspacePath });
    const okCount = res.results.filter((r) => r.ok).length;
    showNotice(s.installedMsg(skill.name, okCount), okCount ? 'ok' : 'error');
    closeDrawer();
    if (activeView === 'skills') renderSkills();
  });

  document.getElementById('drawer-remove-btn')?.addEventListener('click', async () => {
    for (const inst of skill.installations.filter((x) => x.status === 'installed')) {
      await api.removeSkill({ skillId: skill.id, agentId: inst.agent_id, scope: inst.scope, workspacePath: inst.workspace_path || null });
    }
    showNotice(s.removedMsg(skill.name), 'ok');
    closeDrawer();
    if (activeView === 'skills') renderSkills();
  });
}

async function renderSkills() {
  const dict = t().skills;
  const initial = await api.skills();
  const facets = initial.facets || { total: initial.skills.length, categories: [], repositories: [] };
  let activeCategory = '';
  let limit = 30;

  viewRoot.innerHTML = `
    <div class="filter-strip" id="cat-strip">
      <button class="filter-btn active" data-cat="">${esc(dict.all)}<span class="filter-count">${facets.total}</span></button>
      ${facets.categories.map((c) => `<button class="filter-btn" data-cat="${esc(c.id)}">${esc(categoryLabel(c.id))}<span class="filter-count">${c.count}</span></button>`).join('')}
    </div>
    <div class="toolbar">
      <input id="skill-q" class="input input-grow" placeholder="${esc(dict.search)}" />
      <select id="skill-risk" class="select">
        <option value="">${esc(dict.allRisk)}</option>
        <option value="clean">${esc(dict.cleanOnly)}</option>
        <option value="low">${esc(dict.lowWarn)}</option>
        <option value="medium">${esc(dict.medWarn)}</option>
      </select>
      <select id="skill-repo" class="select">
        <option value="">${esc(dict.allRepos)}</option>
        ${facets.repositories.map((r) => `<option value="${esc(r.id)}">${esc(r.id)} (${r.count})</option>`).join('')}
      </select>
    </div>
    <div class="list-surface" id="skills-list"></div>
    <div class="pager" id="skills-pager"></div>
  `;

  let listData = initial.skills;
  const paint = () => {
    const listEl = document.getElementById('skills-list');
    const pagerEl = document.getElementById('skills-pager');
    if (listData.length === 0) {
      listEl.innerHTML = `<div class="list-row"><span class="muted">${esc(dict.none)}</span></div>`;
      pagerEl.innerHTML = '';
      return;
    }
    const visible = listData.slice(0, limit);
    listEl.innerHTML = visible.map((s) => `
      <div class="list-row">
        <div class="list-row-main"><div class="list-row-title">${esc(s.name)}</div><div class="list-row-desc">${esc(String(s.description || '').slice(0, 170))}</div></div>
        <div class="list-row-actions">
          ${s.installed ? `<span class="tag tag-ok">${esc(dict.installed)}</span>` : `<span class="tag">${esc(categoryLabel(s.category))}</span>`}
          ${riskLabel(s.securityStatus)}
          <button class="btn btn-secondary btn-sm" data-open-skill="${esc(s.id)}">${esc(dict.inspectInstall)}</button>
        </div>
      </div>
    `).join('');
    listEl.querySelectorAll('[data-open-skill]').forEach((btn) => btn.addEventListener('click', () => openSkillDrawer(btn.dataset.openSkill)));
    if (listData.length > limit) {
      pagerEl.innerHTML = `<span>${esc(dict.showing(visible.length, listData.length))}</span><button class="btn btn-secondary btn-sm" id="more-skills-btn">${esc(dict.showMore)}</button>`;
      document.getElementById('more-skills-btn').addEventListener('click', () => { limit += 30; paint(); });
    } else {
      pagerEl.innerHTML = `<span>${esc(dict.total(listData.length))}</span>`;
    }
  };
  const refresh = async () => {
    limit = 30;
    const res = await api.skills({ category: activeCategory, q: document.getElementById('skill-q').value.trim(), risk: document.getElementById('skill-risk').value, repo: document.getElementById('skill-repo').value });
    listData = res.skills;
    paint();
  };
  document.getElementById('cat-strip').addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-btn');
    if (!btn) return;
    activeCategory = btn.dataset.cat;
    document.querySelectorAll('#cat-strip .filter-btn').forEach((b) => b.classList.toggle('active', b === btn));
    refresh();
  });
  document.getElementById('skill-q').addEventListener('input', refresh);
  document.getElementById('skill-risk').addEventListener('change', refresh);
  document.getElementById('skill-repo').addEventListener('change', refresh);
  paint();
}

async function openPackInstallDrawer(collectionId) {
  const p = t().packs;
  const [colsRes, agentsRes] = await Promise.all([api.collections(), api.agents()]);
  const col = colsRes.collections.find((c) => c.id === collectionId);
  if (!col) return;
  const meta = packMeta(col);
  const targets = agentsRes.agents.filter((a) => a.detected && (a.capabilities.globalSkills || a.capabilities.workspaceSkills));

  openDrawer(meta.title, `
    <p class="muted" style="margin-top:0">${esc(meta.desc)}</p>
    <p style="font-size:13px">${esc(p.installMsg(col.availableSkillCount))}</p>
    <div class="check-grid">
      ${targets.map((a, idx) => `<label class="check-item"><input type="checkbox" value="${esc(a.id)}" ${idx === 0 || a.id === 'antigravity' ? 'checked' : ''} /><span>${esc(a.name)}</span></label>`).join('')}
    </div>
    <button class="btn btn-primary" id="pack-confirm-btn">${esc(p.installPack)}</button>
  `);
  document.getElementById('pack-confirm-btn').addEventListener('click', async () => {
    const agentIds = Array.from(drawerBody.querySelectorAll('input[type="checkbox"]:checked')).map((i) => i.value);
    if (agentIds.length === 0) return showNotice(t().skills.pickAgentErr, 'error');
    const btn = document.getElementById('pack-confirm-btn');
    btn.disabled = true;
    btn.textContent = t().wiz.installing;
    const skillIds = Array.from(new Set(col.skillIds || []));
    let done = 0;
    let ok = 0;
    let fail = 0;
    const job = showBgJob(meta.title);
    job.update(0, skillIds.length, '');
    await runParallelJobs(skillIds, 4, async (sid) => {
      try {
        const res = await api.installSkill({ skillId: sid, agentIds, scope: 'global' });
        for (const it of res.results || []) { if (it.ok) ok += 1; else fail += 1; }
      } catch { fail += 1; }
      done += 1;
      job.update(done, skillIds.length, sid);
    });
    const summary = p.doneMsg(meta.title, agentIds.length);
    job.finish(`${summary} (${ok} ok${fail ? `, ${fail} err` : ''})`);
    showNotice(summary, 'ok');
    renderView(activeView);
  });
}

function showBgJob(title) {
  let dock = document.getElementById('bg-job-dock');
  if (!dock) {
    dock = document.createElement('div');
    dock.id = 'bg-job-dock';
    dock.className = 'bg-job-dock';
    dock.innerHTML = `
      <div class="bg-job-head"><span id="bg-job-title"></span><span id="bg-job-pct" class="mono muted">0%</span></div>
      <div class="progress-track"><div id="bg-job-bar" class="progress-fill" style="width:0%"></div></div>
      <div id="bg-job-sub" class="bg-job-sub mono"></div>
    `;
    document.body.appendChild(dock);
    requestAnimationFrame(() => dock.classList.add('is-open'));
  }
  document.getElementById('bg-job-title').textContent = title;
  document.getElementById('bg-job-pct').textContent = '0%';
  document.getElementById('bg-job-bar').style.width = '0%';
  document.getElementById('bg-job-sub').textContent = '';
  return {
    update(done, total, label) {
      const pct = total > 0 ? Math.round((done / total) * 100) : 100;
      const bar = document.getElementById('bg-job-bar');
      const pctEl = document.getElementById('bg-job-pct');
      const subEl = document.getElementById('bg-job-sub');
      if (bar) bar.style.width = `${pct}%`;
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (subEl) subEl.textContent = `${done} / ${total} · ${label || ''}`;
    },
    finish(msg) {
      const bar = document.getElementById('bg-job-bar');
      const pctEl = document.getElementById('bg-job-pct');
      const subEl = document.getElementById('bg-job-sub');
      if (bar) bar.style.width = '100%';
      if (pctEl) pctEl.textContent = '100%';
      if (subEl) subEl.textContent = msg || '';
      setTimeout(() => {
        const d = document.getElementById('bg-job-dock');
        if (d) { d.classList.remove('is-open'); setTimeout(() => d.remove(), 340); }
      }, 2800);
    },
  };
}

async function runParallelJobs(items, concurrency, fn) {
  let nextIdx = 0;
  let done = 0;
  const workers = Math.min(Math.max(concurrency, 1), items.length || 1);
  await Promise.all(Array.from({ length: workers }, async () => {
    while (nextIdx < items.length) {
      const i = nextIdx;
      nextIdx += 1;
      await fn(items[i], i, () => done);
      done += 1;
    }
  }));
}

async function renderPacks() {
  const { collections } = await api.collections();
  viewRoot.innerHTML = `
    <div class="pack-select-grid">
      ${collections.map((c) => {
        const meta = packMeta(c);
        return `
          <div class="pack-option" style="cursor:default">
            <div class="pack-option-head"><span class="pack-option-title">${esc(meta.title)}</span><span class="pack-option-count">${c.availableSkillCount}</span></div>
            <span class="pack-option-desc" style="flex:1">${esc(meta.desc)}</span>
            <div style="padding-top:10px"><button class="btn btn-primary btn-sm" data-pack-id="${esc(c.id)}">${esc(t().packs.oneClick)}</button></div>
          </div>
        `;
      }).join('')}
    </div>
  `;
  viewRoot.querySelectorAll('[data-pack-id]').forEach((btn) => btn.addEventListener('click', () => openPackInstallDrawer(btn.dataset.packId)));
}

async function renderMcp() {
  const mDict = t().mcp;
  const [{ servers }, { agents }] = await Promise.all([api.mcp(), api.agents()]);
  const mcpAgents = agents.filter((a) => a.capabilities.mcp);

  viewRoot.innerHTML = `
    <div class="toolbar">
      <input id="mcp-q" class="input input-grow" placeholder="${esc(mDict.search)}" />
      <select id="mcp-target" class="select">${mcpAgents.map((a) => `<option value="${esc(a.id)}">${esc(mDict.target)}: ${esc(a.name)}</option>`).join('')}</select>
    </div>
    <div class="list-surface" id="mcp-list"></div>
  `;
  const paint = (list) => {
    const el = document.getElementById('mcp-list');
    el.innerHTML = list.map((m) => `
      <div class="list-row">
        <div class="list-row-main"><div class="list-row-title">${esc(m.name)}</div><div class="list-row-desc">${esc(m.description)}</div></div>
        <div class="list-row-actions">
          ${m.installed ? `<span class="tag tag-ok">${esc(mDict.added)}</span>` : ''}
          <button class="btn btn-quiet btn-sm" data-mcp-health="${esc(m.id)}">${esc(mDict.check)}</button>
          <button class="btn btn-primary btn-sm" data-mcp-add="${esc(m.id)}">${esc(mDict.add)}</button>
        </div>
      </div>
    `).join('');
    el.querySelectorAll('[data-mcp-health]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await api.mcpHealth(btn.dataset.mcpHealth);
        openDrawer(btn.dataset.mcpHealth, `<pre class="doc-preview">${esc(JSON.stringify(res.checks, null, 2))}</pre>`);
      });
    });
    el.querySelectorAll('[data-mcp-add]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const agentId = document.getElementById('mcp-target').value;
        try {
          await api.installMcp({ mcpId: btn.dataset.mcpAdd, agentId, scope: 'global' });
          showNotice(mDict.addedMsg(btn.dataset.mcpAdd, agentId), 'ok');
          renderMcp();
        } catch (e) {
          showNotice(e.message, 'error');
        }
      });
    });
  };
  paint(servers);
  document.getElementById('mcp-q').addEventListener('input', async (e) => {
    const res = await api.mcp({ q: e.target.value.trim() });
    paint(res.servers);
  });
}

async function renderPlugins() {
  const isTr = cachedLang === 'tr';
  const labels = isTr ? {
    searchPh: 'Plugin ara (freeslop, apple, ghidra, mcp, windbg...)',
    allCats: 'Tüm kategoriler',
    install: 'Kur',
    remove: 'Kaldır',
    installed: 'Kurulu',
    all: 'Tümü',
    onlyInstalled: 'Kurulu olanlar',
    doneInstall: (n) => `${n} plugini kuruldu.`,
    doneRemove: (n) => `${n} plugini kaldırıldı.`,
    showing: (n, t, inst) => `${n} / ${t} plugin gösteriliyor · ${inst} kurulu`,
    empty: 'Eşleşen plugin bulunamadı.',
    updCheck: 'Güncelleme kontrol et',
    updAvail: (v) => `Yeni katalog sürümü hazır: v${v}`,
    updApply: 'Şimdi güncelle',
    updOk: 'Katalog güncel.',
    updStarted: 'Güncelleme arka planda indiriliyor...',
  } : {
    searchPh: 'Search plugins (freeslop, apple, ghidra, mcp, windbg...)',
    allCats: 'All categories',
    install: 'Install',
    remove: 'Remove',
    installed: 'Installed',
    all: 'All',
    onlyInstalled: 'Installed',
    doneInstall: (n) => `${n} plugin installed.`,
    doneRemove: (n) => `${n} plugin removed.`,
    showing: (n, t, inst) => `Showing ${n} / ${t} plugins · ${inst} installed`,
    empty: 'No matching plugins found.',
    updCheck: 'Check updates',
    updAvail: (v) => `New catalog version available: v${v}`,
    updApply: 'Update now',
    updOk: 'Catalog is up to date.',
    updStarted: 'Update downloading in background...',
  };

  let curQ = '';
  let curCat = '';
  let onlyInst = false;
  const initial = await api.plugins({});

  viewRoot.innerHTML = `
    <div id="pl-upd-slot"></div>
    <div class="pl-toolbar">
      <input id="pl-search" class="input pl-search" placeholder="${esc(labels.searchPh)}" />
      <select id="pl-cat" class="input pl-select">
        <option value="">${esc(labels.allCats)} (${initial.total})</option>
        ${(initial.categories || []).map((c) => `<option value="${esc(c.id)}">${esc(c.id)} (${c.count})</option>`).join('')}
      </select>
      <div class="pl-seg">
        <button type="button" class="pl-seg-btn active" id="pl-seg-all">${esc(labels.all)}</button>
        <button type="button" class="pl-seg-btn" id="pl-seg-inst">${esc(labels.onlyInstalled)}</button>
      </div>
      <button type="button" class="btn btn-quiet btn-sm" id="pl-upd-btn">${esc(labels.updCheck)}</button>
    </div>
    <div class="pl-meta">
      <span id="pl-count"></span>
      <span class="mono">${esc(initial.installDir || '')}</span>
    </div>
    <div id="pl-grid" class="pl-grid"></div>
  `;

  const paint = (list, total) => {
    const grid = document.getElementById('pl-grid');
    const countEl = document.getElementById('pl-count');
    if (!grid) return;
    const filtered = onlyInst ? list.filter((p) => p.installed) : list;
    const instCount = list.filter((p) => p.installed).length;
    if (countEl) countEl.textContent = labels.showing(filtered.length, total, instCount);
    if (!filtered.length) {
      grid.innerHTML = `<div class="muted">${esc(labels.empty)}</div>`;
      return;
    }
    grid.innerHTML = filtered.map((p) => `
      <article class="pl-card ${p.installed ? 'is-installed' : ''}" data-pl-card="${esc(p.id)}">
        <div class="pl-card-head">
          <div class="pl-title" data-pl-prev="${esc(p.id)}" style="cursor:pointer">${esc(p.name)}</div>
          <span class="pl-author mono">${esc(p.author || 'Papiniz')}</span>
        </div>
        <div class="pl-cat">${esc(p.category || 'general')}</div>
        <p class="pl-desc">${esc(p.description)}</p>
        <div class="pl-chips">
          ${(p.skills || []).slice(0, 3).map((s) => `<span class="pl-chip">/${esc(s)}</span>`).join('')}
          ${(p.skills || []).length > 3 ? `<span class="pl-chip">+${p.skills.length - 3}</span>` : ''}
        </div>
        <div class="pl-foot">
          ${p.installed ? `<span class="pl-status-ok">${esc(labels.installed)}</span>` : `<span class="muted mono" style="font-size:11px">v${esc(p.version || '1.0.0')}</span>`}
          ${p.installed
            ? `<button type="button" class="btn btn-quiet btn-sm" data-pl-rm="${esc(p.id)}">${esc(labels.remove)}</button>`
            : `<button type="button" class="btn btn-primary btn-sm" data-pl-in="${esc(p.id)}">${esc(labels.install)}</button>`}
        </div>
      </article>
    `).join('');

    grid.querySelectorAll('[data-pl-prev]').forEach((el) => {
      el.addEventListener('click', async () => {
        try {
          const d = await api.pluginDetail(el.dataset.plPrev);
          openDrawer(d.plugin?.name || el.dataset.plPrev, `
            <div class="muted mono" style="font-size:11.5px;margin-bottom:10px">${esc(d.plugin?.author || '')} · v${esc(d.plugin?.version || '1.0.0')} · ${esc(d.plugin?.category || '')}</div>
            <pre class="doc-preview selectable">${esc(d.previewMd || d.pluginJson || '')}</pre>
          `);
        } catch (e) {
          showNotice(e.message, 'error');
        }
      });
    });

    grid.querySelectorAll('[data-pl-in]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-pl-in');
        btn.disabled = true;
        const job = showBgJob(id);
        job.update(0, 1, isTr ? 'kuruluyor...' : 'installing...');
        try {
          await api.installPlugin(id);
          job.finish(labels.doneInstall(id));
          showNotice(labels.doneInstall(id), 'ok');
          await reload();
        } catch (e) {
          job.finish(e.message);
          showNotice(e.message, 'error');
          btn.disabled = false;
        }
      });
    });
    grid.querySelectorAll('[data-pl-rm]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-pl-rm');
        btn.disabled = true;
        try {
          await api.removePlugin(id);
          showNotice(labels.doneRemove(id), 'ok');
          await reload();
        } catch (e) {
          showNotice(e.message, 'error');
          btn.disabled = false;
        }
      });
    });
  };

  const reload = async () => {
    const res = await api.plugins({ q: curQ, category: curCat });
    paint(res.plugins || [], res.total || 0);
  };

  paint(initial.plugins || [], initial.total || 0);
  document.getElementById('pl-search').addEventListener('input', (e) => { curQ = e.target.value.trim(); reload(); });
  document.getElementById('pl-cat').addEventListener('change', (e) => { curCat = e.target.value; reload(); });
  document.getElementById('pl-seg-all').addEventListener('click', (e) => {
    onlyInst = false;
    e.currentTarget.classList.add('active');
    document.getElementById('pl-seg-inst').classList.remove('active');
    reload();
  });
  document.getElementById('pl-seg-inst').addEventListener('click', (e) => {
    onlyInst = true;
    e.currentTarget.classList.add('active');
    document.getElementById('pl-seg-all').classList.remove('active');
    reload();
  });
  document.getElementById('pl-upd-btn').addEventListener('click', async () => {
    try {
      const u = await api.checkUpdates();
      if (u.marketplaceUpdateAvailable || u.appUpdateAvailable) {
        showUpdatePopup(u);
      } else {
        showNotice(labels.updOk, 'ok');
      }
    } catch (e) {
      showNotice(e.message, 'error');
    }
  });
}

async function renderAppStore() {
  const isTr = cachedLang === 'tr';
  const labels = isTr ? {
    searchPh: 'Uygulama ara (ghidra, die, x64dbg, wireshark, vscode...)',
    allCats: 'Tüm kategoriler',
    all: 'Tümü',
    favs: 'Favoriler',
    open: 'Resmi İndir',
    wg: 'winget Kur',
    req: 'Gereksinim',
    showing: (m, t) => `${m} / ${t} uygulama · resmi kaynaklardan indirilir`,
    empty: 'Eşleşen uygulama bulunamadı.',
    started: (n) => `${n} için winget kurulumu başlatıldı.`,
  } : {
    searchPh: 'Search apps (ghidra, die, x64dbg, wireshark, vscode...)',
    allCats: 'All categories',
    all: 'All',
    favs: 'Favorites',
    open: 'Official Download',
    wg: 'Install (winget)',
    req: 'Requirements',
    showing: (m, t) => `${m} / ${t} apps · fetched directly from official sources`,
    empty: 'No matching apps found.',
    started: (n) => `Launched winget install for ${n}.`,
  };

  let curQ = '';
  let curCat = '';
  let onlyFav = false;
  let loadedApps = [];
  let curOffset = 0;
  let hasMore = false;
  let curMatched = 0;
  let favSet = new Set();
  try { favSet = new Set(JSON.parse(localStorage.getItem('orbit-fav-apps') || '[]')); } catch {}
  const saveFavs = () => localStorage.setItem('orbit-fav-apps', JSON.stringify(Array.from(favSet)));

  const initial = await api.appstore({ limit: '60', offset: '0' });
  loadedApps = initial.apps || [];
  curOffset = loadedApps.length;
  hasMore = Boolean(initial.hasMore);
  curMatched = initial.matched || initial.total || 0;
  viewRoot.innerHTML = `
    <div class="pl-toolbar">
      <input id="as-q" class="input pl-search" placeholder="${esc(labels.searchPh)}" />
      <select id="as-cat" class="input pl-select">
        <option value="">${esc(labels.allCats)} (${initial.total})</option>
        ${(initial.categories || []).map((c) => `<option value="${esc(c.id)}">${esc(c.id)} (${c.count})</option>`).join('')}
      </select>
      <div class="pl-seg">
        <button type="button" class="pl-seg-btn active" id="as-all">${esc(labels.all)}</button>
        <button type="button" class="pl-seg-btn" id="as-fav">${esc(labels.favs)}</button>
      </div>
    </div>
    <div class="pl-meta"><span id="as-meta"></span></div>
    <div id="as-grid" class="pl-grid"></div>
    <div style="display:flex;justify-content:center;margin-top:18px">
      <button type="button" class="btn btn-quiet btn-sm hidden" id="as-more">${isTr ? 'Daha fazla göster' : 'Load more'}</button>
    </div>
  `;

  const paint = (list, total) => {
    const grid = document.getElementById('as-grid');
    const meta = document.getElementById('as-meta');
    const moreBtn = document.getElementById('as-more');
    if (!grid) return;
    const rows = onlyFav ? list.filter((a) => favSet.has(a.id)) : list;
    if (meta) meta.textContent = labels.showing(rows.length, `${curMatched} / ${total}`);
    if (moreBtn) moreBtn.classList.toggle('hidden', onlyFav || !hasMore);
    if (!rows.length) {
      grid.innerHTML = `<div class="muted">${esc(labels.empty)}</div>`;
      return;
    }
    grid.innerHTML = rows.map((a) => {
      const initials = (a.name || '?').slice(0, 2).toUpperCase();
      const iconUrl = a.githubOwner
        ? `https://github.com/${encodeURIComponent(a.githubOwner)}.png?size=64`
        : a.iconDomain ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(a.iconDomain)}&sz=64` : '';
      const pinned = favSet.has(a.id);
      return `
        <article class="pl-card">
          <div class="app-card-head">
            <div class="app-icon-box">
              ${iconUrl ? `<img src="${esc(iconUrl)}" alt="" loading="lazy" onerror="this.remove();this.parentElement.textContent='${esc(initials)}'" />` : esc(initials)}
            </div>
            <div style="flex:1;min-width:0">
              <div class="pl-title" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.name)}</div>
              <div class="pl-cat">${esc(a.publisher)} · ${esc(a.category)}</div>
            </div>
            <button type="button" class="pin-btn ${pinned ? 'active' : ''}" data-as-pin="${esc(a.id)}">${pinned ? 'PINNED' : 'PIN'}</button>
          </div>
          <p class="pl-desc">${esc(a.description)}</p>
          <div class="app-req">${esc(labels.req)}: ${esc(a.requirements || 'Windows 10/11')}</div>
          <div class="pl-foot">
            <span class="muted mono" style="font-size:10.5px">${esc(a.license || '')}</span>
            <div style="display:flex;gap:6px">
              ${a.wingetId ? `<button type="button" class="btn btn-quiet btn-sm" data-as-wg="${esc(a.wingetId)}" data-as-name="${esc(a.name)}">${esc(labels.wg)}</button>` : ''}
              <button type="button" class="btn btn-primary btn-sm" data-as-open="${esc(a.url)}">${esc(labels.open)}</button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('[data-as-pin]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.asPin;
        if (favSet.has(id)) favSet.delete(id);
        else favSet.add(id);
        saveFavs();
        b.classList.toggle('active', favSet.has(id));
        b.textContent = favSet.has(id) ? 'PINNED' : 'PIN';
        if (onlyFav) reload();
      });
    });
    grid.querySelectorAll('[data-as-open]').forEach((b) => {
      b.addEventListener('click', () => api.openAppUrl(b.dataset.asOpen).catch((e) => showNotice(e.message, 'error')));
    });
    grid.querySelectorAll('[data-as-wg]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          await api.wingetInstall(b.dataset.asWg);
          showNotice(labels.started(b.dataset.asName), 'ok');
        } catch (e) {
          showNotice(e.message, 'error');
        }
      });
    });
  };

  const reload = async (append = false) => {
    const r = await api.appstore({ q: curQ, category: curCat, limit: '60', offset: append ? String(curOffset) : '0' });
    loadedApps = append ? [...loadedApps, ...(r.apps || [])] : (r.apps || []);
    curOffset = loadedApps.length;
    hasMore = Boolean(r.hasMore);
    curMatched = r.matched || 0;
    paint(loadedApps, r.total || 0);
  };

  paint(loadedApps, initial.total || 0);
  document.getElementById('as-more').addEventListener('click', () => reload(true));
  document.getElementById('as-q').addEventListener('input', (e) => { curQ = e.target.value.trim(); reload(false); });
  document.getElementById('as-cat').addEventListener('change', (e) => { curCat = e.target.value; reload(false); });
  document.getElementById('as-all').addEventListener('click', (e) => {
    onlyFav = false;
    e.currentTarget.classList.add('active');
    document.getElementById('as-fav').classList.remove('active');
    reload();
  });
  document.getElementById('as-fav').addEventListener('click', (e) => {
    onlyFav = true;
    e.currentTarget.classList.add('active');
    document.getElementById('as-all').classList.remove('active');
    reload();
  });
}

async function renderDoctor() {
  const isTr = cachedLang === 'tr';
  const d = await api.doctor();
  viewRoot.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px">
      <div class="muted mono" style="font-size:12.5px">
        ${isTr ? `Araçlar: ${d.okCount}/${d.totalTools} hazır · Algılanan ajanlar: ${d.detectedAgents}/${d.totalAgents}` : `Tools: ${d.okCount}/${d.totalTools} ready · Detected agents: ${d.detectedAgents}/${d.totalAgents}`}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-quiet btn-sm" id="doc-export">${isTr ? 'Profili dışa aktar' : 'Export profile'}</button>
        <label class="btn btn-quiet btn-sm" style="cursor:pointer">
          ${isTr ? 'Profil içe aktar' : 'Import profile'}
          <input type="file" id="doc-import" accept=".json" hidden />
        </label>
      </div>
    </div>
    <div class="doc-grid">
      ${(d.tools || []).map((t) => `
        <div class="doc-card">
          <div class="doc-row-top">
            <span>${esc(t.name)}</span>
            <span class="${t.ok ? 'doc-ok' : 'doc-miss'} mono">${t.ok ? 'OK' : 'MISSING'}</span>
          </div>
          <div class="muted" style="font-size:12px">${esc(t.role)}</div>
          <div class="mono muted" style="font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(t.version || t.bin)}</div>
        </div>
      `).join('')}
    </div>
  `;

  document.getElementById('doc-export').addEventListener('click', async () => {
    const prof = await api.exportProfile();
    const blob = new Blob([JSON.stringify(prof, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'orbit-profile.json';
    a.click();
    showNotice(isTr ? 'orbit-profile.json indirildi.' : 'orbit-profile.json exported.', 'ok');
  });

  document.getElementById('doc-import').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const payload = JSON.parse(await f.text());
      const res = await api.importProfile(payload);
      showNotice(isTr ? `Profil içe aktarıldı (${res.installedPlugins || 0} plugin).` : `Profile imported (${res.installedPlugins || 0} plugins).`, 'ok');
    } catch (err) {
      showNotice(err.message, 'error');
    }
  });
}

function openCommandPalette() {
  if (document.getElementById('cmdk-backdrop')) return;
  const isTr = cachedLang === 'tr';
  const wrap = document.createElement('div');
  wrap.id = 'cmdk-backdrop';
  wrap.className = 'cmdk-backdrop';
  wrap.innerHTML = `
    <div class="cmdk-box" role="dialog" aria-modal="true">
      <input id="cmdk-input" class="cmdk-input" placeholder="${isTr ? 'Skill, plugin, uygulama, MCP veya sekme ara... (Esc kapatır)' : 'Search skills, plugins, apps, MCP, or views... (Esc to close)'}" />
      <div id="cmdk-list" class="cmdk-list"></div>
    </div>
  `;
  document.body.appendChild(wrap);
  const input = document.getElementById('cmdk-input');
  const list = document.getElementById('cmdk-list');
  const close = () => { wrap.remove(); window.removeEventListener('keydown', onEsc); };
  const onEsc = (e) => { if (e.key === 'Escape') close(); };
  window.addEventListener('keydown', onEsc);
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });

  const renderViews = () => {
    const navs = ['home', 'agents', 'skills', 'packs', 'plugins', 'appstore', 'prompts', 'mcp', 'doctor', 'security', 'settings'];
    list.innerHTML = `<div class="cmdk-group">${isTr ? 'Sekmeler' : 'Views'}</div>` +
      navs.map((v) => `<button type="button" class="cmdk-item" data-go="${v}"><span>${esc(t().nav[v] || v)}</span><span class="mono muted">${v}</span></button>`).join('');
    list.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { close(); renderView(b.dataset.go); }));
  };

  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (!q) { renderViews(); return; }
    timer = setTimeout(async () => {
      const r = await api.search(q);
      let html = '';
      if (r.apps?.length) {
        html += `<div class="cmdk-group">App Store</div>` + r.apps.map((a) => `<button type="button" class="cmdk-item" data-open-url="${esc(a.url)}"><span>${esc(a.name)}</span><span class="mono muted">${esc(a.category)}</span></button>`).join('');
      }
      if (r.plugins?.length) {
        html += `<div class="cmdk-group">Plugins</div>` + r.plugins.map((p) => `<button type="button" class="cmdk-item" data-go="plugins"><span>${esc(p.name)}</span><span class="mono muted">${esc(p.category)}</span></button>`).join('');
      }
      if (r.skills?.length) {
        html += `<div class="cmdk-group">Skills</div>` + r.skills.map((s) => `<button type="button" class="cmdk-item" data-go="skills"><span>${esc(s.name)}</span><span class="mono muted">${esc(s.category)}</span></button>`).join('');
      }
      if (r.mcp?.length) {
        html += `<div class="cmdk-group">MCP</div>` + r.mcp.map((m) => `<button type="button" class="cmdk-item" data-go="mcp"><span>${esc(m.name)}</span><span class="mono muted">${esc(m.category)}</span></button>`).join('');
      }
      list.innerHTML = html || `<div class="muted" style="padding:12px">${isTr ? 'Sonuç yok.' : 'No results.'}</div>`;
      list.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { close(); renderView(b.dataset.go); }));
      list.querySelectorAll('[data-open-url]').forEach((b) => b.addEventListener('click', () => { close(); api.openAppUrl(b.dataset.openUrl); }));
    }, 120);
  });

  renderViews();
  input.focus();
}

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openCommandPalette();
  }
});

async function renderPrompts() {
  const isTr = cachedLang === 'tr';
  const labels = isTr ? {
    add: 'Prompt yükle', search: 'Prompt ara...', allModels: 'Tüm modeller', allTypes: 'Tüm türler',
    allSafety: 'Tümü', stdOnly: 'Standart', jbOnly: 'Jailbreak / Red-team',
    copy: 'Kopyala', copied: 'Prompt panoya kopyalandı.', del: 'Sil', deleted: 'Prompt silindi.',
    empty: 'Bu filtreye uygun prompt yok.', titleLbl: 'Başlık', modelLbl: 'AI modeli',
    typeLbl: 'Prompt türü', authorLbl: 'Ekleyen', contentLbl: 'Prompt metni',
    jbLbl: 'Jailbreak mi?', jbSub: 'Evet olarak işaretlenirse uyarı etiketiyle ayrı gösterilir.',
    save: 'Kaydet', reqErr: 'Başlık ve prompt metni zorunludur.', saved: 'Prompt diske kaydedildi.',
    jbTag: 'Jailbreak', stdTag: 'Standart',
  } : {
    add: 'Upload prompt', search: 'Search prompts...', allModels: 'All models', allTypes: 'All types',
    allSafety: 'All', stdOnly: 'Standard', jbOnly: 'Jailbreak / Red-team',
    copy: 'Copy', copied: 'Prompt copied to clipboard.', del: 'Delete', deleted: 'Prompt deleted.',
    empty: 'No prompts match these filters.', titleLbl: 'Title', modelLbl: 'AI model',
    typeLbl: 'Prompt type', authorLbl: 'Author', contentLbl: 'Prompt text',
    jbLbl: 'Is this a jailbreak prompt?', jbSub: 'Marked entries are separated with a caution badge.',
    save: 'Save prompt', reqErr: 'Title and prompt text are required.', saved: 'Prompt saved to disk.',
    jbTag: 'Jailbreak', stdTag: 'Standard',
  };

  const models = ['Claude', 'GPT', 'Gemini', 'DeepSeek', 'Kimi', 'Llama', 'Qwen', 'Other'];
  const types = ['system', 'coding', 'design', 'research', 'writing', 'analysis', 'roleplay', 'other'];
  let activeJb = '';

  viewRoot.innerHTML = `
    <div class="filter-strip" id="prm-jb-strip">
      <button class="filter-btn active" data-jb="">${esc(labels.allSafety)}</button>
      <button class="filter-btn" data-jb="0">${esc(labels.stdOnly)}</button>
      <button class="filter-btn" data-jb="1">${esc(labels.jbOnly)}</button>
    </div>
    <div class="toolbar">
      <input id="prm-q" class="input input-grow" placeholder="${esc(labels.search)}" />
      <select id="prm-model" class="select"><option value="">${esc(labels.allModels)}</option>${models.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('')}</select>
      <select id="prm-type" class="select"><option value="">${esc(labels.allTypes)}</option>${types.map((ty) => `<option value="${esc(ty)}">${esc(ty)}</option>`).join('')}</select>
      <button class="btn btn-primary btn-sm" id="prm-add-btn">${esc(labels.add)}</button>
    </div>
    <div class="list-surface" id="prm-list"></div>
  `;

  const loadList = async () => {
    const res = await api.prompts({
      q: document.getElementById('prm-q').value.trim(),
      model: document.getElementById('prm-model').value,
      type: document.getElementById('prm-type').value,
      jailbreak: activeJb,
    });
    const el = document.getElementById('prm-list');
    if (!res.prompts.length) {
      el.innerHTML = `<div class="list-row"><span class="muted">${esc(labels.empty)}</span></div>`;
      return;
    }
    el.innerHTML = res.prompts.map((p) => `
      <div class="list-row" style="align-items:flex-start">
        <div class="list-row-main">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span class="list-row-title">${esc(p.title)}</span>
            <span class="tag">${esc(p.model)}</span>
            <span class="tag">${esc(p.type)}</span>
            <span class="tag ${p.isJailbreak ? 'tag-danger' : 'tag-ok'}">${esc(p.isJailbreak ? labels.jbTag : labels.stdTag)}</span>
          </div>
          <div class="list-row-desc mono" style="margin-top:6px;-webkit-line-clamp:3">${esc(p.content)}</div>
          <div class="muted" style="font-size:11.5px;margin-top:4px">${esc(p.author || 'Papiniz')}</div>
        </div>
        <div class="list-row-actions">
          <button class="btn btn-quiet btn-sm" data-prm-like="${esc(p.id)}">+1 (${Number(p.likes || 0)})</button>
          <button class="btn btn-secondary btn-sm" data-prm-copy="${esc(p.id)}">${esc(labels.copy)}</button>
          <button class="btn btn-danger btn-sm" data-prm-del="${esc(p.id)}">${esc(labels.del)}</button>
        </div>
      </div>
    `).join('');
    el.querySelectorAll('[data-prm-like]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          const r = await api.likePrompt(btn.dataset.prmLike);
          btn.textContent = `+1 (${Number(r.likes || 0)})`;
        } catch (e) {
          showNotice(e.message, 'error');
        }
        btn.disabled = false;
      });
    });
    el.querySelectorAll('[data-prm-copy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const hit = res.prompts.find((x) => x.id === btn.dataset.prmCopy);
        if (hit && navigator.clipboard) await navigator.clipboard.writeText(hit.content);
        showNotice(labels.copied, 'ok');
      });
    });
    el.querySelectorAll('[data-prm-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await api.deletePrompt(btn.dataset.prmDel);
        showNotice(labels.deleted, 'ok');
        loadList();
      });
    });
  };

  document.getElementById('prm-jb-strip').addEventListener('click', (e) => {
    const b = e.target.closest('.filter-btn');
    if (!b) return;
    activeJb = b.dataset.jb;
    document.querySelectorAll('#prm-jb-strip .filter-btn').forEach((x) => x.classList.toggle('active', x === b));
    loadList();
  });
  document.getElementById('prm-q').addEventListener('input', loadList);
  document.getElementById('prm-model').addEventListener('change', loadList);
  document.getElementById('prm-type').addEventListener('change', loadList);

  document.getElementById('prm-add-btn').addEventListener('click', () => {
    openDrawer(labels.add, `
      <div style="display:flex;flex-direction:column;gap:14px">
        <label style="display:flex;flex-direction:column;gap:5px"><span style="font-weight:600">${esc(labels.titleLbl)}</span><input id="np-title" class="input" /></label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label style="display:flex;flex-direction:column;gap:5px"><span style="font-weight:600">${esc(labels.modelLbl)}</span><select id="np-model" class="select">${models.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('')}</select></label>
          <label style="display:flex;flex-direction:column;gap:5px"><span style="font-weight:600">${esc(labels.typeLbl)}</span><select id="np-type" class="select">${types.map((ty) => `<option value="${esc(ty)}">${esc(ty)}</option>`).join('')}</select></label>
        </div>
        <label class="setup-row" style="border:1px solid var(--line);border-radius:var(--r-sm);background:var(--bg)">
          <div class="setup-row-info"><span class="setup-row-title">${esc(labels.jbLbl)}</span><span class="setup-row-sub">${esc(labels.jbSub)}</span></div>
          <input class="sr-only" type="checkbox" id="np-jb" />
          <span class="switch" aria-hidden="true"></span>
        </label>
        <label style="display:flex;flex-direction:column;gap:5px"><span style="font-weight:600">${esc(labels.authorLbl)}</span><input id="np-author" class="input" value="Papiniz" /></label>
        <label style="display:flex;flex-direction:column;gap:5px"><span style="font-weight:600">${esc(labels.contentLbl)}</span><textarea id="np-content" class="doc-preview" style="min-height:180px;width:100%;font-family:var(--font-mono);color:var(--ink)"></textarea></label>
        <button class="btn btn-primary" id="np-save-btn">${esc(labels.save)}</button>
      </div>
    `);
    document.getElementById('np-save-btn').addEventListener('click', async () => {
      const title = document.getElementById('np-title').value.trim();
      const content = document.getElementById('np-content').value.trim();
      if (!title || !content) return showNotice(labels.reqErr, 'error');
      await api.addPrompt({
        title,
        model: document.getElementById('np-model').value,
        type: document.getElementById('np-type').value,
        isJailbreak: document.getElementById('np-jb').checked,
        author: document.getElementById('np-author').value.trim() || 'Papiniz',
        content,
      });
      closeDrawer();
      showNotice(labels.saved, 'ok');
      loadList();
    });
  });

  loadList();
}

async function renderSecurity() {
  const s = t().security;
  const [{ reports, backups }, bl] = await Promise.all([api.security(), api.blacklist()]);
  const blocked = bl.entries || [];
  viewRoot.innerHTML = `
    <div class="section-block">
      <div class="section-head"><h2 class="section-title">${esc(s.blacklist)} (${blocked.length})</h2></div>
      <div class="list-surface">
        ${blocked.length === 0 ? `<div class="list-row"><span class="muted">${esc(s.noBlacklist)}</span></div>` : blocked.map((b) => `
          <div class="list-row">
            <div class="list-row-main">
              <div class="list-row-title">${esc(b.id)}</div>
              <div class="list-row-desc mono">${esc(b.repo)} · ${esc((b.reasons || []).slice(0, 2).map((r) => `${r.ruleId}@${r.file}`).join(', '))}</div>
            </div>
            <div class="list-row-actions"><span class="tag tag-danger">${esc((b.categories || []).join(', '))}</span></div>
          </div>
        `).join('')}
      </div>
    </div>
    <div class="section-block">
      <div class="section-head"><h2 class="section-title">${esc(s.backups)} (${backups.length})</h2><button class="btn btn-secondary btn-sm" id="run-sec-scan">${esc(s.runScan)}</button></div>
      <div class="list-surface">
        ${backups.length === 0 ? `<div class="list-row"><span class="muted">${esc(s.noBackups)}</span></div>` : backups.map((b) => `
          <div class="list-row">
            <div class="list-row-main"><div class="list-row-title">${esc(b.entity_id || b.entity_type)}</div><div class="list-row-desc mono">${esc(b.original_path)}</div></div>
            <div class="list-row-actions"><span class="tag">${esc(b.created_at.slice(0, 16).replace('T', ' '))}</span><button class="btn btn-secondary btn-sm" data-restore-id="${esc(b.id)}">${esc(s.restore)}</button></div>
          </div>
        `).join('')}
      </div>
    </div>
    <div class="section-block">
      <div class="section-head"><h2 class="section-title">${esc(s.recentScans)}</h2></div>
      <div class="list-surface">
        ${reports.length === 0 ? `<div class="list-row"><span class="muted">${esc(s.noScans)}</span></div>` : reports.slice(0, 15).map((r) => `
          <div class="list-row">
            <div class="list-row-main"><div class="list-row-title">${esc(r.entity_id)}</div><div class="list-row-desc">${esc(s.findings(r.findings.length))}</div></div>
            <div class="list-row-actions">${riskLabel(r.risk_level)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
  document.getElementById('run-sec-scan').addEventListener('click', async () => {
    const res = await api.runScan(null);
    showNotice(s.scanDone(res.riskLevel, res.findings.length), res.passed ? 'ok' : 'error');
    renderSecurity();
  });
  viewRoot.querySelectorAll('[data-restore-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await api.restoreBackup(btn.dataset.restoreId);
      showNotice(s.restored, 'ok');
    });
  });
}

async function renderSettings() {
  const dict = t().settings;
  const { settings, dataDir } = await api.settings();
  viewRoot.innerHTML = `
    <div class="list-surface" style="padding:20px;max-width:620px">
      <div style="display:flex;flex-direction:column;gap:20px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
          <div><div style="font-weight:600">${esc(dict.language)}</div><div class="muted" style="font-size:12.5px">${esc(dict.languageSub)}</div></div>
          <div style="display:flex;gap:6px">
            <button class="btn ${cachedLang === 'tr' ? 'btn-primary' : 'btn-quiet'} btn-sm" id="lang-tr-btn">TR</button>
            <button class="btn ${cachedLang === 'en' ? 'btn-primary' : 'btn-quiet'} btn-sm" id="lang-en-btn">EN</button>
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
          <div><div style="font-weight:600">${esc(dict.theme)}</div><div class="muted" style="font-size:12.5px">${esc(dict.themeSub)}</div></div>
          <button class="btn btn-secondary btn-sm" id="set-theme-toggle">${esc(cachedTheme === 'light' ? dict.switchDark : dict.switchLight)}</button>
        </div>
        <label style="display:flex;flex-direction:column;gap:6px">
          <span style="font-weight:600">${esc(dict.workspace)}</span>
          <input id="set-ws-input" class="input" value="${esc(settings.defaultWorkspace || '')}" placeholder="${esc(t().wiz.wsPlaceholder)}" />
        </label>
        <label style="display:flex;flex-direction:column;gap:6px">
          <span style="font-weight:600">${esc(dict.promptsApi)}</span>
          <span class="muted" style="font-size:12.5px">${esc(dict.promptsApiSub)}</span>
          <input id="set-prm-api" class="input mono" value="${esc(settings.promptsApiUrl || '')}" placeholder="https://..." />
        </label>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-primary btn-sm" id="set-save-btn">${esc(dict.save)}</button>
          <button class="btn btn-secondary btn-sm" id="set-check-upd">${cachedLang === 'tr' ? 'Güncelleme kontrol et' : 'Check updates'}</button>
          <button class="btn btn-secondary btn-sm" id="set-rerun-wizard">${esc(dict.rerun)}</button>
        </div>
        <details class="details-toggle"><summary>${esc(dict.dataDir)}</summary><p class="mono muted" style="margin:6px 0 0">${esc(dataDir)}</p><p class="mono muted" style="margin:6px 0 0">Orbit · Papiniz</p></details>
        <div style="padding-top:16px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:12px">
          <div><div style="font-weight:600;color:var(--danger)">${esc(dict.uninstallTitle)}</div><div class="muted" style="font-size:12.5px">${esc(dict.uninstallSub)}</div></div>
          <button class="btn btn-danger btn-sm" id="set-uninstall-btn">${esc(dict.uninstallBtn)}</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('lang-tr-btn').addEventListener('click', () => setLanguage('tr'));
  document.getElementById('lang-en-btn').addEventListener('click', () => setLanguage('en'));
  document.getElementById('set-theme-toggle').addEventListener('click', async () => {
    const next = cachedTheme === 'light' ? 'dark' : 'light';
    applyTheme(next);
    await api.saveSettings({ theme: next });
    renderSettings();
  });
  document.getElementById('set-save-btn').addEventListener('click', async () => {
    cachedWorkspace = document.getElementById('set-ws-input').value.trim();
    const promptsApiUrl = document.getElementById('set-prm-api').value.trim();
    await api.saveSettings({ defaultWorkspace: cachedWorkspace, promptsApiUrl });
    showNotice(dict.saved, 'ok');
  });
  document.getElementById('set-rerun-wizard').addEventListener('click', () => launchSetupWizard());
  document.getElementById('set-check-upd')?.addEventListener('click', async () => {
    try {
      const u = await api.checkUpdates();
      if (u.appUpdateAvailable || u.marketplaceUpdateAvailable) {
        showUpdatePopup(u);
      } else {
        showNotice(cachedLang === 'tr' ? `Her şey güncel (Orbit v${u.appVersion} · Katalog v${u.remoteMarketplaceVersion || u.localMarketplaceVersion})` : `Up to date (Orbit v${u.appVersion} · Catalog v${u.remoteMarketplaceVersion || u.localMarketplaceVersion})`, 'ok');
      }
    } catch (e) {
      showNotice(e.message, 'error');
    }
  });
  document.getElementById('set-uninstall-btn').addEventListener('click', () => {
    openDrawer(dict.uninstallDrawerTitle, `
      <p class="muted" style="margin-top:0">${esc(dict.uninstallSub)}</p>
      <label class="check-item" style="margin:14px 0 18px">
        <input type="checkbox" id="uninst-remove-data" />
        <span>${esc(dict.uninstallRemoveData)}</span>
      </label>
      <button class="btn btn-danger btn-sm" id="uninst-confirm-btn">${esc(dict.uninstallConfirm)}</button>
    `);
    document.getElementById('uninst-confirm-btn').addEventListener('click', async () => {
      const removeData = document.getElementById('uninst-remove-data').checked;
      await api.uninstall({ removeData });
      showNotice(dict.uninstallDone, 'ok');
      closeDrawer();
      setTimeout(() => {
        if (typeof window.orbitWinClose === 'function') window.orbitWinClose();
      }, 900);
    });
  });
}

document.getElementById('nav-list').addEventListener('click', (e) => {
  const btn = e.target.closest('.nav-item');
  if (btn?.dataset.view) renderView(btn.dataset.view);
});
document.getElementById('refresh-btn').addEventListener('click', () => renderView(activeView));
document.getElementById('open-wizard-btn').addEventListener('click', () => launchSetupWizard());
themeToggleBtn.addEventListener('click', async () => {
  const next = cachedTheme === 'light' ? 'dark' : 'light';
  applyTheme(next);
  await api.saveSettings({ theme: next });
});

function showUpdatePopup(info) {
  document.getElementById('upd-modal-backdrop')?.remove();
  const isTr = cachedLang === 'tr';
  const rows = [];
  if (info.appUpdateAvailable) {
    rows.push(`<div class="upd-row"><span>${isTr ? 'Orbit uygulaması' : 'Orbit app'}</span><span class="mono">v${esc(info.appVersion)} → v${esc(info.latestAppVersion)}</span></div>`);
  }
  if (info.marketplaceUpdateAvailable) {
    const mb = info.remoteZipSize ? ` (${(info.remoteZipSize / (1024 * 1024)).toFixed(0)} MB)` : '';
    rows.push(`<div class="upd-row"><span>${isTr ? 'Yetenek & plugin kataloğu' : 'Skills & plugins catalog'}</span><span class="mono">v${esc(info.localMarketplaceVersion)} → v${esc(info.remoteMarketplaceVersion)}${mb}</span></div>`);
  }
  if (!rows.length) return;

  const backdrop = document.createElement('div');
  backdrop.id = 'upd-modal-backdrop';
  backdrop.className = 'upd-modal-backdrop';
  backdrop.innerHTML = `
    <div class="upd-modal" role="dialog" aria-modal="true">
      <h2 class="upd-modal-title">${isTr ? 'Güncelleme hazır' : 'Update available'}</h2>
      <p class="muted" style="margin:0;font-size:13px">${isTr ? 'Yeni sürüm SHA-256 doğrulamasıyla güvenli şekilde kurulacak.' : 'The new release will be downloaded and verified with SHA-256.'}</p>
      <div class="upd-modal-rows">${rows.join('')}</div>
      <div id="upd-prog-wrap" class="hidden">
        <div class="progress-track"><div id="upd-prog-bar" class="progress-fill" style="width:0%"></div></div>
        <div id="upd-prog-txt" class="mono muted" style="font-size:11.5px;margin-top:6px"></div>
      </div>
      <div class="upd-actions">
        <button type="button" class="btn btn-quiet btn-sm" id="upd-later">${isTr ? 'Daha sonra' : 'Later'}</button>
        <button type="button" class="btn btn-primary btn-sm" id="upd-now">${isTr ? 'Şimdi güncelle' : 'Update now'}</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);
  requestAnimationFrame(() => requestAnimationFrame(() => backdrop.classList.add('is-open')));

  const close = () => {
    window.removeEventListener('keydown', onEsc);
    backdrop.classList.remove('is-open');
    setTimeout(() => backdrop.remove(), 380);
  };
  const onEsc = (e) => { if (e.key === 'Escape') close(); };
  window.addEventListener('keydown', onEsc);
  document.getElementById('upd-later').addEventListener('click', close);

  document.getElementById('upd-now').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const later = document.getElementById('upd-later');
    btn.disabled = true;
    later.disabled = true;
    const wrap = document.getElementById('upd-prog-wrap');
    const bar = document.getElementById('upd-prog-bar');
    const txt = document.getElementById('upd-prog-txt');
    wrap.classList.remove('hidden');

    try {
      if (info.marketplaceUpdateAvailable) {
        await api.applyUpdate();
        await new Promise((resolve, reject) => {
          const iv = setInterval(async () => {
            try {
              const s = await api.installStatus();
              bar.style.width = `${s.percent || 0}%`;
              txt.textContent = `${s.percent || 0}% · ${((s.copiedBytes || 0) / 1048576).toFixed(1)} / ${((s.totalBytes || 0) / 1048576).toFixed(1)} MB · ${s.etaSeconds || 0}s`;
              if (s.state === 'done') { clearInterval(iv); resolve(); }
              if (s.state === 'error') { clearInterval(iv); reject(new Error(s.error || 'update failed')); }
            } catch (err) { clearInterval(iv); reject(err); }
          }, 450);
        });
      }
      if (info.appUpdateAvailable) {
        txt.textContent = isTr ? 'Orbit.exe indiriliyor ve yeniden başlatılıyor...' : 'Downloading Orbit.exe and restarting...';
        bar.style.width = '100%';
        await api.applyAppUpdate();
        return;
      }
      showNotice(isTr ? 'Güncelleme tamamlandı.' : 'Update completed.', 'ok');
      close();
      renderView(activeView);
    } catch (err) {
      txt.textContent = err.message;
      btn.disabled = false;
      later.disabled = false;
    }
  });
}

async function checkUpdatesSilently() {
  try {
    const info = await api.checkUpdates();
    if (info.appUpdateAvailable || info.marketplaceUpdateAvailable) {
      showUpdatePopup(info);
    }
  } catch {}
}

async function bootstrap() {
  const { settings } = await api.settings();
  cachedWorkspace = settings.defaultWorkspace || '';
  cachedLang = await detectInitialLanguage(settings.lang);
  applyTheme(settings.theme || 'dark');
  if (!settings.setupCompleted) {
    await launchSetupWizard();
  } else {
    setupScreen.classList.add('hidden');
    appShell.classList.remove('hidden');
    await renderView('home');
    setTimeout(() => checkUpdatesSilently(), 1800);
  }
  setTimeout(() => {
    splashScreen.classList.add('splash-out');
  }, 820);
}

bootstrap();
