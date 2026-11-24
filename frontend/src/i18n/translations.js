const menuTranslations = {
  en: {
    "ai-providers":"Providers", "ai-profiles":"AI Profiles", "feature-catalogue":"Feature Catalogue", "knowledge-library":"Knowledge Library",
    "security-settings":"Security Overview", "approval-center":"Approval Center", requests:"Requests", "ai-operations-center":"Operations Center",
    diagnostics:"Diagnostics", "ai-evaluation":"Evaluation Overview", "system-operations":"System Monitoring", "audit-logs":"Audit Logs",
    "page-management-catalogue":"Page Catalogue", "design-system":"Admin Design System", "admin-settings":"Admin Settings",
    invitations:"Invitation Management", sessions:"Session Management", "ai-models":"Model Catalogue", "model-routing":"Model Routing",
    "ai-usage-costs":"Usage & Costs", "multi-ai":"Multi-AI Collaboration", "feature-access":"Feature Access",
    "capability-config":"Capability Configuration", "feature-versions":"Feature Versions", "knowledge-sources":"Knowledge Sources",
    "document-processing":"Document Processing", "knowledge-indexing":"Indexing & Embeddings", "knowledge-retrieval":"Search & RAG Settings",
    "knowledge-review":"Review & Publishing", "knowledge-search":"Published Knowledge Search", "grounding-review":"Answer Grounding Review",
    "grounding-history":"Grounding Audit History", "grounding-reports":"Grounding Reports", "rag-evaluation":"RAG Quality Evaluation",
    "knowledge-versions":"Version History", authentication:"Authentication Policies", "api-security":"API Security",
    "threat-monitoring":"Threat Monitoring", "active-sessions":"Active Sessions", "approval-history":"Approval History",
    "deployment-approvals":"Deployment Approvals", "plugin-marketplace":"Plugin Marketplace", "connected-integrations":"Connected Integrations",
    "plugin-permissions":"Plugin Permissions", "plugin-validation":"Plugin Validation", "ai-queue":"Queue Management",
    "ai-health":"AI Health", "ai-performance":"Performance Monitoring", "evaluation-datasets":"Evaluation Datasets",
    "evaluation-runs":"Benchmark Runs", "evaluation-scenarios":"Test Scenarios", "quality-reports":"Quality Reports",
    "notification-center":"Notification Center", "notification-templates":"Templates", "notification-delivery":"Delivery & Retry Health",
    "notification-preferences":"Preferences", "notification-retention":"Retention Settings", "dependency-inventory":"Dependency Inventory",
    "dependency-vulnerabilities":"Vulnerability Monitoring", "dependency-updates":"Update Recommendations", "platform-metrics":"Platform Metrics",
    "runtime-resources":"Runtime Resources", "backup-history":"Backup History", "restore-management":"Restore Management",
    "recovery-validation":"Recovery Validation", "backup-schedules":"Backup Schedules", "user-activity":"User Activity",
    "admin-activity":"Admin Activity", "configuration-history":"Configuration History", "general-settings":"General Settings",
    "language-settings":"Language & Voice", "api-settings":"API Configuration", "storage-settings":"Storage Configuration",
    "usage-reports":"Usage Reports", "cost-reports":"Cost Reports", "security-reports":"Security Reports",
    "system-reports":"System Health Reports", "menu-configuration":"Menu & Sub-menu Configuration",
    "page-permissions":"Page Access & Permissions", "page-visibility":"Page Visibility & Ordering", "page-activity":"Page Activity",
    logout:"Logout", "platform-management":"Platform management", "master-admin":"Master Administration"
  },
  mr: {
    "ai-providers":"AI सेवा प्रदाते", "ai-profiles":"AI प्रोफाइल", "feature-catalogue":"वैशिष्ट्य सूची", "knowledge-library":"ज्ञान संग्रह",
    "security-settings":"सुरक्षा आढावा", "approval-center":"मंजुरी केंद्र", requests:"विनंत्या", "ai-operations-center":"AI कार्यप्रणाली केंद्र",
    diagnostics:"निदान", "ai-evaluation":"मूल्यांकन आढावा", "system-operations":"प्रणाली निरीक्षण", "audit-logs":"ऑडिट नोंदी",
    "page-management-catalogue":"पृष्ठ सूची", "design-system":"प्रशासकीय डिझाइन प्रणाली", "admin-settings":"प्रशासकीय सेटिंग्ज",
    invitations:"आमंत्रण व्यवस्थापन", sessions:"सत्र व्यवस्थापन", "ai-models":"मॉडेल सूची", "model-routing":"मॉडेल राउटिंग",
    "ai-usage-costs":"वापर आणि खर्च", "multi-ai":"मल्टी-AI सहकार्य", "feature-access":"वैशिष्ट्य प्रवेश",
    "capability-config":"क्षमता संरचना", "feature-versions":"वैशिष्ट्य आवृत्त्या", "knowledge-sources":"ज्ञान स्रोत",
    "document-processing":"दस्तऐवज प्रक्रिया", "knowledge-indexing":"अनुक्रमण आणि एम्बेडिंग", "knowledge-retrieval":"शोध आणि RAG सेटिंग्ज",
    "knowledge-review":"पुनरावलोकन आणि प्रकाशन", "knowledge-search":"प्रकाशित ज्ञान शोध", "grounding-review":"उत्तर आधार पुनरावलोकन",
    "grounding-history":"आधार ऑडिट इतिहास", "grounding-reports":"आधार अहवाल", "rag-evaluation":"RAG गुणवत्ता मूल्यांकन",
    "knowledge-versions":"आवृत्ती इतिहास", authentication:"प्रमाणीकरण धोरणे", "api-security":"API सुरक्षा",
    "threat-monitoring":"धोका निरीक्षण", "active-sessions":"सक्रिय सत्रे", "approval-history":"मंजुरी इतिहास",
    "deployment-approvals":"डिप्लॉयमेंट मंजुरी", "plugin-marketplace":"प्लगइन बाजारपेठ", "connected-integrations":"जोडलेली एकत्रीकरणे",
    "plugin-permissions":"प्लगइन परवानग्या", "plugin-validation":"प्लगइन पडताळणी", "ai-queue":"रांग व्यवस्थापन",
    "ai-health":"AI स्थिती", "ai-performance":"कार्यक्षमता निरीक्षण", "evaluation-datasets":"मूल्यांकन डेटासेट",
    "evaluation-runs":"बेंचमार्क चाचण्या", "evaluation-scenarios":"चाचणी परिस्थिती", "quality-reports":"गुणवत्ता अहवाल",
    "notification-center":"सूचना केंद्र", "notification-templates":"नमुने", "notification-delivery":"सूचना वितरण स्थिती",
    "notification-preferences":"प्राधान्ये", "notification-retention":"माहिती जतन सेटिंग्ज", "dependency-inventory":"अवलंबित्व सूची",
    "dependency-vulnerabilities":"असुरक्षा निरीक्षण", "dependency-updates":"अपडेट शिफारसी", "platform-metrics":"प्लॅटफॉर्म मेट्रिक्स",
    "runtime-resources":"रनटाइम संसाधने", "backup-history":"बॅकअप इतिहास", "restore-management":"पुनर्संचयित व्यवस्थापन",
    "recovery-validation":"पुनर्प्राप्ती पडताळणी", "backup-schedules":"बॅकअप वेळापत्रक", "user-activity":"वापरकर्ता गतिविधी",
    "admin-activity":"प्रशासक गतिविधी", "configuration-history":"संरचना इतिहास", "general-settings":"सामान्य सेटिंग्ज",
    "language-settings":"भाषा आणि आवाज", "api-settings":"API संरचना", "storage-settings":"साठवण संरचना",
    "usage-reports":"वापर अहवाल", "cost-reports":"खर्च अहवाल", "security-reports":"सुरक्षा अहवाल",
    "system-reports":"प्रणाली आरोग्य अहवाल", "menu-configuration":"मेनू आणि उपमेनू संरचना",
    "page-permissions":"पृष्ठ प्रवेश आणि परवानग्या", "page-visibility":"पृष्ठ दृश्यमानता आणि क्रम", "page-activity":"पृष्ठ गतिविधी",
    logout:"बाहेर पडा", "platform-management":"प्लॅटफॉर्म व्यवस्थापन", "master-admin":"मुख्य प्रशासक"
  },
  hi: {
    "ai-providers":"AI प्रदाता", "ai-profiles":"AI प्रोफ़ाइल", "feature-catalogue":"सुविधा सूची", "knowledge-library":"ज्ञान संग्रह",
    "security-settings":"सुरक्षा अवलोकन", "approval-center":"अनुमोदन केंद्र", requests:"अनुरोध", "ai-operations-center":"AI संचालन केंद्र",
    diagnostics:"निदान", "ai-evaluation":"मूल्यांकन अवलोकन", "system-operations":"सिस्टम निगरानी", "audit-logs":"ऑडिट लॉग",
    "page-management-catalogue":"पेज सूची", "design-system":"एडमिन डिज़ाइन सिस्टम", "admin-settings":"एडमिन सेटिंग्स",
    invitations:"आमंत्रण प्रबंधन", sessions:"सत्र प्रबंधन", "ai-models":"मॉडल सूची", "model-routing":"मॉडल रूटिंग",
    "ai-usage-costs":"उपयोग और लागत", "multi-ai":"मल्टी-AI सहयोग", "feature-access":"सुविधा पहुँच",
    "capability-config":"क्षमता कॉन्फ़िगरेशन", "feature-versions":"सुविधा संस्करण", "knowledge-sources":"ज्ञान स्रोत",
    "document-processing":"दस्तावेज़ प्रसंस्करण", "knowledge-indexing":"इंडेक्सिंग और एम्बेडिंग", "knowledge-retrieval":"खोज और RAG सेटिंग्स",
    "knowledge-review":"समीक्षा और प्रकाशन", "knowledge-search":"प्रकाशित ज्ञान खोज", "grounding-review":"उत्तर आधार समीक्षा",
    "grounding-history":"आधार ऑडिट इतिहास", "grounding-reports":"आधार रिपोर्ट", "rag-evaluation":"RAG गुणवत्ता मूल्यांकन",
    "knowledge-versions":"संस्करण इतिहास", authentication:"प्रमाणीकरण नीतियाँ", "api-security":"API सुरक्षा",
    "threat-monitoring":"खतरा निगरानी", "active-sessions":"सक्रिय सत्र", "approval-history":"अनुमोदन इतिहास",
    "deployment-approvals":"डिप्लॉयमेंट अनुमोदन", "plugin-marketplace":"प्लगइन मार्केटप्लेस", "connected-integrations":"जुड़े हुए इंटीग्रेशन",
    "plugin-permissions":"प्लगइन अनुमतियाँ", "plugin-validation":"प्लगइन सत्यापन", "ai-queue":"कतार प्रबंधन",
    "ai-health":"AI स्वास्थ्य", "ai-performance":"प्रदर्शन निगरानी", "evaluation-datasets":"मूल्यांकन डेटासेट",
    "evaluation-runs":"बेंचमार्क रन", "evaluation-scenarios":"परीक्षण परिदृश्य", "quality-reports":"गुणवत्ता रिपोर्ट",
    "notification-center":"सूचना केंद्र", "notification-templates":"टेम्पलेट", "notification-delivery":"सूचना वितरण स्थिति",
    "notification-preferences":"प्राथमिकताएँ", "notification-retention":"डेटा प्रतिधारण सेटिंग्स", "dependency-inventory":"निर्भरता सूची",
    "dependency-vulnerabilities":"कमज़ोरी निगरानी", "dependency-updates":"अपडेट सुझाव", "platform-metrics":"प्लेटफ़ॉर्म मेट्रिक्स",
    "runtime-resources":"रनटाइम संसाधन", "backup-history":"बैकअप इतिहास", "restore-management":"रिस्टोर प्रबंधन",
    "recovery-validation":"रिकवरी सत्यापन", "backup-schedules":"बैकअप शेड्यूल", "user-activity":"उपयोगकर्ता गतिविधि",
    "admin-activity":"एडमिन गतिविधि", "configuration-history":"कॉन्फ़िगरेशन इतिहास", "general-settings":"सामान्य सेटिंग्स",
    "language-settings":"भाषा और आवाज़", "api-settings":"API कॉन्फ़िगरेशन", "storage-settings":"स्टोरेज कॉन्फ़िगरेशन",
    "usage-reports":"उपयोग रिपोर्ट", "cost-reports":"लागत रिपोर्ट", "security-reports":"सुरक्षा रिपोर्ट",
    "system-reports":"सिस्टम स्वास्थ्य रिपोर्ट", "menu-configuration":"मेनू और सबमेनू कॉन्फ़िगरेशन",
    "page-permissions":"पेज पहुँच और अनुमतियाँ", "page-visibility":"पेज दृश्यता और क्रम", "page-activity":"पेज गतिविधि",
    logout:"लॉग आउट", "platform-management":"प्लेटफ़ॉर्म प्रबंधन", "master-admin":"मुख्य व्यवस्थापक"
  }
};

