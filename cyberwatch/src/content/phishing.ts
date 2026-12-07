/**
 * Phishing Awareness Lab scenarios.
 * Every brand, person, number and address here is fictional. Web addresses end in .example, a name reserved so it can never belong to anyone.
 * Nothing links anywhere: the lab only shows text.
 */
export interface Seg { t: string; c?: string }
export type Channel = 'email' | 'sms' | 'chat' | 'web' | 'call' | 'qr';
export interface Part { slot: 'from' | 'replyto' | 'subject' | 'body' | 'link' | 'attachment' | 'url' | 'meta' | 'line'; segs: Seg[]; label?: string }
export interface Clue { label: string; why: string }
export interface Scenario {
  id: string; channel: Channel; title: string; setup: string; phish: boolean;
  parts: Part[]; clues: Record<string, Clue>; verdict: string; action: string;
}

export const CHANNEL_LABEL: Record<Channel, string> = { email: 'Email', sms: 'SMS', chat: 'Chat message', web: 'Web page', call: 'Phone call', qr: 'QR code sticker' };

export const SCENARIOS: Scenario[] = [
  {
    id: 'bank-suspend', channel: 'email', title: 'Your account will be suspended', phish: true,
    setup: 'You bank with Veridian Bank. This arrives on a weekday evening.',
    parts: [
      { slot: 'from', segs: [{ t: 'Veridian Bank Security ' }, { t: '<alerts@veridian-secure-notice.example>', c: 'domain' }] },
      { slot: 'subject', segs: [{ t: 'URGENT: Account suspended in 24 hours' , c: 'urgency' }] },
      { slot: 'body', segs: [{ t: 'Dear Customer,', c: 'generic' }, { t: ' We have detected unusual activity on your account. ' }, { t: 'Your account will be permanently suspended within 24 hours unless you verify your details.', c: 'urgency' }] },
      { slot: 'body', segs: [{ t: 'Failure to act will result in loss of access to your funds.' , c: 'threat' }] },
      { slot: 'link', segs: [{ t: 'Verify my account now' }], label: 'Link target' },
      { slot: 'url', segs: [{ t: 'https://veridian-secure-notice.example/verify?id=88213', c: 'linkmismatch' }] },
      { slot: 'body', segs: [{ t: 'Veridian Bank Security Team' }] },
    ],
    clues: {
      domain: { label: 'Sender domain is not the bank\'s', why: 'A bank writes from its own domain (for example veridianbank.example). An extra word such as "secure-notice" in a different domain is a classic look-alike.' },
      urgency: { label: 'Manufactured urgency', why: 'A 24-hour deadline is meant to stop you thinking. Real banks do not suspend accounts without a proper process and several notices.' },
      generic: { label: 'Generic greeting', why: 'Your bank knows your name. "Dear Customer" is typical of messages sent to thousands of people.' },
      threat: { label: 'Threat of loss', why: 'Fear is the lever: lose your money unless you click now.' },
      linkmismatch: { label: 'The link goes to a different site', why: 'The button promises your bank, but the address underneath belongs to another domain. Always check where a link really goes before you press it.' },
    },
    verdict: 'Phishing. The sender, the link and the pressure all point away from your bank.',
    action: 'Do not click. Open your bank\'s app or type its address yourself if you want to check your account. Report the email as phishing and delete it.',
  },
  {
    id: 'parcel-fee', channel: 'sms', title: 'Parcel on hold', phish: true,
    setup: 'You are not expecting a delivery, but you do shop online sometimes.',
    parts: [
      { slot: 'meta', segs: [{ t: 'From: ' }, { t: '+91 90000 11234', c: 'number' }] },
      { slot: 'line', segs: [{ t: 'SwiftParcel: ' }, { t: 'Your parcel could not be delivered. Pay a ₹12 redelivery fee within 24 hours', c: 'fee' }, { t: ' or it will be returned. ' }, { t: 'swiftparcel-redelivery.example/pay', c: 'domain' }] },
    ],
    clues: {
      number: { label: 'Ordinary mobile number', why: 'Genuine courier alerts normally come from a registered sender name, and your tracking details are in the courier\'s app.' },
      fee: { label: 'Small fee plus a deadline', why: 'A tiny charge is a way to get your card details. The time limit is there to rush you.' },
      domain: { label: 'Look-alike address', why: 'The domain is not the courier\'s own. Courier firms do not collect fees through a link in a text.' },
    },
    verdict: 'Phishing, often called smishing when it arrives by SMS.',
    action: 'Do not open the link. If you are expecting a parcel, check its status in the courier\'s official app or on its website, typed in yourself.',
  },
  {
    id: 'signin-alert', channel: 'email', title: 'New sign-in on your account', phish: false,
    setup: 'You use Aurora Streaming. You signed in on a new laptop an hour ago.',
    parts: [
      { slot: 'from', segs: [{ t: 'Aurora Streaming ' }, { t: '<no-reply@mail.aurorastreaming.example>' }] },
      { slot: 'subject', segs: [{ t: 'New sign-in to your Aurora account' }] },
      { slot: 'body', segs: [{ t: 'Hi Meera,' }, { t: ' we noticed a sign-in to your account on a Windows laptop in Pune at 6:12 pm today.' }] },
      { slot: 'body', segs: [{ t: 'If this was you, there is nothing to do.' }, { t: ' If it was not, open the Aurora app, go to Settings, then Security, and choose "Sign out of all devices".' }] },
      { slot: 'body', segs: [{ t: 'We will never ask for your password by email. Help: aurorastreaming.example/help' }] },
    ],
    clues: {},
    verdict: 'Genuine. It matches something you did, uses your name, asks for nothing, and tells you to act inside the app rather than through a link.',
    action: 'If you had not signed in, you would use the app\'s own settings, as it says, and change your password.',
  },
  {
    id: 'collect-request', channel: 'chat', title: 'Buyer wants to pay you', phish: true,
    setup: 'You listed a second-hand bicycle for ₹8,000 on a classifieds app. A buyer messages you.',
    parts: [
      { slot: 'meta', segs: [{ t: 'Chat with "Rohan (buyer)" · new profile' , c: 'newprofile' }] },
      { slot: 'line', segs: [{ t: 'Rohan: I will take it, no need to meet. I am paying ₹8,000 right now.' }] },
      { slot: 'line', segs: [{ t: 'Rohan: I sent a UPI request. ' }, { t: 'Just approve it and enter your PIN to receive the money.', c: 'pin' }] },
      { slot: 'line', segs: [{ t: 'Rohan: ' }, { t: 'Please hurry, I am travelling and need to confirm in 5 minutes.', c: 'urgency' }] },
    ],
    clues: {
      pin: { label: 'PIN needed to "receive" money', why: 'You never enter a UPI PIN to receive money. A PIN authorises payment out of your account. This request would take ₹8,000 from you.' },
      urgency: { label: 'Rushing you', why: 'Scammers need you to approve before you think it through.' },
      newprofile: { label: 'Brand-new profile', why: 'A new account that wants to skip meeting and pay immediately is a common pattern.' },
    },
    verdict: 'Fraud. This is a collect-request scam.',
    action: 'Decline the request. Do not enter your PIN. Report the profile on the app. If you did pay, call your bank and 1930 straight away.',
  },
  {
    id: 'ceo-gift', channel: 'email', title: 'A favour from the director', phish: true,
    setup: 'You work in accounts at a small company. The director is travelling this week.',
    parts: [
      { slot: 'from', segs: [{ t: 'Anita Rao, Director ' }, { t: '<anita.rao.office@mailbox-dir.example>', c: 'domain' }] },
      { slot: 'replyto', segs: [{ t: 'anita.rao.private@fastpost.example', c: 'replyto' }], label: 'Reply-To' },
      { slot: 'subject', segs: [{ t: 'Quick favour, are you at your desk?' }] },
      { slot: 'body', segs: [{ t: 'I am in a meeting and cannot call. ' }, { t: 'I need you to buy 10 gift cards of ₹5,000 for a client today.', c: 'request' }, { t: ' I will reimburse you tomorrow.' }] },
      { slot: 'body', segs: [{ t: 'Keep this between us for now and send me the codes by reply as soon as you have them.', c: 'secrecy' }] },
    ],
    clues: {
      domain: { label: 'Not the company address', why: 'Company mail comes from the company domain. The name matches the director, the address does not.' },
      replyto: { label: 'Replies go elsewhere', why: 'The Reply-To address differs from the sender. Replies would reach the attacker.' },
      request: { label: 'Unusual request', why: 'Gift cards are favoured by fraudsters because they are hard to trace. A real purchase would follow company process.' },
      secrecy: { label: 'Secrecy and no call', why: 'Asking you to bypass normal checks and stay quiet is a hallmark of business email compromise.' },
    },
    verdict: 'Phishing, specifically business email compromise using an impersonated executive.',
    action: 'Do not buy or reply. Call the director on a known number, or tell your manager or IT. Report it to your security contact.',
  },
  {
    id: 'payroll-login', channel: 'web', title: 'Payroll session expired', phish: true,
    setup: 'You click a link in a message and land on a page asking you to sign in to Halcyon Payroll.',
    parts: [
      { slot: 'url', segs: [{ t: 'https://halcyon-payroll.' }, { t: 'login-verify.example', c: 'domain' }, { t: '/signin' }], label: 'Address bar' },
      { slot: 'line', segs: [{ t: 'Halcyon Payroll' }] },
      { slot: 'line', segs: [{ t: 'Your session has expired. Sign in again to see your latest payslip.' }] },
      { slot: 'line', segs: [{ t: 'Employee email · Password · ' }, { t: 'Phone number for security check', c: 'extra' }] },
    ],
    clues: {
      domain: { label: 'The real domain is login-verify.example', why: 'Read the address from the first single slash backwards: the owner of the site is the last name before it. "halcyon-payroll" is just a sub-name chosen by whoever owns login-verify.example.' },
      extra: { label: 'Asks for more than a sign-in needs', why: 'Extra personal details on a sign-in page suggest the page is collecting data to reuse.' },
    },
    verdict: 'Phishing. The page imitates a real service but the address shows it belongs to someone else.',
    action: 'Close the page. If you need your payslip, use the payroll address you saved yourself or your company\'s portal.',
  },
  {
    id: 'otp-sms', channel: 'sms', title: 'Transaction code', phish: false,
    setup: 'You have just paid at an online shop using your Veridian Bank card.',
    parts: [
      { slot: 'meta', segs: [{ t: 'From: VERIDN-BK (registered sender name)' }] },
      { slot: 'line', segs: [{ t: 'Your one-time code for the payment of ₹1,499 at Greenleaf Stores is 482913. Valid for 5 minutes. Do not share this code with anyone, including bank staff.' }] },
    ],
    clues: {},
    verdict: 'Genuine. It follows a payment you made, contains no link, and warns you not to share the code.',
    action: 'Enter the code only on the payment page you started. If you had not just paid, call the number on your card.',
  },
  {
    id: 'invoice-attach', channel: 'email', title: 'Unpaid invoice attached', phish: true,
    setup: 'You are a freelancer. You do not recognise the company.',
    parts: [
      { slot: 'from', segs: [{ t: 'Accounts <billing@cargo-invoicing-desk.example>' , c: 'unknown' }] },
      { slot: 'subject', segs: [{ t: 'Final notice: invoice 4471 overdue' }] },
      { slot: 'body', segs: [{ t: 'Hello, your payment is overdue. ' }, { t: 'Please see the attached invoice and settle today to avoid legal action.', c: 'threat' }] },
      { slot: 'attachment', segs: [{ t: 'Invoice-4471.pdf.exe', c: 'ext' }], label: 'Attachment' },
    ],
    clues: {
      unknown: { label: 'Sender you do not deal with', why: 'You owe nothing to a company you have never dealt with. Unexpected invoices are a common way to get an attachment opened.' },
      threat: { label: 'Legal threat and a deadline', why: 'Pressure replaces evidence. A real supplier would tell you what the invoice is for.' },
      ext: { label: 'Double file extension', why: 'A file ending ".pdf.exe" is a program dressed up as a document. Opening it would run it.' },
    },
    verdict: 'Phishing delivering malware through an attachment.',
    action: 'Do not open the attachment. Delete the email. If you are unsure whether you owe money, contact the company using details you find yourself.',
  },
  {
    id: 'kyc-call', channel: 'call', title: 'Mobile KYC call', phish: true,
    setup: 'A call from an unknown number. The caller says they are from Kestrel Mobile.',
    parts: [
      { slot: 'meta', segs: [{ t: 'Incoming call, 7:40 pm, unknown number' }] },
      { slot: 'line', segs: [{ t: 'Caller: ' }, { t: 'Your SIM will be blocked in two hours because your KYC is incomplete.', c: 'urgency' }] },
      { slot: 'line', segs: [{ t: 'Caller: To fix it right now, ' }, { t: 'install the "Kestrel Support" app from the link I will send you', c: 'app' }, { t: ' and tell me the code that appears on the screen.' }] },
      { slot: 'line', segs: [{ t: 'Caller: ' }, { t: 'Do not hang up or the process will fail.', c: 'stay' }] },
    ],
    clues: {
      urgency: { label: 'Deadline and a threat', why: 'Operators do not block numbers within hours over a phone call. The deadline is pressure.' },
      app: { label: 'Install an app and read out a code', why: 'Remote-access apps let a stranger see and control your phone. The code is what lets them in.' },
      stay: { label: 'Keeping you on the line', why: 'The caller wants no time for you to check or ask anyone.' },
    },
    verdict: 'Fraud by phone, often called vishing.',
    action: 'Hang up. Never install an app or share a code on request from a caller. If worried, contact your operator using the number in its app or on your bill.',
  },
  {
    id: 'bill-ready', channel: 'email', title: 'Electricity bill ready', phish: false,
    setup: 'You have an account with Pulse Power, and receive a bill each month around this date.',
    parts: [
      { slot: 'from', segs: [{ t: 'Pulse Power Billing <billing@pulsepower.example>' }] },
      { slot: 'subject', segs: [{ t: 'Your October bill is ready (account ending 4821)' }] },
      { slot: 'body', segs: [{ t: 'Hello Arjun, your bill for 1 to 31 October is now available in the Pulse Power app and in your account at pulsepower.example.' }] },
      { slot: 'body', segs: [{ t: 'Amount due: ₹1,284. Due date: 15 November. This email has no attachment and no payment link. Please pay through the app or your usual method.' }] },
    ],
    clues: {},
    verdict: 'Genuine. It is expected, shows part of your account number, has no attachment and no payment link, and directs you to the app you already use.',
    action: 'Open the app yourself to view and pay the bill, as the email suggests.',
  },
  {
    id: 'friend-video', channel: 'chat', title: 'Is this you in the video?', phish: true,
    setup: 'A friend you rarely message sends this on a messaging app.',
    parts: [
      { slot: 'meta', segs: [{ t: 'Message from Kabir (friend)' }] },
      { slot: 'line', segs: [{ t: 'omg is this you??? ' }, { t: 'everyone is watching this', c: 'curiosity' }] },
      { slot: 'line', segs: [{ t: 'vid-watch-now.example/k7Qx', c: 'link' }] },
      { slot: 'line', segs: [{ t: 'Sign in with your account to play it', c: 'signin' }] },
    ],
    clues: {
      curiosity: { label: 'Bait to make you curious or worried', why: 'Shock and curiosity push people to click without checking.' },
      link: { label: 'Unfamiliar link with a random ending', why: 'Real video links go to known services. A random short path on an unknown domain is a warning.' },
      signin: { label: 'Asks you to sign in to watch', why: 'A sign-in to play a video is a way to steal your login. It also shows your friend\'s account may be taken over.' },
    },
    verdict: 'Phishing, probably from a friend\'s hacked account.',
    action: 'Do not click. Message your friend by another route to tell them their account may be compromised.',
  },
  {
    id: 'job-fee', channel: 'email', title: 'Job offer with a registration fee', phish: true,
    setup: 'You applied to a few jobs online last week. This arrives.',
    parts: [
      { slot: 'from', segs: [{ t: 'HR Manager Lumina Tech ' }, { t: '<lumina.hr.careers@freemail.example>', c: 'freemail' }] },
      { slot: 'subject', segs: [{ t: 'Offer letter: Data Entry Executive, ₹65,000 per month' }] },
      { slot: 'body', segs: [{ t: 'Congratulations! ' }, { t: 'You are selected without an interview.', c: 'nointerview' }, { t: ' To receive your laptop and ID card, pay a refundable registration fee of ₹3,500 ' }, { t: 'by UPI within 48 hours', c: 'urgency' }, { t: '.' }] },
      { slot: 'body', segs: [{ t: 'Reply on WhatsApp only to confirm.' , c: 'offplatform' }] },
    ],
    clues: {
      freemail: { label: 'Free email address for "HR"', why: 'A genuine company hires from its own domain.' },
      nointerview: { label: 'Selected with no interview, high pay', why: 'Real offers follow a hiring process. A very high salary for easy work is bait.' },
      urgency: { label: 'Fee and a deadline', why: 'Employers do not charge you to start work. Fees are how this scam makes its money.' },
      offplatform: { label: 'Moves you to WhatsApp', why: 'Moving to a private chat takes the conversation away from anything that could be checked.' },
    },
    verdict: 'Scam: a fake recruitment offer.',
    action: 'Do not pay. Check the company independently, and report it on cybercrime.gov.in.',
  },
  {
    id: 'qr-parking', channel: 'qr', title: 'Parking payment sticker', phish: true,
    setup: 'You park at a roadside bay. A sticker on the pay machine reads "Scan to pay". The sticker sits slightly crooked over the original panel.',
    parts: [
      { slot: 'meta', segs: [{ t: 'On the machine: ' }, { t: 'a paper sticker stuck over the printed instructions', c: 'sticker' }] },
      { slot: 'line', segs: [{ t: 'Sticker text: Scan to pay ₹40. After scanning, you will be taken to:' }] },
      { slot: 'url', segs: [{ t: 'bay-pay-now.example/park?bay=17', c: 'domain' }], label: 'Address the QR code opens' },
      { slot: 'line', segs: [{ t: 'The page asks for your card number and CVV.', c: 'card' }] },
    ],
    clues: {
      sticker: { label: 'A sticker placed over the original', why: 'Fraudsters paste their own QR code over a genuine one. A sticker on top of printed instructions is a sign.' },
      domain: { label: 'Unknown payment domain', why: 'The address belongs to no operator you can check. Use the operator\'s own app or the machine\'s printed address.' },
      card: { label: 'Asks for card number and CVV', why: 'Typing card details into a page opened from an unverified QR code can hand them to a criminal.' },
    },
    verdict: 'Fraud: a tampered QR code, sometimes called quishing.',
    action: 'Do not scan. Pay at the machine or through the operator\'s official app, and tell the operator about the sticker.',
  },
];
