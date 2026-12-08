import type { LegalChrome, LegalDoc } from "./types";

/**
 * Legal texts in English (same variables as ca.ts). Courtesy translation:
 * in case of discrepancy, the Spanish version prevails.
 */

export const chrome: LegalChrome = {
  draftTitle: "Draft pending review",
  draftBody:
    "This text is a draft. Details marked [PENDENT] will be completed before the final version. This English version is a courtesy translation; the Spanish version prevails.",
  updated: "Last updated",
  version: "Version",
  back: "Back to home",
  otherDocs: "Other legal texts",
  pending: {
    holder: "[PENDENT: owner (name or company name)]",
    nif: "[PENDENT: tax ID (NIF)]",
    address: "[PENDENT: registered address]",
    registry: "[PENDENT: company registry details]",
    jurisdiction: "[PENDENT: city of the courts]",
    hosting: "[PENDENT: hosting provider and country]",
  },
};

export const legalNotice: LegalDoc = {
  title: "Legal notice",
  description: "Identification of the owner of Taula Plena and terms of use of the website.",
  sections: [
    {
      h: "1. Website owner",
      blocks: [
        "In accordance with article 10 of Spanish Law 34/2002 on information society services and e-commerce (LSSI), this website and the Taula Plena service are owned by:",
        {
          list: [
            "Owner: {{holder}}",
            "Tax ID (NIF): {{nif}}",
            "Address: {{address}}",
            "Registry details: {{registry}}",
            "Contact email: {{email}}",
          ],
        },
      ],
    },
    {
      h: "2. Purpose",
      blocks: [
        "Taula Plena is booking management software for restaurants (booking widget, management dashboard, guest communications and related tools). This notice governs access to and use of the public website. Restaurants' subscription to the service is governed by the Terms of service.",
      ],
    },
    {
      h: "3. Terms of use",
      blocks: [
        "Access to the website is free and implies acceptance of this notice. Users agree to use it lawfully, not to introduce malicious software, not to attempt to access restricted areas without authorisation and not to use it to send unsolicited communications.",
      ],
    },
    {
      h: "4. Intellectual and industrial property",
      blocks: [
        "The texts, design, code, the “Taula Plena” brand and the other elements of the website belong to the owner or to third parties who have authorised their use. They may not be reproduced, distributed or transformed without authorisation, except for personal and private use. The names and brands of the restaurants using the service belong to their owners.",
      ],
    },
    {
      h: "5. Liability",
      blocks: [
        "The owner works to keep the information accurate and the site available, but cannot guarantee it will be free of errors or interruptions. Each restaurant's information (opening hours, menus, prices, availability) is published by the restaurant itself, which is responsible for it. The owner is not liable for the content of third-party sites linked from this website.",
      ],
    },
    {
      h: "6. Data protection and cookies",
      blocks: [
        "The processing of personal data is described in the Privacy policy. This site only uses strictly necessary technical cookies (session and security), which do not require consent; we do not use advertising or third-party analytics cookies.",
      ],
    },
    {
      h: "7. Governing law",
      blocks: [
        "This notice is governed by Spanish law. Any dispute shall be submitted to the courts that have jurisdiction by law; for consumers, those of their place of residence.",
      ],
    },
  ],
};