const baseTranslations = {
  en: { overview:"Overview", "users-access":"User & Access Management", users:"Users", roles:"Roles & Permissions", workspaces:"Workspaces", "ai-management":"AI Management", "feature-capability":"Feature & Capability Management", knowledge:"Knowledge Management", security:"Security Management", approvals:"Approval & Request Management", plugins:"Plugin & Integration Management", "ai-operations":"AI Operations Management", "diagnostics-evaluation":"Diagnostics & Evaluation Management", notifications:"Notification Management", dependencies:"Dependency Intelligence", "backup-recovery":"Backup & Disaster Recovery", audit:"Audit & Activity Management", "system-config":"System Configuration Management", reports:"Reports & Analytics Management", "page-management":"Page & Navigation Management" },
  mr: { overview:"आढावा", "users-access":"वापरकर्ता आणि प्रवेश व्यवस्थापन", users:"वापरकर्ते", roles:"भूमिका आणि परवानग्या", workspaces:"कार्यस्थळे", "ai-management":"AI व्यवस्थापन", "feature-capability":"वैशिष्ट्य आणि क्षमता व्यवस्थापन", knowledge:"ज्ञान व्यवस्थापन", security:"सुरक्षा व्यवस्थापन", approvals:"मंजुरी आणि विनंती व्यवस्थापन", plugins:"प्लगइन आणि एकत्रीकरण व्यवस्थापन", "ai-operations":"AI कार्यप्रणाली व्यवस्थापन", "diagnostics-evaluation":"निदान आणि मूल्यांकन", notifications:"सूचना व्यवस्थापन", dependencies:"अवलंबित्व व्यवस्थापन", "backup-recovery":"बॅकअप आणि पुनर्प्राप्ती", audit:"ऑडिट आणि गतिविधी व्यवस्थापन", "system-config":"प्रणाली संरचना व्यवस्थापन", reports:"अहवाल आणि विश्लेषण", "page-management":"पृष्ठ आणि नेव्हिगेशन व्यवस्थापन" },
  hi: { overview:"अवलोकन", "users-access":"उपयोगकर्ता और पहुँच प्रबंधन", users:"उपयोगकर्ता", roles:"भूमिकाएँ और अनुमतियाँ", workspaces:"कार्यस्थान", "ai-management":"AI प्रबंधन", "feature-capability":"सुविधा और क्षमता प्रबंधन", knowledge:"ज्ञान प्रबंधन", security:"सुरक्षा प्रबंधन", approvals:"अनुमोदन और अनुरोध प्रबंधन", plugins:"प्लगइन और एकीकरण प्रबंधन", "ai-operations":"AI संचालन प्रबंधन", "diagnostics-evaluation":"निदान और मूल्यांकन", notifications:"सूचना प्रबंधन", dependencies:"निर्भरता प्रबंधन", "backup-recovery":"बैकअप और पुनर्प्राप्ति", audit:"ऑडिट और गतिविधि प्रबंधन", "system-config":"सिस्टम कॉन्फ़िगरेशन प्रबंधन", reports:"रिपोर्ट और विश्लेषण", "page-management":"पेज और नेविगेशन प्रबंधन" }
};

