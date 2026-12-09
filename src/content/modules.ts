import { CheckInputType, ReportCategory } from '../lib/rules/types';

export interface ModuleSection {
  id: string;
  heading: string;
  body: string;
  keyTakeaway: string;
}

export interface LearningModule {
  id: string;
  title: string;
  shortTitle: string;
  category: ReportCategory;
  readMinutes: number;
  summary: string;
  checkerExample: {
    inputType: CheckInputType;
    content: string;
    senderAddress?: string;
    label: string;
  };
  sections: ModuleSection[];
}

export const LEARNING_MODULES: LearningModule[] = [
  {
    id: 'mod-phishing-links',
    title: 'Spotting Phishing Links',
    shortTitle: 'Phishing Links',
    category: 'Phishing',
    readMinutes: 4,
    summary:
      'Learn how to read a URL right-to-left, identify lookalike domains, spot dangerous extensions, and avoid hidden redirects.',
    checkerExample: {
      inputType: 'url',
      content: 'http://sbi-kyc-verify-update.xyz/retail/login?session=89421',
      label: 'Test a fake SBI KYC phishing URL',
    },
    sections: [
      {
        id: 'p1',
        heading: 'Read the Real Root Domain Right-to-Left',
        body: 'In a web address, everything before the first single "/" is the host, and the actual owner is the last two labels before the slash (or three for .co.in / .gov.in). In "onlinesbi.verify-account.xyz", the true owner is "verify-account.xyz", not SBI.',
        keyTakeaway: 'Always locate the domain right before the first single "/"—subdomains can say anything.',
      },
      {
        id: 'p2',
        heading: 'Watch for Lookalike Spelling & Punycode',
        body: 'Attackers register domains like "arnazon.in" ("rn" looks like "m"), "paypa1.com" ("1" instead of "l"), or internationalized "xn--" punycode addresses that render Cyrillic letters identical to Latin text.',
        keyTakeaway: 'Inspect every letter carefully, especially "m/rn", "o/0", "l/1", and any "xn--" prefix.',
      },
      {
        id: 'p3',
        heading: 'Why HTTPS Alone Does Not Prove Legitimacy',
        body: 'The padlock icon only means traffic between your phone and the site is encrypted—scammers easily obtain free SSL certificates for fake sites. Absence of HTTPS (plain http://) is a red flag, while HTTPS alone is never proof of trust.',
        keyTakeaway: 'Plain HTTP is risky, but HTTPS only guarantees encryption—not that the site is genuine.',
      },
      {
        id: 'p4',
        heading: 'Shortened Links & "@" Redirect Tricks',
        body: 'URL shorteners like bit.ly or tinyurl hide where a link goes until it loads. Similarly, an "@" sign inside a URL (https://hdfcbank.com@evil.top) makes browsers ignore the trusted part before "@" and open evil.top.',
        keyTakeaway: 'Never enter banking credentials after clicking a shortened link or a URL containing "@".',
      },
      {
        id: 'p5',
        heading: 'Go Direct Instead of Clicking Links',
        body: 'When you receive an alert about a delivery, bank account, or refund, close the message and open the official app or type the official domain yourself from a bookmark.',
        keyTakeaway: 'Bookmark official bank and government portals; never log in from an SMS or email link.',
      },
    ],
  },
  {
    id: 'mod-upi-scams',
    title: 'UPI & Payment Scams',
    shortTitle: 'UPI & Payments',
    category: 'UPI Fraud',
    readMinutes: 4,
    summary:
      'Understand the golden rule of UPI PINs, fake collect requests, QR code refund traps, and marketplace buyer scams.',
    checkerExample: {
      inputType: 'message',
      content:
        'Hi, I am sending Rs. 8,500 advance for your OLX sofa via PhonePe. Please accept the collect request and enter UPI PIN to receive money immediately.',
      label: 'Test a fake OLX UPI collect-request scam',
    },
    sections: [
      {
        id: 'u1',
        heading: 'The Golden Rule: PIN Is Only for Sending Money',
        body: 'On UPI (GPay, PhonePe, Paytm, BHIM), receiving money requires ZERO action on your part—no PIN, no QR scan, and no approval prompt. Whenever a screen asks for your UPI PIN, money is leaving your bank account.',
        keyTakeaway: 'Never enter your UPI PIN or scan a QR code to receive a payment, refund, or cashback.',
      },
      {
        id: 'u2',
        heading: 'How Fake Collect Requests Trick Sellers',
        body: 'On OLX, Quikr, or Facebook Marketplace, fraudsters pose as eager buyers (often claiming to be defence personnel) and send a UPI "Collect Request" labeled "Receive ₹5,000". Approving it debits ₹5,000 from your account.',
        keyTakeaway: 'Read the action verb on the UPI prompt—if it asks for your PIN, it is a debit request.',
      },
      {
        id: 'u3',
        heading: 'Fake Payment Screenshot & SMS Spoofing',
        body: 'Scammers use generator apps to create realistic-looking GPay/PhonePe "Payment Successful" screens or send normal mobile SMS formatted like bank credit alerts.',
        keyTakeaway: 'Verify incoming payments strictly inside your own bank or UPI app transaction history.',
      },
      {
        id: 'u4',
        heading: 'Fake Customer Care Numbers on Search Engines',
        body: 'When a UPI transfer fails, searching Google for "Paytm helpline" or "PhonePe refund number" can surface scammer-edited listings. Fake agents then send collect links or ask you to install screen-sharing apps.',
        keyTakeaway: 'Only contact support from inside the official UPI app Help section—never from search snippets.',
      },
      {
        id: 'u5',
        heading: 'What to Do Within the Golden Hour',
        body: 'If money is fraudulently debited via UPI, immediately call 1930 (National Cyber Crime Helpline), report on cybercrime.gov.in, and freeze your UPI/bank channel via your bank helpline to improve chances of lien-marking the funds.',
        keyTakeaway: 'Report UPI fraud within the first hour at 1930 and cybercrime.gov.in with the UTR number.',
      },
    ],
  },
  {
    id: 'mod-fake-kyc',
    title: 'Fake KYC & Bank Calls/SMS',
    shortTitle: 'Fake KYC & Calls',
    category: 'Banking Scam',
    readMinutes: 5,
    summary:
      'Recognize fake PAN/KYC expiry notices, SIM swap threats, screen-sharing app traps, and spoofed bank emails.',
    checkerExample: {
      inputType: 'email',
      senderAddress: 'sbi.kyc.helpdesk@gmail.com',
      content:
        'Dear Customer, URGENT!! Your SBI PAN Card KYC expired today. Update immediately within 24 hours at http://onlinesbi-kyc-update.top/pan or your account will be blocked. For assistance install AnyDesk.',
      label: 'Test a fake SBI KYC email with AnyDesk request',
    },
    sections: [
      {
        id: 'k1',
        heading: 'How Banks Actually Handle KYC Updates',
        body: 'RBI-regulated banks allow Re-KYC through official mobile banking apps, net banking portals, registered email, or visiting your branch. Banks never threaten instant same-day account freezing via a random SMS link.',
        keyTakeaway: 'Verify KYC status directly inside your official banking app or at your branch.',
      },
      {
        id: 'k2',
        heading: 'The Remote Access & APK Trap',
        body: 'Fraudsters posing as bank officers ask you to install AnyDesk, TeamViewer, QuickSupport, or a WhatsApp ".apk" file (like "SBI_KYC_Update.apk"). These tools read your screen and forward SMS OTPs directly to the attacker.',
        keyTakeaway: 'Never install screen-sharing apps or APK files sent over WhatsApp or SMS.',
      },
      {
        id: 'k3',
        heading: 'Spotting Fake Sender Addresses & SMS Headers',
        body: 'Official Indian transactional SMS messages use registered DLT headers (like VM-SBIINB or AD-HDFCBK) rather than standard 10-digit mobile numbers (+91 98...). Official bank emails never come from @gmail.com or @yahoo.com.',
        keyTakeaway: 'A 10-digit personal mobile number or free Gmail address claiming to be your bank is a scam.',
      },
      {
        id: 'k4',
        heading: 'FASTag, Electricity & Gas KYC Scams',
        body: 'Scammers send urgent texts claiming your electricity will be disconnected at 9:30 PM tonight or your FASTag will be blacklisted unless you call a private mobile number and pay ₹10 via a link.',
        keyTakeaway: 'The "₹10 verification payment" captures your card/UPI details or installs a malicious app.',
      },
      {
        id: 'k5',
        heading: 'Safe Verification Habit: Hang Up & Call Back',
        body: 'Caller ID can be spoofed to show a bank number. If someone calls claiming suspicious activity or KYC expiry, hang up, wait a minute, and call the toll-free number printed on the back of your debit/credit card.',
        keyTakeaway: 'Always initiate verification calls yourself using the number on the back of your card.',
      },
    ],
  },
  {
    id: 'mod-social-engineering',
    title: 'Social Engineering & Urgency Tricks',
    shortTitle: 'Social Engineering',
    category: 'Social Media Scam',
    readMinutes: 5,
    summary:
      'Spot psychological manipulation tactics—from "digital arrest" threats and fake courier seizures to WhatsApp part-time task jobs.',
    checkerExample: {
      inputType: 'message',
      content:
        'FINAL NOTICE!! Your FedEx parcel was seized by Customs Department with illegal items. Arrest warrant issued. Legal action and digital arrest within 2 hours unless you verify immediately at https://bit.ly/customs-verify-in',
      label: 'Test a "digital arrest" customs threat message',
    },
    sections: [
      {
        id: 's1',
        heading: 'Why Urgency Hijacks Careful Thinking',
        body: 'Scammers manufacture countdowns ("within 2 hours", "tonight at 9 PM", "account suspended") to trigger fight-or-flight stress so you skip checking with family or verifying on official sites.',
        keyTakeaway: 'Artificial urgency is the single strongest indicator of a social engineering attack.',
      },
      {
        id: 's2',
        heading: 'The "Digital Arrest" & Fake Police/Customs Scam',
        body: 'Scammers call claiming a courier parcel in your name contains illegal goods, then connect you on video to fake police/CBI officers who demand you stay on camera ("digital arrest") and transfer money for "RBI verification". No Indian law enforcement agency conducts digital arrests.',
        keyTakeaway: 'Police, CBI, and Customs NEVER conduct video "digital arrests" or demand verification transfers.',
      },
      {
        id: 's3',
        heading: 'Part-Time Task & Prepaid Job Scams',
        body: 'WhatsApp or Telegram messages offer ₹3,000–₹8,000 daily for liking YouTube videos or rating hotels. After paying a small ₹150–₹500 initial payout to earn trust, they demand escalating "prepaid task deposits" and lock your funds.',
        keyTakeaway: 'Legitimate employers never require you to deposit money to unlock salary or task payouts.',
      },
      {
        id: 's4',
        heading: 'Impersonating Friends, Bosses, or Family on WhatsApp',
        body: 'Attackers copy a colleague or relative profile photo onto a new number and ask for an urgent UPI transfer ("My UPI is stuck, hospital emergency, will return tonight").',
        keyTakeaway: 'Always voice-call the person on their previously saved number before transferring money.',
      },
      {
        id: 's5',
        heading: 'The Pause-Verify-Protect Routine',
        body: 'Before acting on any high-emotion message (fear, greed, or panic): pause for two minutes, verify through an independent channel, and talk to a trusted friend or family member.',
        keyTakeaway: 'Isolation helps scammers win—pausing and checking with someone breaks the spell.',
      },
    ],
  },
  {
    id: 'mod-passwords-otp',
    title: 'Safe Password & OTP Habits',
    shortTitle: 'Passwords & OTPs',
    category: 'Banking Scam',
    readMinutes: 4,
    summary:
      'Build resilient passphrases, protect OTPs from accidental forwarding, enable 2FA properly, and lock down SIM & UPI security.',
    checkerExample: {
      inputType: 'message',
      content:
        'Dear User, to reverse an unauthorized Rs. 14,999 debit on your credit card, share your OTP and CVV immediately or enter card number at http://185.44.19.20/card-cancel.',
      label: 'Test an OTP & CVV theft message',
    },
    sections: [
      {
        id: 'o1',
        heading: 'Never Share OTPs—Even to "Cancel" a Transaction',
        body: 'A common trick is claiming an unauthorized payment happened and asking for the OTP "to cancel it". In reality, that OTP authorizes the fraudulent charge or logs the attacker into your account.',
        keyTakeaway: 'Read the full OTP SMS carefully—it always states what action the code approves.',
      },
      {
        id: 'o2',
        heading: 'Use Unique Passphrases Instead of Recycled Passwords',
        body: 'If one shopping website suffers a data breach, attackers test that same email + password on banking and email accounts (credential stuffing). Use a 14+ character passphrase unique to each important service.',
        keyTakeaway: 'Never reuse your primary email or banking password on any other website.',
      },
      {
        id: 'o3',
        heading: 'Enable App-Based 2FA and WhatsApp PIN',
        body: 'Where supported (Gmail, social media, password managers), prefer an authenticator app or passkey over SMS OTP. On WhatsApp, turn on Two-Step Verification with a 6-digit PIN so attackers cannot hijack your account with a stolen SMS code.',
        keyTakeaway: 'Turn on Two-Step Verification on your primary email and WhatsApp today.',
      },
      {
        id: 'o4',
        heading: 'Beware Call-Forwarding Codes (*21*, **67*)',
        body: 'Delivery or telecom scammers sometimes trick victims into dialing codes like *21*<number># or *401*<number># claiming it activates a service. Those codes silently forward your incoming calls and voice OTPs to the scammer.',
        keyTakeaway: 'Never dial unknown USSD/star codes dictated by a caller; dial ##002# to cancel call forwarding.',
      },
      {
        id: 'o5',
        heading: 'Set Conservative Card & UPI Transaction Limits',
        body: 'Most Indian banking apps let you set daily caps for UPI, domestic online spends, and disable international or contactless card transactions until needed.',
        keyTakeaway: 'Lower your default daily transaction limits in your banking app to cap potential loss.',
      },
    ],
  },
];
