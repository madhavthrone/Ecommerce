import type { StoreLanguage } from "@/components/store/language-provider";

const englishToHindi: Record<string, string> = {
  "About": "हमारे बारे में",
  "All categories": "सभी श्रेणियां",
  "All orders": "सभी ऑर्डर",
  "Add to bag": "बैग में जोड़ें",
  "Add to cart": "कार्ट में जोड़ें",
  "Add tracking link": "ट्रैकिंग लिंक जोड़ें",
  "Admin panel": "एडमिन पैनल",
  "Bag": "बैग",
  "Back to top": "ऊपर जाएं",
  "Buy now": "अभी खरीदें",
  "Cancel": "रद्द करें",
  "Cancelled": "रद्द",
  "Cart": "कार्ट",
  "Categories": "श्रेणियां",
  "Category": "श्रेणी",
  "Checkout": "चेकआउट",
  "Clear": "साफ़ करें",
  "Clear filters": "फ़िल्टर साफ़ करें",
  "Close": "बंद करें",
  "Close navigation": "नेविगेशन बंद करें",
  "Close search": "खोज बंद करें",
  "Completed": "पूरा हुआ",
  "Contact": "संपर्क",
  "Continue": "जारी रखें",
  "Continue shopping": "खरीदारी जारी रखें",
  "Coupon": "कूपन",
  "Delete": "हटाएं",
  "Details": "विवरण",
  "Delivery": "डिलीवरी",
  "Delivery address": "डिलीवरी पता",
  "Explore": "खोजें",
  "Explore our japa mala collection, review product details, and find a piece that suits your daily practice.":
    "हमारा जप माला संग्रह देखें, उत्पाद विवरण पढ़ें और अपनी दैनिक साधना के लिए उपयुक्त माला चुनें.",
  "Featured": "विशेष",
  "Free": "नि:शुल्क",
  "In stock": "स्टॉक में",
  "Instagram": "इंस्टाग्राम",
  "Items subtotal": "उत्पाद उप-कुल",
  "Language": "भाषा",
  "Loading": "लोड हो रहा है",
  "Made for a more mindful everyday": "अधिक सजग दैनिक जीवन के लिए",
  "Mark delivered": "डिलीवर किया चिह्नित करें",
  "Mark refund pending": "रिफंड लंबित चिह्नित करें",
  "Mark refunded": "रिफंड पूरा चिह्नित करें",
  "Move to trash": "ट्रैश में भेजें",
  "Needs attention": "ध्यान चाहिए",
  "New": "नया",
  "Next": "आगे",
  "No matching orders": "कोई मेल खाता ऑर्डर नहीं मिला",
  "No products found": "कोई उत्पाद नहीं मिला",
  "Open navigation": "नेविगेशन खोलें",
  "Open shopping bag": "शॉपिंग बैग खोलें",
  "Order": "ऑर्डर",
  "Order details": "ऑर्डर विवरण",
  "Order ID": "ऑर्डर आईडी",
  "Orders": "ऑर्डर",
  "Out of stock": "स्टॉक में नहीं",
  "Payment": "भुगतान",
  "Payment method": "भुगतान का तरीका",
  "Policies": "नीतियां",
  "Previous": "पीछे",
  "Privacy policy": "गोपनीयता नीति",
  "Processing": "प्रसंस्करण में",
  "Product": "उत्पाद",
  "Products": "उत्पाद",
  "Profile": "प्रोफ़ाइल",
  "Proceed to checkout": "चेकआउट पर जाएं",
  "Quantity": "मात्रा",
  "Recent searches": "हाल की खोजें",
  "Refresh orders": "ऑर्डर रिफ्रेश करें",
  "Remove": "हटाएं",
  "Restore": "वापस लाएं",
  "Restore order": "ऑर्डर वापस लाएं",
  "Returns & refunds": "वापसी और रिफंड",
  "Returns and refunds": "वापसी और रिफंड",
  "Review": "समीक्षा",
  "Save": "सहेजें",
  "Save changes": "बदलाव सहेजें",
  "Save tracking link": "ट्रैकिंग लिंक सहेजें",
  "Search": "खोज",
  "Search orders": "ऑर्डर खोजें",
  "Search products": "उत्पाद खोजें",
  "Search the site": "साइट में खोजें",
  "Shipping": "शिपिंग",
  "Shipping & delivery": "शिपिंग और डिलीवरी",
  "Shipping and delivery": "शिपिंग और डिलीवरी",
  "Sign in": "साइन इन",
  "Sign out": "साइन आउट",
  "Sign up": "साइन अप",
  "Social": "सोशल",
  "Start fulfilment": "पूर्ति शुरू करें",
  "Submit": "जमा करें",
  "Submit search": "खोज सबमिट करें",
  "Subtotal": "उप-कुल",
  "Terms & conditions": "नियम और शर्तें",
  "Terms and conditions": "नियम और शर्तें",
  "Total": "कुल",
  "Trash": "ट्रैश",
  "Try again": "फिर से कोशिश करें",
  "Unavailable": "उपलब्ध नहीं",
  "Update": "अपडेट करें",
  "View": "देखें",
  "View all": "सभी देखें",
  "View cart": "कार्ट देखें",
  "View category": "श्रेणी देखें",
  "View product": "उत्पाद देखें",
  "Wishlist": "विशलिस्ट",
  "Your cart": "आपकी कार्ट",
  "Your cart is empty": "आपकी कार्ट खाली है",
  "Your order": "आपका ऑर्डर",
  "Your wishlist": "आपकी विशलिस्ट",
  "₹": "₹",
};

