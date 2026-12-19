"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { applyStoreLanguage } from "@/components/store/site-translator";

export type StoreLanguage = "en" | "hi";

const LANGUAGE_STORAGE_KEY = "tulsimalas-language";

const translations = {
  en: {
    adminPanel: "Admin panel",
    bag: "Bag",
    backToTop: "Back to top",
    categories: "Categories",
    clear: "Clear",
    close: "Close",
    closeNavigation: "Close navigation",
    closeSearch: "Close search",
    codAvailable: "Cash on delivery available",
    about: "About",
    allCategories: "All categories",
    contact: "Contact",
    copyright: "All rights reserved.",
    explore: "Explore",
    exploreCopy:
      "Explore our japa mala collection, review product details, and find a piece that suits your daily practice.",
    footerTagline: "Made for a more mindful everyday",
    languageLabel: "Language",
    openNavigation: "Open navigation",
    policies: "Policies",
    privacy: "Privacy policy",
    profile: "Profile",
    recentSearches: "Recent searches",
    returns: "Returns & refunds",
    search: "Search",
    searchProducts: "Search products",
    searchSite: "Search the site",
    shipping: "Shipping & delivery",
    signIn: "Sign in",
    signInReminder: "Keep your account and orders close by.",
    signInReminderDismiss: "Dismiss sign-in reminder",
    social: "Social",
    submitSearch: "Submit search",
    terms: "Terms & conditions",
    wishlist: "Wishlist",
  },
  hi: {
    adminPanel: "एडमिन पैनल",
    bag: "बैग",
    backToTop: "ऊपर जाएं",
    categories: "श्रेणियां",
    clear: "साफ़ करें",
    close: "बंद करें",
    closeNavigation: "नेविगेशन बंद करें",
    closeSearch: "खोज बंद करें",
    codAvailable: "कैश ऑन डिलीवरी उपलब्ध",
    about: "हमारे बारे में",
    allCategories: "सभी श्रेणियां",
    contact: "संपर्क",
    copyright: "सर्वाधिकार सुरक्षित.",
    explore: "खोजें",
    exploreCopy:
      "हमारा जप माला संग्रह देखें, उत्पाद विवरण पढ़ें और अपनी दैनिक साधना के लिए उपयुक्त माला चुनें.",
    footerTagline: "अधिक सजग दैनिक जीवन के लिए",
    languageLabel: "भाषा",
    openNavigation: "नेविगेशन खोलें",
    policies: "नीतियां",
    privacy: "गोपनीयता नीति",
    profile: "प्रोफ़ाइल",
    recentSearches: "हाल की खोजें",
    returns: "वापसी और रिफंड",
    search: "खोज",
    searchProducts: "उत्पाद खोजें",
    searchSite: "साइट में खोजें",
    shipping: "शिपिंग और डिलीवरी",
    signIn: "साइन इन",
    signInReminder: "अपना अकाउंट और ऑर्डर पास रखें.",
    signInReminderDismiss: "साइन इन संदेश बंद करें",
    social: "सोशल",
    submitSearch: "खोज सबमिट करें",
    terms: "नियम और शर्तें",
    wishlist: "विशलिस्ट",
  },
} as const;

type LanguageContextValue = {
  language: StoreLanguage;
  setLanguage: (language: StoreLanguage) => void;
  t: (key: keyof typeof translations.en) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<StoreLanguage>(() =>
    typeof window !== "undefined" &&
    window.localStorage.getItem(LANGUAGE_STORAGE_KEY) === "hi"
      ? "hi"
      : "en",
  );

  useEffect(() => {
    document.documentElement.lang = language === "hi" ? "hi" : "en";
    const scanNewContent = applyStoreLanguage(language);
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of Array.from(mutation.addedNodes)) {
          scanNewContent(node);
        }
        if (mutation.type === "characterData" && mutation.target instanceof Text) {
          scanNewContent(mutation.target);
        }
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "aria-label", "title"],
    });
    return () => observer.disconnect();
  }, [language]);

  function setLanguage(nextLanguage: StoreLanguage) {
    setLanguageState(nextLanguage);
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage);
  }

  const translate = useCallback(
    (key: keyof typeof translations.en) =>
      translations[language][key] ?? translations.en[key],
    [language],
  );

  const value: LanguageContextValue = {
    language,
    setLanguage,
    t: translate,
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useStoreLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useStoreLanguage must be used inside LanguageProvider.");
  }
  return context;
}

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { language, setLanguage } = useStoreLanguage();

  return (
    <div
      aria-label="Language"
      className={`language-switcher ${className}`}
      role="group"
    >
      <button
        aria-pressed={language === "en"}
        onClick={() => setLanguage("en")}
        type="button"
      >
        EN
      </button>
      <button
        aria-pressed={language === "hi"}
        onClick={() => setLanguage("hi")}
        type="button"
      >
        हिन्दी
      </button>
    </div>
  );
}
