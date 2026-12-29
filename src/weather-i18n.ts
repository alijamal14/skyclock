interface ForecastLabels {
  tab: string;
  consent: string;
  allow: string;
  stop: string;
  chooseCity: string;
  loading: string;
  error: string;
  retry: string;
  stale: string;
  hourly: string;
  daily: string;
  feels: string;
  wind: string;
  humidity: string;
  updated: string;
  conditions: [string, string, string, string, string, string, string];
}

const labels: Record<string, ForecastLabels> = {
  en: {
    tab: 'Weather', consent: 'Share approximate coordinates for {city} with {provider} to get forecasts? This applies only to this place until you leave the page.',
    allow: 'Enable forecast', stop: 'Turn off', chooseCity: 'Choose a city in the sky view first.',
    loading: 'Checking the forecast…', error: 'No forecast available for this location.', retry: 'Try again',
    stale: 'Forecast may be out of date', hourly: 'Hourly', daily: 'Daily outlook',
    feels: 'Feels like', wind: 'Wind', humidity: 'Humidity', updated: 'Updated',
    conditions: ['Clear', 'Partly cloudy', 'Overcast', 'Fog', 'Rain', 'Snow', 'Thunderstorms'],
  },
  ur: {
    tab: 'موسم', consent: 'کیا پیش گوئی کے لیے {city} کا اندازاً محل وقوع {provider} کو بھیجیں؟ یہ اجازت صرف اس جگہ کے لیے صفحہ بند کرنے تک ہے۔',
    allow: 'پیش گوئی فعال کریں', stop: 'بند کریں', chooseCity: 'پہلے آسمان کے منظر میں شہر منتخب کریں۔',
    loading: 'پیش گوئی حاصل ہو رہی ہے…', error: 'اس جگہ کی پیش گوئی دستیاب نہیں۔', retry: 'دوبارہ کوشش کریں',
    stale: 'پیش گوئی پرانی ہو سکتی ہے', hourly: 'ہر گھنٹے', daily: 'روزانہ کی پیش گوئی',
    feels: 'محسوس ہوتا ہے', wind: 'ہوا', humidity: 'نمی', updated: 'آخری تازہ کاری',
    conditions: ['صاف', 'جزوی ابر آلود', 'ابر آلود', 'دھند', 'بارش', 'برف باری', 'گرج چمک'],
  },
  ar: {
    tab: 'الطقس', consent: 'هل تريد مشاركة الإحداثيات التقريبية لموقع {city} مع {provider} للحصول على التوقعات؟ يقتصر الإذن على هذا المكان حتى مغادرة الصفحة.',
    allow: 'تفعيل التوقعات', stop: 'إيقاف', chooseCity: 'اختر مدينة من عرض السماء أولاً.',
    loading: 'جارٍ تحميل التوقعات…', error: 'لا تتوفر توقعات لهذا الموقع.', retry: 'حاول مجددًا',
    stale: 'قد تكون التوقعات قديمة', hourly: 'كل ساعة', daily: 'التوقعات اليومية',
    feels: 'المحسوسة', wind: 'الرياح', humidity: 'الرطوبة', updated: 'آخر تحديث',
    conditions: ['صافٍ', 'غائم جزئيًا', 'غائم', 'ضباب', 'مطر', 'ثلج', 'عواصف رعدية'],
  },
  es: {
    tab: 'Tiempo', consent: '¿Compartir las coordenadas aproximadas de {city} con {provider} para obtener el pronóstico? Solo para este lugar hasta salir de la página.',
    allow: 'Activar pronóstico', stop: 'Desactivar', chooseCity: 'Elige primero una ciudad en la vista del cielo.',
    loading: 'Consultando pronóstico…', error: 'No hay pronóstico para esta ubicación.', retry: 'Reintentar',
    stale: 'El pronóstico podría estar desactualizado', hourly: 'Por horas', daily: 'Pronóstico diario',
    feels: 'Sensación', wind: 'Viento', humidity: 'Humedad', updated: 'Actualizado',
    conditions: ['Despejado', 'Parcialmente nublado', 'Cubierto', 'Niebla', 'Lluvia', 'Nieve', 'Tormentas'],
  },
  fr: {
    tab: 'Météo', consent: 'Transmettre les coordonnées approximatives de {city} à {provider} pour obtenir la météo ? Ce choix concerne uniquement ce lieu et expire en quittant la page.',
    allow: 'Activer la météo', stop: 'Désactiver', chooseCity: 'Choisissez une ville dans la vue du ciel.',
    loading: 'Chargement des prévisions…', error: 'Prévisions indisponibles pour ce lieu.', retry: 'Réessayer',
    stale: 'Prévisions peut-être obsolètes', hourly: 'Heure par heure', daily: 'Prévisions par jour',
    feels: 'Ressenti', wind: 'Vent', humidity: 'Humidité', updated: 'Mise à jour',
    conditions: ['Dégagé', 'Peu nuageux', 'Couvert', 'Brouillard', 'Pluie', 'Neige', 'Orages'],
  },
  de: {
    tab: 'Wetter', consent: 'Ungefähre Koordinaten von {city} für die Vorhersage an {provider} senden? Die Erlaubnis gilt nur für diesen Ort bis zum Verlassen der Seite.',
    allow: 'Wetter aktivieren', stop: 'Ausschalten', chooseCity: 'Wähle zuerst eine Stadt in der Himmelsansicht.',
    loading: 'Lade Wetterdaten…', error: 'Keine Vorhersage für diesen Ort verfügbar.', retry: 'Erneut versuchen',
    stale: 'Vorhersage möglicherweise veraltet', hourly: 'Stündlich', daily: 'Tagesübersicht',
    feels: 'Gefühlt', wind: 'Wind', humidity: 'Luftfeuchte', updated: 'Aktualisiert',
    conditions: ['Klar', 'Teils bewölkt', 'Bedeckt', 'Nebel', 'Regen', 'Schnee', 'Gewitter'],
  },
  pt: {
    tab: 'Clima', consent: 'Compartilhar as coordenadas aproximadas de {city} com {provider} para ver a previsão? Vale apenas para este local até você sair da página.',
    allow: 'Ativar previsão', stop: 'Desativar', chooseCity: 'Selecione uma cidade na vista do céu primeiro.',
    loading: 'Carregando previsão…', error: 'Previsão indisponível para este local.', retry: 'Tentar novamente',
    stale: 'A previsão pode estar desatualizada', hourly: 'Por hora', daily: 'Previsão diária',
    feels: 'Sensação', wind: 'Vento', humidity: 'Umidade', updated: 'Atualização',
    conditions: ['Céu limpo', 'Parcialmente nublado', 'Encoberto', 'Neblina', 'Chuva', 'Neve', 'Trovoadas'],
  },
  zh: {
    tab: '天气', consent: '要将{city}的大致坐标发送给{provider}以获取天气预报吗？仅限此地点，离开页面后失效。',
    allow: '启用天气预报', stop: '关闭', chooseCity: '请先在天空视图中选择城市。',
    loading: '正在加载天气预报…', error: '此地点暂无天气预报。', retry: '重试',
    stale: '预报可能已过期', hourly: '逐小时预报', daily: '每日预报',
    feels: '体感', wind: '风速', humidity: '湿度', updated: '更新于',
    conditions: ['晴', '多云', '阴', '雾', '雨', '雪', '雷暴'],
  },
  ja: {
    tab: '天気', consent: '天気予報のために{city}のおおよその位置を{provider}と共有しますか？この場所でページを閉じるまで有効です。',
    allow: '天気予報を有効にする', stop: 'オフ', chooseCity: '先に空の画面で都市を選んでください。',
    loading: '天気予報を取得中…', error: 'この場所の天気予報はありません。', retry: '再試行',
    stale: '予報が古い可能性があります', hourly: '時間別', daily: '週間予報',
    feels: '体感温度', wind: '風速', humidity: '湿度', updated: '更新',
    conditions: ['快晴', '晴れ時々曇り', '曇り', '霧', '雨', '雪', '雷雨'],
  },
  hi: {
    tab: 'मौसम', consent: 'क्या पूर्वानुमान के लिए {city} के अनुमानित निर्देशांक {provider} के साथ साझा करें? यह अनुमति केवल इस स्थान के लिए पेज छोड़ने तक रहेगी।',
    allow: 'पूर्वानुमान चालू करें', stop: 'बंद करें', chooseCity: 'पहले आसमान के दृश्य में एक शहर चुनें।',
    loading: 'पूर्वानुमान लोड हो रहा है…', error: 'इस स्थान का पूर्वानुमान उपलब्ध नहीं है।', retry: 'फिर कोशिश करें',
    stale: 'पूर्वानुमान पुराना हो सकता है', hourly: 'प्रति घंटा', daily: 'दैनिक पूर्वानुमान',
    feels: 'अनुभूति', wind: 'हवा', humidity: 'नमी', updated: 'अपडेट',
    conditions: ['साफ़', 'आंशिक बादल', 'बादल छाए हैं', 'कोहरा', 'बारिश', 'बर्फ़बारी', 'आँधी और गरज'],
  },
  tr: {
    tab: 'Hava', consent: 'Tahmin için {city} konumunun yaklaşık koordinatları {provider} ile paylaşılsın mı? İzin yalnızca bu yer için sayfadan ayrılana kadar geçerlidir.',
    allow: 'Tahmini etkinleştir', stop: 'Kapat', chooseCity: 'Önce gökyüzü görünümünden bir şehir seçin.',
    loading: 'Tahmin alınıyor…', error: 'Bu konum için tahmin yok.', retry: 'Yeniden dene',
    stale: 'Tahmin güncel olmayabilir', hourly: 'Saatlik', daily: 'Günlük tahmin',
    feels: 'Hissedilen', wind: 'Rüzgâr', humidity: 'Nem', updated: 'Güncellendi',
    conditions: ['Açık', 'Parçalı bulutlu', 'Kapalı', 'Sis', 'Yağmur', 'Kar', 'Fırtına'],
  },
  bn: {
    tab: 'আবহাওয়া', consent: 'পূর্বাভাসের জন্য {city} এর আনুমানিক স্থানাঙ্ক কি {provider} এর সাথে শেয়ার করবেন? শুধু এই স্থানের জন্য পৃষ্ঠা ছাড়া পর্যন্ত অনুমতি থাকবে।',
    allow: 'পূর্বাভাস চালু করুন', stop: 'বন্ধ করুন', chooseCity: 'প্রথমে আকাশের দৃশ্যে একটি শহর বেছে নিন।',
    loading: 'পূর্বাভাস লোড হচ্ছে…', error: 'এই স্থানের পূর্বাভাস পাওয়া যায়নি।', retry: 'আবার চেষ্টা করুন',
    stale: 'পূর্বাভাস পুরোনো হতে পারে', hourly: 'প্রতি ঘণ্টা', daily: 'দৈনিক পূর্বাভাস',
    feels: 'অনুভূত', wind: 'বাতাস', humidity: 'আর্দ্রতা', updated: 'হালনাগাদ',
    conditions: ['পরিষ্কার', 'আংশিক মেঘলা', 'মেঘাচ্ছন্ন', 'কুয়াশা', 'বৃষ্টি', 'তুষারপাত', 'বজ্রঝড়'],
  },
};

export function weatherLabels(locale: string): ForecastLabels {
  return labels[locale.split('-')[0]!] ?? labels.en!;
}
