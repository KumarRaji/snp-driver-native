import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type LanguageCode = 'en' | 'ta' | 'hi' | 'te' | 'kn' | 'ml';

export interface LanguageOption {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada' },
  { code: 'ml', nativeName: 'മലയാളം', englishName: 'Malayalam' },
];

type TranslationMap = Record<string, string>;

const translations: Record<LanguageCode, TranslationMap> = {
  en: {
    'nav.home': 'Home', 'nav.trips': 'Trips', 'nav.profile': 'Profile',
    'nav.packages': 'Packages', 'nav.requests': 'Requests', 'nav.logout': 'Logout',
    'lang.title': 'Select your preferred language',
    'lang.subtitle': 'Choose the language you would like to use across DriveMate',
    'lang.search': 'Search language...', 'lang.done': 'Done', 'lang.current': 'Language',
    'action.cancel': 'Cancel', 'action.confirm': 'Confirm',
    'profile.title': 'Profile', 'profile.app_language': 'App Language',
    'profile.settings': 'Settings & Language',
    'requests.package': 'Package Requests', 'requests.free': 'Free Listing',
    'requests.history': 'History', 'requests.pending': 'Pending Requests',
    'requests.active': 'Active Subscriptions', 'requests.receiving': 'Receiving trips matching your active packages',
    'requests.free_title': 'Free Listing Rides', 'requests.open_marketplace': 'Open Marketplace',
    'requests.no_free': 'No Free Listing Rides Right Now',
    'requests.no_free_description': 'When new trips become available for open claim, they will appear here. Check back soon or click Refresh.',
    'requests.refresh': 'Refresh', 'requests.request_history': 'Request History',
    'requests.no_history': 'No request history', 'requests.unlock': 'Unlock',
  },
  ta: {
    'nav.home': 'முகப்பு', 'nav.trips': 'பயணங்கள்', 'nav.profile': 'சுயவிவரம்',
    'nav.packages': 'திட்டங்கள்', 'nav.requests': 'கோரிக்கைகள்', 'nav.logout': 'வெளியேறு',
    'lang.title': 'உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்',
    'lang.subtitle': 'DriveMate பயன்பாட்டில் பயன்படுத்த விரும்பும் மொழியைத் தேர்வு செய்யவும்',
    'lang.search': 'மொழியைத் தேடுங்கள்...', 'lang.done': 'முடிந்தது', 'lang.current': 'மொழி',
    'action.cancel': 'ரத்து செய்', 'action.confirm': 'உறுதி செய்',
    'profile.title': 'சுயவிவரம்', 'profile.app_language': 'பயன்பாட்டு மொழி',
    'profile.settings': 'அமைப்புகள் & மொழி',
    'requests.package': 'தொகுப்பு கோரிக்கைகள்', 'requests.free': 'இலவச பட்டியல்',
    'requests.history': 'வரலாறு', 'requests.pending': 'நிலுவையிலுள்ள கோரிக்கைகள்',
    'requests.active': 'செயலில் உள்ள சந்தாக்கள்', 'requests.receiving': 'உங்கள் செயலில் உள்ள தொகுப்புகளுக்கு பொருந்தும் பயணங்கள் பெறப்படுகின்றன',
    'requests.free_title': 'இலவச பட்டியல் பயணங்கள்', 'requests.open_marketplace': 'திறந்த சந்தை',
    'requests.no_free': 'இப்போது இலவச பட்டியல் பயணங்கள் இல்லை',
    'requests.no_free_description': 'புதிய பயணங்கள் திறந்த கோரிக்கைக்கு கிடைக்கும் போது இங்கு தோன்றும். விரைவில் மீண்டும் பார்க்கவும் அல்லது புதுப்பிக்கவும்.',
    'requests.refresh': 'புதுப்பி', 'requests.request_history': 'கோரிக்கை வரலாறு',
    'requests.no_history': 'கோரிக்கை வரலாறு இல்லை', 'requests.unlock': 'திற',
  },
  hi: {
    'nav.home': 'होम', 'nav.trips': 'ट्रिप्स', 'nav.profile': 'प्रोफ़ाइल',
    'nav.packages': 'पैकेज', 'nav.requests': 'अनुरोध', 'nav.logout': 'लॉग आउट',
    'lang.title': 'अपनी पसंदीदा भाषा चुनें',
    'lang.subtitle': 'DriveMate में उपयोग करने के लिए अपनी भाषा चुनें',
    'lang.search': 'भाषा खोजें...', 'lang.done': 'संपन्न', 'lang.current': 'भाषा',
    'action.cancel': 'रद्द करें', 'action.confirm': 'पुष्टि करें',
    'profile.title': 'प्रोफ़ाइल', 'profile.app_language': 'ऐप की भाषा',
    'profile.settings': 'सेटिंग्स और भाषा',
    'requests.package': 'पैकेज अनुरोध', 'requests.free': 'फ्री लिस्टिंग',
    'requests.history': 'इतिहास', 'requests.pending': 'लंबित अनुरोध',
    'requests.active': 'सक्रिय सदस्यता', 'requests.receiving': 'आपके सक्रिय पैकेज से मेल खाने वाली ट्रिप प्राप्त हो रही हैं',
    'requests.free_title': 'फ्री लिस्टिंग ट्रिप', 'requests.open_marketplace': 'ओपन मार्केटप्लेस',
    'requests.no_free': 'अभी कोई फ्री लिस्टिंग ट्रिप नहीं है',
    'requests.no_free_description': 'जब नई ट्रिप खुली क्लेम के लिए उपलब्ध होंगी, तो वे यहां दिखाई देंगी। जल्द वापस देखें या रिफ्रेश करें।',
    'requests.refresh': 'रिफ्रेश', 'requests.request_history': 'अनुरोध इतिहास',
    'requests.no_history': 'कोई अनुरोध इतिहास नहीं', 'requests.unlock': 'अनलॉक',
  },
  te: {
    'nav.home': 'హోమ్', 'nav.trips': 'ట్రిప్పులు', 'nav.profile': 'ప్రొఫైల్',
    'nav.packages': 'ప్యాకేజీలు', 'nav.requests': 'అభ్యర్థనలు', 'nav.logout': 'లాగౌట్',
    'lang.title': 'మీ ప్రాధాన్య భాషను ఎంచుకోండి',
    'lang.subtitle': 'DriveMate లో ఉపయోగించాలనుకుంటున్న భాషను ఎంచుకోండి',
    'lang.search': 'భాషను శోధించండి...', 'lang.done': 'పూర్తయింది', 'lang.current': 'భాష',
    'action.cancel': 'రద్దు చేయి', 'action.confirm': 'నిర్ధారించు',
    'profile.title': 'ప్రొఫైల్', 'profile.app_language': 'యాప్ భాష',
    'profile.settings': 'సెట్టింగ్‌లు & భాష',
    'requests.package': 'ప్యాకేజీ అభ్యర్థనలు', 'requests.free': 'ఫ్రీ లిస్టింగ్',
    'requests.history': 'చరిత్ర', 'requests.pending': 'పెండింగ్ అభ్యర్థనలు',
    'requests.active': 'సక్రియ సభ్యత్వాలు', 'requests.receiving': 'మీ సక్రియ ప్యాకేజీలకు సరిపోలే ట్రిప్పులు వస్తున్నాయి',
    'requests.free_title': 'ఫ్రీ లిస్టింగ్ ట్రిప్పులు', 'requests.open_marketplace': 'బహిరంగ మార్కెట్',
    'requests.no_free': 'ప్రస్తుతం ఫ్రీ లిస్టింగ్ ట్రిప్పులు లేవు',
    'requests.no_free_description': 'కొత్త ట్రిప్పులు ఓపెన్ క్లెయిమ్ కోసం అందుబాటులోకి వచ్చినప్పుడు ఇక్కడ కనిపిస్తాయి.',
    'requests.refresh': 'రిఫ్రెష్', 'requests.request_history': 'అభ్యర్థన చరిత్ర',
    'requests.no_history': 'అభ్యర్థన చరిత్ర లేదు', 'requests.unlock': 'అన్‌లాక్',
  },
  kn: {
    'nav.home': 'ಮುಖಪುಟ', 'nav.trips': 'ಟ್ರಿಪ್‌ಗಳು', 'nav.profile': 'ಪ್ರೊಫೈಲ್',
    'nav.packages': 'ಪ್ಯಾಕೇಜುಗಳು', 'nav.requests': 'ವಿನಂತಿಗಳು', 'nav.logout': 'ಲಾಗ್ ಔಟ್',
    'lang.title': 'ನಿಮ್ಮ ಆದ್ಯತೆಯ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    'lang.subtitle': 'DriveMate ನಲ್ಲಿ ಬಳಸಲು ಬಯಸುವ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    'lang.search': 'ಭಾಷೆ ಹುಡುಕಿ...', 'lang.done': 'ಮುಗಿದಿದೆ', 'lang.current': 'ಭಾಷೆ',
    'action.cancel': 'ರದ್ದುಮಾಡಿ', 'action.confirm': 'ದೃಢೀಕರಿಸಿ',
    'profile.title': 'ಪ್ರೊಫೈಲ್', 'profile.app_language': 'ಅಪ್ ಭಾಷೆ',
    'profile.settings': 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು & ಭಾಷೆ',
    'requests.package': 'ಪ್ಯಾಕೇಜ್ ವಿನಂತಿಗಳು', 'requests.free': 'ಫ್ರೀ ಲಿಸ್ಟಿಂಗ್',
    'requests.history': 'ಇತಿಹಾಸ', 'requests.pending': 'ಬಾಕಿ ವಿನಂತಿಗಳು',
    'requests.active': 'ಸಕ್ರಿಯ ಚಂದಾದಾರಿಕೆಗಳು', 'requests.receiving': 'ನಿಮ್ಮ ಸಕ್ರಿಯ ಪ್ಯಾಕೇಜುಗಳಿಗೆ ಹೊಂದುವ ಟ್ರಿಪ್ಗಳು ಬರುತ್ತಿವೆ',
    'requests.free_title': 'ಫ್ರೀ ಲಿಸ್ಟಿಂಗ್ ಟ್ರಿಪ್ಗಳು', 'requests.open_marketplace': 'ಮುಕ್ತ ಮಾರುಕಟ್ಟೆ',
    'requests.no_free': 'ಸದ್ಯಕ್ಕೆ ಫ್ರೀ ಲಿಸ್ಟಿಂಗ್ ಟ್ರಿಪ್ಗಳಿಲ್ಲ',
    'requests.no_free_description': 'ಹೊಸ ಟ್ರಿಪ್ಗಳು ಓಪನ್ ಕ್ಲೈಮ್‌ಗೆ ಲಭ್ಯವಾದಾಗ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
    'requests.refresh': 'ರಿಫ್ರೆಶ್', 'requests.request_history': 'ವಿನಂತಿ ಇತಿಹಾಸ',
    'requests.no_history': 'ವಿನಂತಿ ಇತಿಹಾಸವಿಲ್ಲ', 'requests.unlock': 'ಅನ್‌ಲಾಕ್',
  },
  ml: {
    'nav.home': 'ഹോം', 'nav.trips': 'ട്രിപ്പുകൾ', 'nav.profile': 'പ്രൊഫൈൽ',
    'nav.packages': 'പാക്കേജുകൾ', 'nav.requests': 'അഭ്യർത്ഥനകൾ', 'nav.logout': 'ലോഗ് ഔട്ട്',
    'lang.title': 'നിങ്ങളുടെ ഭാഷ തിരഞ്ഞെടുക്കുക',
    'lang.subtitle': 'DriveMate ഉപയോഗിക്കാൻ ഇഷ്ടപ്പെടുന്ന ഭാഷ തിരഞ്ഞെടുക്കുക',
    'lang.search': 'ഭാഷ തിരയുക...', 'lang.done': 'പൂർത്തിയായി', 'lang.current': 'ഭാഷ',
    'action.cancel': 'റദ്ദാക്കുക', 'action.confirm': 'സ്ഥിരീകരിക്കുക',
    'profile.title': 'പ്രൊഫൈൽ', 'profile.app_language': 'ആപ്പ് ഭാഷ',
    'profile.settings': 'ക്രമീകരണങ്ങളും ഭാഷയും',
    'requests.package': 'പാക്കേജ് അഭ്യർത്ഥനകൾ', 'requests.free': 'ഫ്രീ ലിസ്റ്റിംഗ്',
    'requests.history': 'ചരിത്രം', 'requests.pending': 'തീയാത്ത അഭ്യർത്ഥനകൾ',
    'requests.active': 'സജീവ സബ്സ്ക്രിപ്ഷനുകൾ', 'requests.receiving': 'നിങ്ങളുടെ സജീവ പാക്കേജുകൾക്ക് അനുയോജ്യമായ ട്രിപ്പുകൾ ലഭിക്കുന്നു',
    'requests.free_title': 'ഫ്രീ ലിസ്റ്റിംഗ് ട്രിപ്പുകൾ', 'requests.open_marketplace': 'ഓപ്പൺ മാർക്കറ്റ്',
    'requests.no_free': 'ഇപ്പോൾ ഫ്രീ ലിസ്റ്റിംഗ് ട്രിപ്പുകളൊന്നുമില്ല',
    'requests.no_free_description': 'പുതിയ ട്രിപ്പുകൾ ലഭ്യമാകുമ്പോൾ ഇവിടെ കാണിക്കും.',
    'requests.refresh': 'റിഫ്രഷ്', 'requests.request_history': 'അഭ്യർത്ഥന ചരിത്രം',
    'requests.no_history': 'അഭ്യർത്ഥന ചരിത്രമില്ല', 'requests.unlock': 'അൺലോക്ക്',
  },
};

interface LanguageContextValue {
  language: LanguageCode;
  setLanguage: (code: LanguageCode) => Promise<void>;
  currentLanguage: LanguageOption;
  t: (key: string, fallback?: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider = ({ children }: { children: React.ReactNode }) => {
  const [language, setLanguageState] = useState<LanguageCode>('en');

  useEffect(() => {
    AsyncStorage.getItem('selected-language-code').then((code) => {
      if (code && SUPPORTED_LANGUAGES.some((item) => item.code === code)) {
        setLanguageState(code as LanguageCode);
      }
    });
  }, []);

  const setLanguage = async (code: LanguageCode) => {
    const selected = SUPPORTED_LANGUAGES.find((item) => item.code === code);
    setLanguageState(code);
    await AsyncStorage.multiSet([
      ['selected-language-code', code],
      ['selected-language', selected?.englishName || 'English'],
      ['drivemate_user_language', code],
    ]);
  };

  const currentLanguage =
    SUPPORTED_LANGUAGES.find((item) => item.code === language) || SUPPORTED_LANGUAGES[0];

  const t = (key: string, fallback?: string) =>
    translations[language]?.[key] || translations.en[key] || fallback || key;

  return (
    <LanguageContext.Provider value={{ language, setLanguage, currentLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
};