export const terms: LegalDoc = {
  title: "Terms of service",
  description: "General terms and conditions of Taula Plena for restaurants.",
  sections: [
    {
      h: "1. Parties and purpose",
      blocks: [
        "These terms govern the relationship between {{holder}} (tax ID {{nif}}, address {{address}}), owner of Taula Plena (“Taula Plena”), and the professional or business that creates an account to manage one or more venues (“the Restaurant”).",
        "Taula Plena provides, as software as a service, a booking system that includes: a booking widget for the Restaurant's website, a management dashboard (bookings, floor plan, guests, team), automatic guest communications, campaigns, analytics and, if the Restaurant enables it, deposits or card guarantees through Stripe.",
        "The service is intended for businesses only. Whoever accepts these terms declares that they are authorised to bind the Restaurant.",
      ],
    },
    {
      h: "2. Sign-up and account",
      blocks: [
        "To use the service you must create an account with accurate details and keep them up to date. The Restaurant is responsible for keeping its credentials safe, for the actions of the users it invites to its team and for revoking access for anyone who no longer works there.",
        "By creating the account, the Restaurant accepts these terms and the Data processing agreement, which forms part of them as an annex.",
      ],
    },
    {
      h: "3. Free trial and price",
      blocks: [
        "The service can be tried free of charge, without a card, for the period stated at sign-up. Taula Plena does not charge per-booking commissions.",
        "Before the trial ends, Taula Plena will inform the Restaurant of the price and terms of the relevant plan. No charge will be made unless the Restaurant expressly accepts it. Prices exclude VAT and the cost of any SMS or WhatsApp campaign messages, which will be quoted separately.",
      ],
    },
    {
      h: "4. The Restaurant's obligations",
      blocks: [
        {
          list: [
            "Use the service lawfully and not use it to send marketing communications without the recipients' consent.",
            "Publish accurate information about the venue, availability and booking conditions (including deposits, guarantees and cancellation) and honour them towards its guests.",
            "Comply with data protection law as controller of its guests' data, in particular the duty to inform and, where required, obtain consent.",
            "Not attempt to access other restaurants' data or interfere with the operation of the service.",
          ],
        },
      ],
    },
    {
      h: "5. Payments by the Restaurant's guests",
      blocks: [
        "Deposits and card guarantees are processed by Stripe. Taula Plena does not store card details. The Restaurant sets and applies these conditions to its guests and is responsible for any resulting refunds and claims.",
      ],
    },
    {
      h: "6. Availability and support",
      blocks: [
        "Taula Plena uses reasonable means to keep the service available and working properly, makes backups and applies appropriate security measures. There may be interruptions for maintenance, which we will try to schedule outside service hours, or for reasons beyond our control. Support is provided by email at {{email}}.",
        "Taula Plena may improve and change the service's features. If a change removes an essential feature, it will give reasonable notice.",
      ],
    },
    {
      h: "7. Data and data protection",
      blocks: [
        "The Restaurant's guest data belongs to the Restaurant, which is the data controller. Taula Plena acts as processor under the Data processing agreement.",
        "The Restaurant may export its guests and bookings at any time. Account users' data (name, email, access logs) is processed by Taula Plena as controller, as described in the Privacy policy.",
      ],
    },
    {
      h: "8. Intellectual property",
      blocks: [
        "Taula Plena retains all rights in the software, brand and documentation. The Restaurant receives a non-exclusive, non-transferable right of use while the contract is in force. The Restaurant retains the rights in its content (logo, photos, texts) and authorises Taula Plena to use it solely to provide the service.",
      ],
    },
    {
      h: "9. Liability",
      blocks: [
        "Taula Plena is liable for damage caused by wilful or negligent breach of its obligations. Except in cases of wilful misconduct or gross negligence, Taula Plena's total liability is limited to the amount paid by the Restaurant in the twelve months before the event giving rise to it, and excludes loss of profit and indirect damage. During the free trial, the service is provided as is.",
      ],
    },
    {
      h: "10. Term, cancellation and end of service",
      blocks: [
        "The contract is open-ended with no minimum term. The Restaurant may cancel at any time by writing to {{email}} or from the dashboard when available. Taula Plena may terminate the contract with thirty days' notice, or immediately in the event of serious breach (for example, spam or non-payment).",
        "When the contract ends, the Restaurant has thirty days to export its data. After that, Taula Plena will delete it or, at the Restaurant's request, return it, except for data that must be kept by law.",
      ],
    },
    {
      h: "11. Changes",
      blocks: [
        "Taula Plena may amend these terms. Material changes will be notified by email thirty days in advance; if the Restaurant does not agree, it may cancel before they take effect.",
      ],
    },
    {
      h: "12. Governing law and jurisdiction",
      blocks: [
        "These terms are governed by Spanish law. Any dispute shall be submitted to the courts of {{jurisdiction}}.",
      ],
    },
  ],
};