const skipTags = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "SVG"]);
const originalText = new WeakMap<Text, string>();
const originalAttributes = new WeakMap<Element, Map<string, string>>();

function translatePattern(original: string): string | undefined {
  let match = original.match(/^(\d+) (products?)$/);
  if (match) return `${match[1]} ${match[2].startsWith("product") ? "उत्पाद" : "उत्पाद"}`;
  match = original.match(/^(\d+) (items?)$/);
  if (match) return `${match[1]} ${match[2] === "item" ? "आइटम" : "आइटम"}`;
  match = original.match(/^(\d+) (orders?)$/);
  if (match) return `${match[1]} ${match[2] === "order" ? "ऑर्डर" : "ऑर्डर"}`;
  match = original.match(/^(\d+) reviews?$/);
  if (match) return `${match[1]} समीक्षाएं`;
  match = original.match(/^Qty (\d+)$/);
  if (match) return `मात्रा ${match[1]}`;
  match = original.match(/^₹([\d,.]+)$/);
  if (match) return `₹${match[1]}`;
  return undefined;
}

export function applyStoreLanguage(language: StoreLanguage) {

  function getOriginalText(node: Text) {
    if (!originalText.has(node)) originalText.set(node, node.textContent ?? "");
    return originalText.get(node) ?? "";
  }

  function translateNode(node: Text) {
    if (
      !node.parentElement ||
      skipTags.has(node.parentElement.tagName) ||
      node.parentElement.closest(".store-announcement__typewriter")
    ) {
      return;
    }
    const original = getOriginalText(node);
    if (language === "en") {
      if (node.textContent !== original) node.textContent = original;
      return;
    }
    const trimmed = original.trim();
    if (!trimmed) return;
    const translated =
      englishToHindi[trimmed] ??
      translatePattern(trimmed);
    if (translated) {
      const leading = original.match(/^\s*/)?.[0] ?? "";
      const trailing = original.match(/\s*$/)?.[0] ?? "";
      node.textContent = `${leading}${translated}${trailing}`;
    }
  }

  function scanAttributes(root: ParentNode) {
    const elements = [
      ...(root instanceof Element ? [root] : []),
      ...Array.from(root.querySelectorAll("[placeholder],[aria-label],[title]")),
    ];
    for (const element of elements) {
      let stored = originalAttributes.get(element);
      if (!stored) {
        stored = new Map();
        originalAttributes.set(element, stored);
      }
      for (const attribute of ["placeholder", "aria-label", "title"]) {
        if (!element.hasAttribute(attribute)) continue;
        if (!stored.has(attribute)) stored.set(attribute, element.getAttribute(attribute) ?? "");
        const original = stored.get(attribute) ?? "";
        if (language === "en") {
          element.setAttribute(attribute, original);
        } else {
          const translated = englishToHindi[original.trim()] ?? translatePattern(original.trim());
          if (translated) element.setAttribute(attribute, translated);
        }
      }
    }
  }

  function scan(root: Node) {
    if (root instanceof Text) {
      translateNode(root);
      return;
    }
    if (root instanceof Element) {
      if (skipTags.has(root.tagName)) return;
      scanAttributes(root);
    }
    if ("querySelectorAll" in root) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        translateNode(node as Text);
        node = walker.nextNode();
      }
    }
  }

  scan(document.body);
  return (nextRoot: Node) => scan(nextRoot);
}
