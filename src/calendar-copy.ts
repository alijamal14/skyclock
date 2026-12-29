import { normalizeBaseLocale } from './i18n';

const fields = [
  'calendar', 'event', 'title', 'date', 'time', 'allDay', 'reminder', 'none', 'atStart',
  'save', 'edit', 'remove', 'cancel', 'upcoming', 'missed', 'notifications', 'denied',
  'stored', 'temporary', 'gap', 'repeat', 'choose', 'dismiss', 'before',
] as const;

const copy: Record<string, string> = {
  en: 'Calendar|Add event|Event title|Date|Time|All day|Reminder|None|At start|Save|Edit|Delete|Cancel|Upcoming|Reminders|Browser notifications|Notifications unavailable. Reminders stay here.|Saved in this browser for this site.|Temporary · This page only|This time does not exist. Choose another time.|This time occurs twice. Choose an offset.|Choose|Dismiss|before',
  ur: 'کیلنڈر|تقریب شامل کریں|تقریب کا عنوان|تاریخ|وقت|سارا دن|یاد دہانی|کوئی نہیں|آغاز پر|محفوظ کریں|ترمیم|حذف کریں|منسوخ|آنے والی تقریبات|یاد دہانیاں|براؤزر کی اطلاعات|اطلاعات دستیاب نہیں۔ یاد دہانیاں یہاں رہیں گی۔|اس سائٹ کے لیے اس براؤزر میں محفوظ۔|عارضی · صرف اس صفحے پر|یہ وقت موجود نہیں۔ دوسرا وقت چنیں۔|یہ وقت دو بار آتا ہے۔ فرق چنیں۔|چنیں|ہٹائیں|پہلے',
  ar: 'التقويم|إضافة حدث|عنوان الحدث|التاريخ|الوقت|طوال اليوم|تذكير|بدون|عند البدء|حفظ|تعديل|حذف|إلغاء|القادمة|التذكيرات|إشعارات المتصفح|الإشعارات غير متاحة. تبقى التذكيرات هنا.|محفوظ في هذا المتصفح لهذا الموقع.|مؤقت · هذه الصفحة فقط|هذا الوقت غير موجود. اختر وقتًا آخر.|يتكرر هذا الوقت. اختر فرق التوقيت.|اختر|تجاهل|قبل',
  es: 'Calendario|Añadir evento|Título del evento|Fecha|Hora|Todo el día|Recordatorio|Ninguno|Al inicio|Guardar|Editar|Eliminar|Cancelar|Próximos|Recordatorios|Notificaciones del navegador|Notificaciones no disponibles. Los avisos quedan aquí.|Guardado en este navegador para este sitio.|Temporal · Solo esta página|Esta hora no existe. Elige otra.|Esta hora se repite. Elige la diferencia horaria.|Elegir|Descartar|antes',
  fr: 'Calendrier|Ajouter un événement|Titre|Date|Heure|Toute la journée|Rappel|Aucun|Au début|Enregistrer|Modifier|Supprimer|Annuler|À venir|Rappels|Notifications du navigateur|Notifications indisponibles. Les rappels restent ici.|Enregistré dans ce navigateur pour ce site.|Temporaire · Cette page uniquement|Cette heure n’existe pas. Choisissez-en une autre.|Cette heure se répète. Choisissez un décalage.|Choisir|Ignorer|avant',
  de: 'Kalender|Termin hinzufügen|Titel|Datum|Uhrzeit|Ganztägig|Erinnerung|Keine|Bei Beginn|Speichern|Bearbeiten|Löschen|Abbrechen|Demnächst|Erinnerungen|Browserbenachrichtigungen|Benachrichtigungen nicht verfügbar. Erinnerungen bleiben hier.|Für diese Website in diesem Browser gespeichert.|Temporär · Nur auf dieser Seite|Diese Uhrzeit gibt es nicht. Andere Zeit wählen.|Diese Uhrzeit gibt es zweimal. Zeitversatz wählen.|Auswählen|Verwerfen|vorher',
  pt: 'Calendário|Adicionar evento|Título|Data|Hora|Dia inteiro|Lembrete|Nenhum|No início|Salvar|Editar|Excluir|Cancelar|Próximos|Lembretes|Notificações do navegador|Notificações indisponíveis. Os lembretes ficam aqui.|Salvo neste navegador para este site.|Temporário · Só nesta página|Este horário não existe. Escolha outro.|O horário se repete. Escolha a diferença de fuso.|Escolher|Dispensar|antes',
  zh: '日历|添加日程|日程标题|日期|时间|全天|提醒|无|开始时|保存|编辑|删除|取消|即将开始|提醒|浏览器通知|通知不可用。提醒仍会在此显示。|仅保存在此浏览器的本站数据中。|临时 · 仅当前页面|该时间不存在，请选择其他时间。|该时间出现两次，请选择时差。|请选择|忽略|前',
  ja: 'カレンダー|予定を追加|予定の名前|日付|時刻|終日|リマインダー|なし|開始時|保存|編集|削除|キャンセル|今後の予定|リマインダー|ブラウザ通知|通知は利用できません。リマインダーはここに表示されます。|このブラウザのこのサイトに保存されます。|一時的 · このページのみ|この時刻は存在しません。別の時刻を選択してください。|この時刻は2回あります。時差を選択してください。|選択|閉じる|前',
  hi: 'कैलेंडर|कार्यक्रम जोड़ें|शीर्षक|तारीख|समय|पूरे दिन|रिमाइंडर|कोई नहीं|शुरुआत में|सहेजें|बदलें|हटाएँ|रद्द करें|आगामी|रिमाइंडर|ब्राउज़र सूचनाएँ|सूचनाएँ उपलब्ध नहीं हैं। रिमाइंडर यहीं दिखेंगे।|इस साइट के लिए इसी ब्राउज़र में सहेजा गया।|अस्थायी · सिर्फ़ इस पेज पर|यह समय मान्य नहीं है। दूसरा समय चुनें।|यह समय दो बार आता है। समय का अंतर चुनें।|चुनें|खारिज करें|पहले',
  tr: 'Takvim|Etkinlik ekle|Etkinlik başlığı|Tarih|Saat|Tüm gün|Hatırlatıcı|Yok|Başlarken|Kaydet|Düzenle|Sil|İptal|Yaklaşan|Hatırlatıcılar|Tarayıcı bildirimleri|Bildirimler kullanılamıyor. Hatırlatıcılar burada görünür.|Bu site için bu tarayıcıda kaydedilir.|Geçici · Yalnızca bu sayfa|Bu saat yok. Başka bir saat seçin.|Bu saat tekrarlanıyor. Saat farkını seçin.|Seç|Kapat|önce',
  bn: 'ক্যালেন্ডার|ইভেন্ট যোগ করুন|শিরোনাম|তারিখ|সময়|সারাদিন|অনুস্মারক|কোনোটিই নয়|শুরুতে|সংরক্ষণ|সম্পাদনা|মুছুন|বাতিল|আসন্ন|অনুস্মারক|ব্রাউজার বিজ্ঞপ্তি|বিজ্ঞপ্তি উপলব্ধ নয়। অনুস্মারক এখানে থাকবে।|এই সাইটের জন্য এই ব্রাউজারে সংরক্ষিত।|অস্থায়ী · শুধু এই পৃষ্ঠায়|এই সময়টি নেই। অন্য সময় বাছুন।|এই সময় দুবার আসে। সময়ের পার্থক্য বাছুন।|বাছুন|বাদ দিন|আগে',
};

export function calendarCopy(locale: string) {
  const words = (copy[normalizeBaseLocale(locale)] ?? copy.en!).split('|');
  return Object.fromEntries(fields.map((name, i) => [name, words[i]])) as Record<typeof fields[number], string>;
}