export const dpa: LegalDoc = {
  title: "Data processing agreement",
  description:
    "Agreement between the restaurant (controller) and Taula Plena (processor) under article 28 GDPR.",
  sections: [
    {
      h: "1. Parties",
      blocks: [
        "On the one hand, the Restaurant that accepts this agreement when creating its Taula Plena account, as data controller (“the Controller”). On the other, {{holder}}, tax ID {{nif}}, address {{address}}, owner of Taula Plena, as data processor (“the Processor”).",
        "This agreement forms part of the Terms of service and complies with article 28 of Regulation (EU) 2016/679 (GDPR) and Spanish Organic Law 3/2018 (LOPDGDD).",
      ],
    },
    {
      h: "2. Subject matter, duration, nature and purpose",
      blocks: [
        "The Processor will process the personal data needed to provide the Controller with the booking management service described in the Terms of service: receiving and managing bookings, sending service communications (confirmations, reminders, reconfirmations), managing the floor and guest profiles, collecting deposits or guarantees, sending the campaigns the Controller decides on and producing statistics for the Controller.",
        "Processing operations: collection, recording, organisation, storage, consultation, alteration, disclosure by transmission to the listed sub-processors, erasure and destruction.",
        "The agreement lasts while the Controller uses the service. On termination, section 8 applies.",
      ],
    },
    {
      h: "3. Data and data subjects",
      blocks: [
        {
          list: [
            "Guests and people who book: first and last name, email, phone, language, booking date and time, party size, occasion, notes, visit history, tags, preferences and marketing consents.",
            "Food allergies and intolerances, provided voluntarily by the guest, which may be health data (article 9 GDPR). They are processed only to prepare the visit safely.",
            "Payment data: only the transaction reference; card details are processed directly by Stripe.",
            "The Controller's staff: name, email, role and access logs.",
          ],
        },
      ],
    },
    {
      h: "4. The Processor's obligations",
      blocks: [
        {
          list: [
            "Process the data only to provide the service and on the Controller's documented instructions, which are this agreement and the configuration it sets in the dashboard. If it considers an instruction infringes the law, it will inform the Controller immediately.",
            "Not use the data for its own purposes or disclose it to third parties, except to authorised sub-processors or where required by law.",
            "Ensure that persons authorised to process the data have committed to confidentiality.",
            "Apply the security measures of article 32 GDPR: encryption in transit (HTTPS), hashed passwords, role-based access control, separation of each restaurant's data, backups and security event logging.",
            "Help the Controller respond to requests to exercise the rights of access, rectification, erasure, objection, restriction and portability, with tools in the dashboard (guest profile, export and deletion). If a data subject contacts the Processor, it will forward the request without delay.",
            "Notify the Controller without undue delay, and in any case within 48 hours, of any personal data breach it becomes aware of, with the information available to document and report it.",
            "Assist the Controller, where applicable, with data protection impact assessments and prior consultations.",
            "Make available to the Controller the information needed to demonstrate compliance with this agreement and allow reasonable audits, with prior notice and at the Controller's expense.",
            "Keep a record of the processing activities carried out on behalf of the Controller.",
          ],
        },
      ],
    },
    {
      h: "5. The Controller's obligations",
      blocks: [
        {
          list: [
            "Have a legal basis for the processing and inform its guests (the widget links to a privacy policy identifying it as controller).",
            "Obtain consent for marketing communications (the widget and imports record it) and honour unsubscribes.",
            "Enter only the data needed and ensure its team uses the service properly.",
          ],
        },
      ],
    },
    {
      h: "6. Sub-processors",
      blocks: [
        "The Controller gives the Processor general authorisation to engage the following sub-processors, needed to provide the service:",
        {
          list: [
            "Hosting of servers and backups: {{hosting}}.",
            "Email delivery: Resend (Resend, Inc.), sending from the European Union region.",
            "Card payments, if the Controller enables deposits or guarantees: Stripe Payments Europe, Ltd.",
            "SMS and WhatsApp, if the Controller runs campaigns on these channels: Twilio Ireland Ltd.",
            "AI booking assistant, only if the Controller enables it: the model provider shown in the dashboard.",
          ],
        },
        "The Processor will inform the Controller of any change of sub-processors at least fifteen days in advance; the Controller may object and, if there is no alternative, terminate the agreement. The Processor will impose the same data protection obligations on each sub-processor.",
      ],
    },
    {
      h: "7. International transfers",
      blocks: [
        "If a sub-processor processes data outside the European Economic Area, the transfer will be made with appropriate safeguards: an adequacy decision (such as the EU-US Data Privacy Framework, if the provider is certified) or the European Commission's standard contractual clauses.",
      ],
    },
    {
      h: "8. End of the service",
      blocks: [
        "When the service ends, the Controller may export the data for thirty days. The Processor will then delete it, including copies, within ninety days at most (the backup rotation period), except data it must keep blocked by law while liabilities may arise.",
      ],
    },
    {
      h: "9. Contact",
      blocks: [
        "For any question about this agreement or data protection: {{email}}. Agreement version: {{version}}.",
      ],
    },
  ],
};

