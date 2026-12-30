import type { ComplaintLanguage, IssueCategory, UrgencyLevel } from '../types';

const CATEGORY_TEXT: Record<ComplaintLanguage, Record<IssueCategory, string>> = {
  en: {
    pipe_leak: 'Pipe Leak',
    drain_overflow: 'Drain Overflow',
    open_drain: 'Open Drain',
    water_body_garbage: 'Garbage in Water Body / Canal',
    other: 'Water / Sanitation Issue',
  },
  hi: {
    pipe_leak: 'पाइप रिसाव (Pipe Leak)',
    drain_overflow: 'नाली ओवरफ्लो (Drain Overflow)',
    open_drain: 'खुला नाला / मैनहोल (Open Drain)',
    water_body_garbage: 'जल स्रोत / नाले में कचरा',
    other: 'जल / स्वच्छता समस्या',
  },
  mr: {
    pipe_leak: 'पाइप गळती (Pipe Leak)',
    drain_overflow: 'गटार ओव्हरफ्लो (Drain Overflow)',
    open_drain: 'उघडे गटार / चेंबर (Open Drain)',
    water_body_garbage: 'पाणवठ्याजवळ / नाल्यात कचरा',
    other: 'पाणी / स्वच्छता समस्या',
  },
};

const URGENCY_TEXT: Record<ComplaintLanguage, Record<UrgencyLevel, string>> = {
  en: {
    high: 'High (Urgent attention needed)',
    medium: 'Medium (Prompt scheduling needed)',
    low: 'Low (Routine maintenance)',
  },
  hi: {
    high: 'उच्च (तत्काल ध्यान आवश्यक)',
    medium: 'मध्यम (शीघ्र सुधार आवश्यक)',
    low: 'निम्न (नियमित रखरखाव)',
  },
  mr: {
    high: 'उच्च (तातडीची दखल आवश्यक)',
    medium: 'मध्यम (लवकर दुरुस्ती आवश्यक)',
    low: 'कमी (नियमित देखभाल)',
  },
};

export interface DraftParams {
  language: ComplaintLanguage;
  category: IssueCategory;
  urgency: UrgencyLevel;
  latitude: number;
  longitude: number;
  reason: string;
  note?: string;
}

export function generateComplaintDraft(params: DraftParams): string {
  const { language, category, urgency, latitude, longitude, reason, note } = params;
  const coords = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
  const mapLink = `https://www.openstreetmap.org/?mlat=${latitude.toFixed(5)}&mlon=${longitude.toFixed(5)}#map=17/${latitude.toFixed(5)}/${longitude.toFixed(5)}`;
  const cleanNote = note?.trim();

  if (language === 'hi') {
    const noteLine = cleanNote ? `\nअतिरिक्त जानकारी: ${cleanNote}` : '';
    return `विषय: ${CATEGORY_TEXT.hi[category]} की शिकायत – ${URGENCY_TEXT.hi[urgency]}

महोदय / महोदया,

मैं आपका ध्यान निम्नलिखित जल / नाली संबंधी समस्या की ओर आकर्षित करना चाहता/चाहती हूँ:

• समस्या का प्रकार: ${CATEGORY_TEXT.hi[category]}
• प्राथमिकता स्तर: ${URGENCY_TEXT.hi[urgency]}
• स्थान निर्देशांक (Coordinates): ${coords}
• मानचित्र लिंक: ${mapLink}
• संक्षिप्त कारण: ${reason}${noteLine}

कृपया इस स्थान की शीघ्र जांच कर आवश्यक मरम्मत / सफाई कार्य कराने की कृपा करें।

धन्यवाद,
एक जागरूक नागरिक
(FixFlow के माध्यम से तैयार ड्राफ्ट — कृपया भेजने से पहले जांच लें)`;
  }

  if (language === 'mr') {
    const noteLine = cleanNote ? `\nअतिरिक्त माहिती: ${cleanNote}` : '';
    return `विषय: ${CATEGORY_TEXT.mr[category]} बाबत तक्रार – ${URGENCY_TEXT.mr[urgency]}

महोदय / महोदया,

आपले लक्ष खालील पाणी / गटार संबंधी समस्येकडे वेधू इच्छितो/इच्छिते:

• समस्येचा प्रकार: ${CATEGORY_TEXT.mr[category]}
• प्राधान्य पातळी: ${URGENCY_TEXT.mr[urgency]}
• ठिकाणाचे निर्देशांक (Coordinates): ${coords}
• नकाशा लिंक: ${mapLink}
• संक्षिप्त कारण: ${reason}${noteLine}

कृपया संबंधित ठिकाणाची लवकरात लवकर पाहणी करून आवश्यक दुरुस्ती / स्वच्छतेची कार्यवाही करावी, ही विनंती.

आपला/आपली नम्र,
एक जागरूक नागरिक
(FixFlow द्वारे तयार केलेला मसुदा — पाठवण्यापूर्वी कृपया तपासून घ्या)`;
  }

  const noteLine = cleanNote ? `\nAdditional note: ${cleanNote}` : '';
  return `Subject: Request to inspect ${CATEGORY_TEXT.en[category]} (${URGENCY_TEXT.en[urgency]})

Dear Sir / Madam,

I am writing to report a water / drainage issue that requires inspection at the following location:

• Category: ${CATEGORY_TEXT.en[category]}
• Priority Level: ${URGENCY_TEXT.en[urgency]}
• Coordinates: ${coords}
• Map Link: ${mapLink}
• Assessment Summary: ${reason}${noteLine}

Could your team please inspect this spot and arrange the necessary repair or cleanup as soon as convenient?

Thank you for your time and assistance.

Sincerely,
A local resident
(Draft prepared via FixFlow — please review before submitting)`;
}
