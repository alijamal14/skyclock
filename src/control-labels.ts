const labels: Record<string, string> = {
  en: 'Week|Month|Year|Import|Subscribe|Refresh|Automatic|Show|Hide|Previous|Next|Rain|Calendar URL|Only open public feeds. Requests go directly to the provider. The URL and events are stored in this browser.',
  fr: 'Semaine|Mois|Année|Importer|Abonner|Actualiser|Automatique|Afficher|Masquer|Précédent|Suivant|Pluie|URL du calendrier|Flux publics uniquement. Accès direct au fournisseur. URL et événements enregistrés dans ce navigateur.',
  de: 'Woche|Monat|Jahr|Importieren|Abonnieren|Aktualisieren|Automatisch|Anzeigen|Ausblenden|Zurück|Weiter|Regen|Kalender-URL|Nur öffentliche Kalender. Direkte Anfrage beim Anbieter. URL und Termine werden im Browser gespeichert.',
  es: 'Semana|Mes|Año|Importar|Suscribirse|Actualizar|Automático|Mostrar|Ocultar|Anterior|Siguiente|Lluvia|URL del calendario|Solo fuentes públicas. Solicitud directa al proveedor. URL y eventos guardados en este navegador.',
  pt: 'Semana|Mês|Ano|Importar|Assinar|Atualizar|Automático|Mostrar|Ocultar|Anterior|Próximo|Chuva|URL do calendário|Somente fontes públicas. Consulta direta ao provedor. URL e eventos salvos neste navegador.',
  tr: 'Hafta|Ay|Yıl|İçe aktar|Abone ol|Yenile|Otomatik|Göster|Gizle|Önceki|Sonraki|Yağmur|Takvim URL’si|Yalnızca herkese açık kaynaklar. Sağlayıcıya doğrudan bağlanılır. URL ve etkinlikler tarayıcıya kaydedilir.',
  ar: 'أسبوع|شهر|السنة|استيراد|اشتراك|تحديث|تلقائي|عرض|إخفاء|السابق|التالي|المطر|رابط التقويم|للتقاويم العامة فقط. الاتصال مباشر بالمزود. يتم حفظ الرابط والأحداث في المتصفح.',
  ur: 'ہفتہ|مہینہ|سال|درآمد|رکنیت|تازہ کریں|خودکار|دکھائیں|چھپائیں|پچھلا|اگلا|بارش|کیلنڈر کا لنک|صرف عوامی کیلنڈر۔ فراہم کنندہ سے براہ راست رابطہ ہوگا۔ لنک اور واقعات براؤزر میں محفوظ ہوں گے۔',
  hi: 'सप्ताह|महीना|वर्ष|आयात|सदस्यता|रीफ़्रेश|स्वचालित|दिखाएँ|छिपाएँ|पिछला|अगला|बारिश|कैलेंडर URL|केवल सार्वजनिक कैलेंडर। प्रदाता से सीधा संपर्क होगा। URL और इवेंट ब्राउज़र में सहेजे जाएँगे।',
  bn: 'সপ্তাহ|মাস|বছর|আমদানি|সাবস্ক্রাইব|রিফ্রেশ|স্বয়ংক্রিয়|দেখান|লুকান|আগের|পরের|বৃষ্টি|ক্যালেন্ডার URL|শুধু সর্বজনীন ক্যালেন্ডার। সরাসরি সেবাদাতার সাথে সংযোগ হবে। URL ও ইভেন্ট ব্রাউজারে সংরক্ষিত থাকবে।',
  ja: '週|月|年|読み込み|購読|更新|自動|表示|非表示|前へ|次へ|降水|カレンダーURL|公開用のみ。提供元に直接接続し、URLと予定をブラウザーに保存します。',
  zh: '周|月|年|导入|订阅|刷新|自动|显示|隐藏|上一个|下一个|降水|日历网址|仅限公开日历。直接连接提供商，网址和日程保存在此浏览器中。',
};
export function controls(locale: string) {
  const [week, month, year, load, subscribe, refresh, auto, show, hide, prev, next, rain, url, notice] = (
    labels[locale.split('-')[0]!] ?? labels.en!
  ).split('|');
  return { week, month, year, load, subscribe, refresh, auto, show, hide, prev, next, rain, url, notice };
}