const chatTranslations = {
  en: { "chat-welcome":"Hello! 👋 I am your Universal AI Assistant. How can I help you today?", "chat-new":"New Chat", "chat-history":"Chat History", "chat-login-save":"Log in to save and access your conversations.", "chat-loading":"Loading history...", "chat-empty":"No saved conversations yet.", "chat-saved":"Your chats are saved to your account.", "chat-public":"Public mode · Chats are not saved.", "chat-title":"AI Chat", "chat-workspace":"Personal workspace", "chat-public-title":"Public chat", "chat-profile":"AI Profile", "chat-default-profile":"Default Assistant", "chat-login-profile":"Log in to use AI Profiles.", "chat-no-profiles":"No enabled profiles available.", "chat-response-language":"Response Language", "chat-auto":"Auto Detect", "chat-delete":"Delete conversation" },
  mr: { "chat-welcome":"नमस्कार! 👋 मी तुमचा Universal AI Assistant आहे. आज मी तुम्हाला कशी मदत करू शकतो?", "chat-new":"नवीन चॅट", "chat-history":"चॅट इतिहास", "chat-login-save":"संभाषणे जतन करण्यासाठी आणि पाहण्यासाठी लॉग इन करा.", "chat-loading":"इतिहास लोड होत आहे...", "chat-empty":"अद्याप जतन केलेली संभाषणे नाहीत.", "chat-saved":"तुमची संभाषणे तुमच्या खात्यात जतन केली जातात.", "chat-public":"सार्वजनिक मोड · संभाषणे जतन होत नाहीत.", "chat-title":"AI चॅट", "chat-workspace":"वैयक्तिक कार्यक्षेत्र", "chat-public-title":"सार्वजनिक चॅट", "chat-profile":"AI प्रोफाइल", "chat-default-profile":"डीफॉल्ट सहाय्यक", "chat-login-profile":"AI प्रोफाइल वापरण्यासाठी लॉग इन करा.", "chat-no-profiles":"सध्या सक्षम AI प्रोफाइल उपलब्ध नाहीत.", "chat-response-language":"उत्तराची भाषा", "chat-auto":"स्वयंचलित ओळख", "chat-delete":"संभाषण हटवा" },
  hi: { "chat-welcome":"नमस्ते! 👋 मैं आपका Universal AI Assistant हूँ। आज मैं आपकी कैसे मदद कर सकता हूँ?", "chat-new":"नई चैट", "chat-history":"चैट इतिहास", "chat-login-save":"अपनी बातचीत सहेजने और देखने के लिए लॉग इन करें।", "chat-loading":"इतिहास लोड हो रहा है...", "chat-empty":"अभी तक कोई सहेजी गई बातचीत नहीं है।", "chat-saved":"आपकी चैट आपके खाते में सहेजी जाती हैं।", "chat-public":"सार्वजनिक मोड · चैट सहेजी नहीं जातीं।", "chat-title":"AI चैट", "chat-workspace":"व्यक्तिगत कार्यक्षेत्र", "chat-public-title":"सार्वजनिक चैट", "chat-profile":"AI प्रोफ़ाइल", "chat-default-profile":"डिफ़ॉल्ट सहायक", "chat-login-profile":"AI प्रोफ़ाइल उपयोग करने के लिए लॉग इन करें।", "chat-no-profiles":"कोई सक्षम AI प्रोफ़ाइल उपलब्ध नहीं है।", "chat-response-language":"उत्तर की भाषा", "chat-auto":"स्वचालित पहचान", "chat-delete":"बातचीत हटाएँ" }
};

export const translations = Object.fromEntries(["en", "mr", "hi"].map((language) => [
  language,
  { ...baseTranslations[language], ...menuTranslations[language], ...chatTranslations[language] }
]));

export function translate(key, language = "en") {
  return translations[language]?.[key] || translations.en[key] || key;
}