export function privacy(venue: boolean): LegalDoc {
  if (venue) {
    return {
      title: "Privacy policy",
      description: "How the restaurant you are booking with processes your data.",
      sections: [
        {
          h: "Data controller",
          blocks: [
            "The controller of your data is {{venue}}{{venueDetails}}. Taula Plena ({{holder}}) provides the booking service and acts as data processor on the restaurant's behalf.",
          ],
        },
        {
          h: "What data we process and why",
          blocks: [
            {
              list: [
                "Managing your booking: name, email, phone, party size, date, allergies, occasion and notes. Legal basis: performing the booking you request.",
                "Booking notices: confirmation, reminder, reconfirmation and changes by email, SMS or WhatsApp. Legal basis: performing the booking.",
                "Allergies and intolerances: only to prepare your visit safely. You provide them voluntarily and with your explicit consent.",
                "Marketing (news, offers, events): only if you tick the corresponding box. Legal basis: your consent, which you can withdraw at any time.",
                "Payments and guarantees: if the booking requires a deposit or card guarantee, the payment is processed by Stripe; we do not store your card details.",
              ],
            },
          ],
        },
        {
          h: "Retention",
          blocks: [
            "We keep booking data while you are a guest of the restaurant and for the applicable legal periods. Marketing data, until you withdraw your consent.",
          ],
        },
        {
          h: "Recipients",
          blocks: [
            "We do not share your data with third parties unless required by law. We use providers that process data on the restaurant's behalf (hosting, email and message delivery, payments) with the safeguards required by the GDPR.",
          ],
        },
        {
          h: "Your rights",
          blocks: [
            "You can exercise your rights of access, rectification, erasure, objection, restriction and portability, and withdraw your consent, by contacting {{venue}}. Every marketing email includes an unsubscribe link. You can also complain to the Spanish Data Protection Agency (aepd.es) or the Catalan Data Protection Authority (apdcat.gencat.cat).",
          ],
        },
      ],
    };
  }
  return {
    title: "Privacy policy",
    description: "How Taula Plena processes personal data.",
    sections: [
      {
        h: "1. Who we are",
        blocks: [
          "Taula Plena is owned by {{holder}} (tax ID {{nif}}, address {{address}}). For any privacy matter, write to {{email}}.",
          "This policy explains how we process data as controller (website visitors, people who contact us and restaurant account users) and how we process it as processor when you book at a restaurant that uses Taula Plena.",
        ],
      },
      {
        h: "2. Contact form",
        blocks: [
          "We process your name, restaurant, email, phone (optional) and message to reply to you and, if you ask, prepare a proposal. Legal basis: your consent when sending the form and the pre-contractual steps you request. We keep the message as long as needed to help you and, at most, one year if no business relationship follows.",
        ],
      },
      {
        h: "3. Restaurant accounts",
        blocks: [
          "For dashboard users we process the name, email, hashed password or Google link, team role and access and security logs. Purposes: providing the service, keeping the account secure, sending service communications (verification, password recovery, invitations) and billing. Legal basis: performance of the contract and, for security, legitimate interest. We keep the data while the account is active and then for the legal periods.",
          "We also store the date and version of the terms and data processing agreement accepted at sign-up, as proof of acceptance.",
        ],
      },
      {
        h: "4. If you booked at a restaurant",
        blocks: [
          "The controller of your booking data is the restaurant. Taula Plena processes it on the restaurant's behalf as processor, under the data processing agreement we sign with each restaurant. The restaurant's privacy policy is linked from the booking form. To exercise your rights, contact the restaurant; if you write to us, we will pass your request on.",
        ],
      },
      {
        h: "5. Recipients and providers",
        blocks: [
          "We do not sell or share data. We use providers that process it on our behalf: hosting ({{hosting}}), email delivery (Resend), payments (Stripe), SMS and WhatsApp (Twilio) and Google sign-in (Google Ireland Ltd.), under processing agreements and, where needed, standard contractual clauses for international transfers.",
        ],
      },
      {
        h: "6. Cookies",
        blocks: [
          "We only use technical cookies needed for the session and security. We do not use advertising or third-party analytics cookies.",
        ],
      },
      {
        h: "7. Your rights",
        blocks: [
          "You can exercise your rights of access, rectification, erasure, objection, restriction and portability, and withdraw your consent, by writing to {{email}}. If you think we have not handled your request properly, you can complain to the Spanish Data Protection Agency (aepd.es) or the Catalan Data Protection Authority (apdcat.gencat.cat).",
        ],
      },
    ],
  };
}
