export interface QuizQ { q: string; options: string[]; answer: number; why: string }
export interface Lesson {
  id: string; title: string; level: 'Start here' | 'Everyday' | 'Deeper'; minutes: number; summary: string;
  sections: { h: string; p: string[] }[];
  actions: string[]; quiz: QuizQ[]; sources: { label: string; url: string }[]; keywords: string[];
}

/** Lessons are written for CYBERWATCH and are educational guidance, not a substitute for advice on a specific incident. Each cites the public guidance it follows. */
export const LESSONS: Lesson[] = [
  {
    id: 'passwords', title: 'Passwords and passkeys', level: 'Start here', minutes: 6,
    summary: 'Long and unique beats clever. Use a password manager, and passkeys where they are offered.',
    sections: [
      { h: 'Length matters more than tricks', p: ['Current guidance from NIST favours long passwords or passphrases over rules that force odd symbols. A passphrase of several unrelated words is easy for you to remember and hard to guess.', 'Rules like "change it every 90 days" are no longer advised. Change a password when you have a reason: it appeared in a breach, or you suspect someone has seen it.'] },
      { h: 'Never reuse', p: ['Attackers take the email and password pairs leaked from one site and try them on others. This is called credential stuffing. If every account has a different password, one leak stays one leak.', 'A password manager makes this practical: it remembers a unique password for each account and fills it only on the right website, which also gives you a signal when a site is not the real one.'] },
      { h: 'Passkeys', p: ['A passkey replaces the password with a cryptographic key kept on your device and unlocked by your fingerprint, face or PIN. There is nothing to type, so there is nothing for a fake site to capture. Turn them on where a service offers them.'] },
    ],
    actions: ['Install a reputable password manager and make a strong passphrase for its master password.', 'Change the password on your email account first, because email resets everything else.', 'Check your email address at haveibeenpwned.com and change any password you reused.', 'Switch on passkeys for your main accounts where offered.'],
    quiz: [
      { q: 'Which is the stronger choice?', options: ['P@ssw0rd2026!', 'A passphrase of four unrelated words', 'Your pet\'s name plus your birth year', 'The same strong password on every site'], answer: 1, why: 'Length and unpredictability are what count. Substitutions like @ for a are well known to attackers, and reuse lets one leak open many doors.' },
      { q: 'Why is reusing a password risky?', options: ['It makes the password longer', 'A leak from one site can be tried on all your other accounts', 'Sites block repeated passwords', 'It slows your devices'], answer: 1, why: 'This is credential stuffing: leaked pairs are tried automatically across popular services.' },
      { q: 'What makes passkeys resistant to phishing?', options: ['They are longer', 'They are checked against the real website, so a fake site gets nothing usable', 'They expire hourly', 'They are stored in email'], answer: 1, why: 'The key only works for the genuine site it was made for.' },
    ],
    sources: [{ label: 'NIST SP 800-63B Digital Identity Guidelines', url: 'https://pages.nist.gov/800-63-3/sp800-63b.html' }, { label: 'CISA Secure Our World: use strong passwords', url: 'https://www.cisa.gov/secure-our-world/use-strong-passwords' }, { label: 'NCSC: three random words', url: 'https://www.ncsc.gov.uk/collection/top-tips-for-staying-secure-online/three-random-words' }],
    keywords: ['password', 'passphrase', 'passkey', 'credential stuffing', 'password manager', 'reuse'],
  },
  {
    id: 'mfa', title: 'Multi-factor authentication', level: 'Start here', minutes: 5,
    summary: 'A second proof of who you are stops most account takeovers, even after a password leaks.',
    sections: [
      { h: 'What it is', p: ['Multi-factor authentication (MFA, also called two-step verification) asks for something more than your password: a code from an app, a prompt on your phone, a security key, or a biometric.', 'If a criminal learns your password through a leak or a fake website, the second step is what stops them.'] },
      { h: 'Not all second steps are equal', p: ['From strongest to weakest against phishing: passkeys and security keys, then authenticator-app codes and phone prompts, then codes sent by SMS. SMS can be intercepted through SIM swapping, but SMS is still much better than no second step.', 'Be wary of "prompt bombing": repeated approval requests you did not start. Never approve one. Change your password and report it.'] },
      { h: 'Plan for losing your phone', p: ['Save the backup codes the service gives you and keep them somewhere safe and offline. Add a second method where you can. Otherwise a lost phone becomes a lockout.'] },
    ],
    actions: ['Turn on MFA for email, banking, social media and shopping accounts, in that order.', 'Prefer an authenticator app or a security key over SMS where there is a choice.', 'Print or securely store backup codes.', 'Never read out a code to anyone who contacts you.'],
    quiz: [
      { q: 'A caller says they are from your bank and asks for the code just sent to your phone. What do you do?', options: ['Read it out; they sent it', 'Refuse and hang up, then call the number on your card', 'Read half of it', 'Send it by message instead'], answer: 1, why: 'Banks never need your one-time code. Anyone asking for it is trying to sign in as you.' },
      { q: 'Which second factor resists phishing best?', options: ['SMS code', 'Security key or passkey', 'Security question', 'Email code'], answer: 1, why: 'They verify the site they talk to, so a look-alike page cannot use them.' },
      { q: 'You get five approval prompts you did not start. What now?', options: ['Approve one to stop them', 'Deny, change the password, and review account activity', 'Ignore them', 'Uninstall the app'], answer: 1, why: 'Someone has your password. Do not approve; secure the account.' },
    ],
    sources: [{ label: 'CISA: More than a password', url: 'https://www.cisa.gov/MFA' }, { label: 'FIDO Alliance: passkeys', url: 'https://fidoalliance.org/passkeys/' }],
    keywords: ['mfa', '2fa', 'two-factor', 'authenticator', 'otp', 'sms code', 'security key', 'prompt bombing'],
  },
  {
    id: 'phishing', title: 'Spotting phishing and scams', level: 'Start here', minutes: 7,
    summary: 'Slow down, check the sender and the link, and go to the real site yourself.',
    sections: [
      { h: 'How the trick works', p: ['Phishing creates pressure: a locked account, an unpaid fee, a prize, a boss who needs a favour now. The aim is to make you act before you think.', 'It arrives by email, SMS, calls, messaging apps and QR codes. The pattern is the same: a reason to hurry and a link, number or attachment to use.'] },
      { h: 'Checks that take ten seconds', p: ['Look at the real address behind a link by pressing and holding on a phone or hovering on a computer. Read the domain from right to left up to the first single slash. In "login.bank.example.net/verify" the real domain is example.net, not bank.', 'Expect your bank, tax office or delivery firm to be reachable in other ways. Open the official app or type the address yourself, rather than using the message.', 'Be careful with attachments you did not expect, even from people you know, as their accounts can be taken over.'] },
      { h: 'If you clicked', p: ['Do not panic. If you entered a password, change it at once on the real site, and anywhere you reused it. If you entered card or banking details, call your bank. If you installed something, disconnect from the network and get help. Report it: it protects others.'] },
    ],
    actions: ['Never act on a link in an unexpected message; open the official app or type the address.', 'Treat urgency, secrecy and fear as warning signs in themselves.', 'Report phishing to your email provider and, in India, at cybercrime.gov.in.', 'Try the Phishing Awareness Lab here to practise on fictional examples.'],
    quiz: [
      { q: 'What is the real domain in "secure.payments.example-bank.example.org/login"?', options: ['example-bank.example.org', 'secure.payments', 'payments.example', 'login'], answer: 0, why: 'The registered domain is the last two labels before the first slash (example-bank.example.org here is one name under .org). Anything to the left only names parts of it.' },
      { q: 'A text says your parcel is on hold and asks for a ₹5 fee at a link. Best response?', options: ['Pay, it is a small amount', 'Ignore the link; check the courier\'s official app or website', 'Reply STOP', 'Forward to friends'], answer: 1, why: 'Small fees are a common way to capture card details. Go to the courier directly.' },
      { q: 'You clicked and typed your password. First step?', options: ['Wait and see', 'Change that password on the real site and anywhere reused', 'Restart the phone', 'Delete the email'], answer: 1, why: 'Speed matters: the attacker may try the password straight away.' },
    ],
    sources: [{ label: 'CISA Secure Our World: recognise and report phishing', url: 'https://www.cisa.gov/secure-our-world/recognize-and-report-phishing' }, { label: 'NCSC: spotting scam messages', url: 'https://www.ncsc.gov.uk/collection/phishing-scams' }, { label: 'National Cyber Crime Reporting Portal (India)', url: 'https://cybercrime.gov.in/' }],
    keywords: ['phishing', 'scam', 'smishing', 'vishing', 'link', 'fake website', 'qr', 'social engineering'],
  },
  {
    id: 'updates', title: 'Keep software updated', level: 'Start here', minutes: 4,
    summary: 'Most attacks use flaws that already have a fix. Updating closes the door.',
    sections: [
      { h: 'Why updates matter', p: ['Many attacks use vulnerabilities whose fixes already exist. The public CISA list of exploited vulnerabilities, shown on this site, is full of flaws that were patched long before they were used widely.', 'An update is not an interruption to security; it is security.'] },
      { h: 'Make it automatic', p: ['Turn on automatic updates for your phone, computer, browser and apps. Restart when asked, since many fixes only take effect after a restart.', 'Remember the devices that do not nag you: routers, cameras, smart TVs and old tablets. Check them every few months, and replace anything that no longer receives updates.'] },
    ],
    actions: ['Enable automatic updates on every phone, laptop and browser.', 'Restart devices when an update is waiting.', 'Log in to your Wi-Fi router and check for firmware updates.', 'Retire devices that are no longer supported.'],
    quiz: [
      { q: 'Why do many fixes need a restart?', options: ['To clear the cache', 'The running program must be replaced with the new version', 'It is only a formality', 'To reset the password'], answer: 1, why: 'The old code stays in memory until the program or system restarts.' },
      { q: 'Which device is often forgotten?', options: ['Laptop', 'Home router', 'Phone', 'Browser'], answer: 1, why: 'Routers rarely prompt you, yet they sit at the edge of your network.' },
    ],
    sources: [{ label: 'CISA Secure Our World: update software', url: 'https://www.cisa.gov/secure-our-world/update-software' }, { label: 'NCSC: install the latest updates', url: 'https://www.ncsc.gov.uk/collection/top-tips-for-staying-secure-online/install-the-latest-software-and-app-updates' }, { label: 'CISA Known Exploited Vulnerabilities Catalog', url: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog' }],
    keywords: ['update', 'patch', 'software', 'firmware', 'router', 'auto-update'],
  },
  {
    id: 'backups', title: 'Backups and ransomware', level: 'Everyday', minutes: 5,
    summary: 'A tested, separate backup is the difference between an inconvenience and a disaster.',
    sections: [
      { h: 'The 3-2-1 idea', p: ['Keep three copies of what matters, on two different kinds of storage, with one copy somewhere else, such as a cloud service or a drive kept elsewhere.', 'A backup that stays plugged in can be encrypted along with the original by ransomware. Keep one copy that is disconnected or that keeps old versions you cannot overwrite.'] },
      { h: 'Test the restore', p: ['A backup you have never restored is a hope, not a plan. Once or twice a year, restore a few files and open them.'] },
      { h: 'Ransomware today', p: ['Many groups steal data before locking it and then threaten to publish it. Backups protect your access to the data, but not its privacy. Reducing what you store, and protecting the accounts that reach it, matters too.', 'Authorities generally advise against paying: payment does not guarantee recovery and funds further attacks. Report the incident.'] },
    ],
    actions: ['Turn on automatic backup for your phone and laptop.', 'Keep one backup disconnected or versioned.', 'Test restoring a file this month.', 'Know who to call if your device is locked: your IT support, then the authorities.'],
    quiz: [
      { q: 'What does the 3-2-1 rule mean?', options: ['3 passwords, 2 devices, 1 account', '3 copies, 2 storage types, 1 kept elsewhere', '3 days, 2 weeks, 1 month', '3 backups a year'], answer: 1, why: 'Different copies, media and places protect against different failures.' },
      { q: 'Why can an always-connected backup drive fail you in a ransomware attack?', options: ['It overheats', 'The ransomware can encrypt it too', 'Drives forget data', 'It cannot'], answer: 1, why: 'Anything the infected computer can write to can be encrypted.' },
    ],
    sources: [{ label: 'CISA: #StopRansomware guide', url: 'https://www.cisa.gov/stopransomware' }, { label: 'NCSC: backing up your data', url: 'https://www.ncsc.gov.uk/collection/top-tips-for-staying-secure-online/always-back-up-your-most-important-data' }],
    keywords: ['backup', 'ransomware', '3-2-1', 'restore', 'extortion'],
  },
  {
    id: 'home-network', title: 'Securing home Wi-Fi and devices', level: 'Everyday', minutes: 5,
    summary: 'Your router guards every device in the house. A few settings make it much harder to attack.',
    sections: [
      { h: 'The router', p: ['Change the default administrator password on your router; default logins are well known. Use WPA3 if your equipment supports it, otherwise WPA2, with a long Wi-Fi password. Turn off remote management unless you need it.', 'Keep its firmware updated. Many routers have an automatic option. If yours is no longer supported by its maker, replace it.'] },
      { h: 'Smart devices', p: ['Cameras, bulbs and TVs are small computers. Change their default passwords, update them and place them on a guest network so a weak device cannot reach your laptop.'] },
      { h: 'Lock your devices', p: ['Use a screen lock on every phone and computer, and turn on device encryption and a find-my-device feature, so a lost phone does not become a lost identity.'] },
    ],
    actions: ['Change the router admin password and the Wi-Fi password.', 'Switch off remote management and WPS if you do not use them.', 'Put smart-home devices on a guest network.', 'Enable screen lock and find-my-device on all phones.'],
    quiz: [
      { q: 'What is the first thing to change on a new router?', options: ['The colour of the lights', 'The default admin password', 'The channel', 'Nothing'], answer: 1, why: 'Default logins are published and often guessed automatically.' },
      { q: 'Why use a guest network for smart devices?', options: ['It is faster', 'A compromised gadget cannot reach your computers easily', 'It is free', 'It hides the router'], answer: 1, why: 'Separation limits how far a weak device can spread trouble.' },
    ],
    sources: [{ label: 'NCSC: device security guidance', url: 'https://www.ncsc.gov.uk/collection/device-security-guidance' }, { label: 'CISA Secure Our World', url: 'https://www.cisa.gov/secure-our-world' }],
    keywords: ['router', 'wifi', 'wi-fi', 'smart home', 'iot', 'home network', 'wpa'],
  },
  {
    id: 'account-recovery', title: 'Account recovery and SIM swaps', level: 'Everyday', minutes: 5,
    summary: 'The way back into your account is also a way in for an attacker. Secure it.',
    sections: [
      { h: 'Recovery is part of security', p: ['If you forget a password, services offer a reset by email or phone. That makes your email account and phone number the keys to everything else. Protect them most.', 'Check that the recovery email and phone number on your important accounts are ones you control today. An old address you no longer use can be taken over by someone else.'] },
      { h: 'SIM swap fraud', p: ['In a SIM swap, a criminal persuades your mobile operator to move your number to a SIM they hold, then receives your calls and SMS codes. Sudden loss of mobile signal that you cannot explain is a warning sign. Contact your operator at once.', 'Ask your operator about a port-out PIN or lock. Use app-based or key-based MFA for banking and email, and avoid publishing your phone number.'] },
      { h: 'Security questions', p: ['Answers such as your mother\'s maiden name are often public or guessable. Where a service lets you, treat them as extra passwords: use random answers stored in your password manager.'] },
    ],
    actions: ['Review recovery email and phone for email, banking and social accounts.', 'Save backup codes offline.', 'Ask your mobile operator about number-protection options.', 'Move critical accounts off SMS codes to an authenticator or key.'],
    quiz: [
      { q: 'Which account is the most important to protect?', options: ['A game account', 'Your main email', 'A newsletter', 'A forum'], answer: 1, why: 'Password resets for nearly everything go to email, so whoever controls it can take over the rest.' },
      { q: 'Your phone suddenly has no signal for hours in a normal area. What could it mean?', options: ['Nothing; it\'s always the network', 'Possibly a SIM swap; contact your operator right away', 'The battery is bad', 'Your Wi-Fi is off'], answer: 1, why: 'It is not always a swap, but it is worth checking quickly since the cost of delay is high.' },
    ],
    sources: [{ label: 'CISA: more than a password', url: 'https://www.cisa.gov/MFA' }, { label: 'NIST SP 800-63B', url: 'https://pages.nist.gov/800-63-3/sp800-63b.html' }],
    keywords: ['recovery', 'sim swap', 'security question', 'reset', 'locked out', 'backup codes'],
  },
  {
    id: 'upi-fraud', title: 'UPI and online payment fraud', level: 'Everyday', minutes: 6,
    summary: 'Receiving money never needs your PIN. Learn the common tricks and what to do within the first hour.',
    sections: [
      { h: 'The rule that defeats most UPI fraud', p: ['You enter your UPI PIN only to send money. You never need to enter it to receive money. If a "collect request" or a link asks you to enter your PIN to get paid, it is taking money from you.'] },
      { h: 'Common patterns', p: ['Fake buyers on classified sites say they will pay and send a request that you approve by mistake. Fake customer-care numbers found through search results ask you to install a remote-access app or share a code. "KYC update" messages threaten to block your account. Refund scams ask you to scan a QR code to receive money.', 'In all of them, the scammer needs you to do the last step yourself. Slow down at that step.'] },
      { h: 'If it happens', p: ['Call your bank and the national cyber fraud helpline 1930 immediately, and file a report at cybercrime.gov.in. Early reporting gives the best chance of stopping a transfer. Keep screenshots, numbers and transaction IDs.'] },
    ],
    actions: ['Never share your UPI PIN, OTP, card CVV or full card number with anyone.', 'Get support numbers only from your bank\'s official app or card.', 'Decline collect requests you did not expect.', 'Save 1930 and cybercrime.gov.in somewhere you can find them.'],
    quiz: [
      { q: 'You are selling a sofa online. The buyer sends a request and says "enter your PIN to receive." What is true?', options: ['This is normal', 'You never enter a PIN to receive money; decline it', 'Enter the PIN once', 'Share the OTP instead'], answer: 1, why: 'A PIN authorises a payment out of your account.' },
      { q: 'Where should you find a bank\'s customer-care number?', options: ['First search result', 'The bank\'s app, website, or your card', 'A message that offers help', 'A social media comment'], answer: 1, why: 'Scammers pay for ads and post fake numbers; use the official sources.' },
      { q: 'You have been defrauded. What first?', options: ['Wait a week', 'Contact the bank and call 1930 right away', 'Delete the chat', 'Post online'], answer: 1, why: 'Speed is the main factor in recovery.' },
    ],
    sources: [{ label: 'National Cyber Crime Reporting Portal', url: 'https://cybercrime.gov.in/' }, { label: 'NPCI: UPI safety tips', url: 'https://www.npci.org.in/' }, { label: 'RBI: Be(A)ware', url: 'https://rbi.org.in/' }],
    keywords: ['upi', 'payment', 'fraud', 'otp', 'kyc', 'india', 'collect request', '1930', 'bank'],
  },
  {
    id: 'privacy', title: 'Privacy and your personal data', level: 'Deeper', minutes: 6,
    summary: 'What you share, who keeps it and what the law says you can ask.',
    sections: [
      { h: 'Share less, keep less', p: ['Data that is not collected cannot be breached. Give a site only what it needs, use a separate email or alias for sign-ups, and delete accounts you no longer use.', 'Review app permissions: a torch app does not need your contacts. On a phone, check location, microphone, camera and contacts settings regularly.'] },
      { h: 'Know when you are exposed', p: ['Breaches happen at services you trust. Check your email address at haveibeenpwned.com. If it appears, change the password of the breached service and any other place it was reused, and expect more phishing that mentions that service.'] },
      { h: 'Your rights in India', p: ['The Digital Personal Data Protection Act, 2023 sets duties for organisations that process personal data and gives individuals rights such as access to information and correction. How it applies depends on the service and the rules made under it, so read the privacy notice and use the grievance route a company must offer.'] },
    ],
    actions: ['Audit app permissions on your phone.', 'Use an email alias for new sign-ups.', 'Check your addresses at haveibeenpwned.com.', 'Delete accounts and apps you no longer use.'],
    quiz: [
      { q: 'Which action reduces breach damage the most?', options: ['Sharing less data with fewer services', 'Using longer usernames', 'Using a VPN everywhere', 'Clearing cookies daily'], answer: 0, why: 'What an organisation does not hold cannot leak.' },
      { q: 'Your email shows up in a breach. Sensible next step?', options: ['Ignore it', 'Change the breached site\'s password and any reuse; watch for related phishing', 'Close your email', 'Pay a fee to remove it'], answer: 1, why: 'The leak cannot be undone; limit what it unlocks.' },
    ],
    sources: [{ label: 'Have I Been Pwned', url: 'https://haveibeenpwned.com/' }, { label: 'Digital Personal Data Protection Act, 2023 (MeitY)', url: 'https://www.meity.gov.in/' }],
    keywords: ['privacy', 'personal data', 'dpdp', 'permissions', 'breach', 'data protection', 'alias'],
  },
  {
    id: 'when-it-goes-wrong', title: 'When something goes wrong', level: 'Everyday', minutes: 5,
    summary: 'A calm first hour: contain, secure, report, learn.',
    sections: [
      { h: 'Contain', p: ['If a device may be infected, disconnect it from Wi-Fi and unplug network cables. Do not keep using it for banking or email. If you can, use a different, clean device for the next steps.'] },
      { h: 'Secure', p: ['From the clean device, change passwords for email first, then banking and anything else that may be affected. Turn on MFA. Sign out of all sessions where the service offers it. Call your bank if money or cards are involved.'] },
      { h: 'Report and recover', p: ['Report fraud to your bank and, in India, to 1930 and cybercrime.gov.in. Organisations should follow their incident-response plan and report to the relevant authority; in India CERT-In publishes how to report incidents. Restore from a clean backup rather than from the infected device.', 'Afterwards, ask what allowed it, and fix that one thing.'] },
    ],
    actions: ['Disconnect first, think second.', 'Change email password from a clean device.', 'Tell your bank if money moved.', 'Report it, then write down what happened while it is fresh.'],
    quiz: [
      { q: 'You suspect malware on your laptop. What is the first move?', options: ['Disconnect it from the network', 'Install three antivirus apps', 'Keep banking to check', 'Ignore it'], answer: 0, why: 'Disconnecting limits what the attacker can see and do while you work out the rest.' },
      { q: 'Which password do you change first?', options: ['Your email', 'A forum', 'A game', 'Wi-Fi'], answer: 0, why: 'Email controls resets to your other accounts.' },
    ],
    sources: [{ label: 'CISA: cyber incident response (individuals)', url: 'https://www.cisa.gov/secure-our-world' }, { label: 'NCSC: guidance for individuals and families', url: 'https://www.ncsc.gov.uk/section/information-for/individuals-families' }, { label: 'CERT-In', url: 'https://www.cert-in.org.in/' }],
    keywords: ['incident', 'hacked', 'compromised', 'infected', 'what to do', 'report', 'recover'],
  },
  {
    id: 'vuln-literacy', title: 'Reading vulnerability data', level: 'Deeper', minutes: 8,
    summary: 'What CVE, CVSS, KEV and EPSS each tell you, and what none of them do.',
    sections: [
      { h: 'Four different questions', p: ['A CVE number answers "which flaw is this?" It is just an identifier. CVSS answers "how serious is it in the abstract?" with a score from 0 to 10. CISA\'s KEV list answers "is it being exploited in the real world right now?" EPSS answers "how likely is exploitation in the next 30 days?" as a modelled probability.', 'Together they help you decide what to fix first. Alone, each can mislead.'] },
      { h: 'Why a high score is not always urgent', p: ['A critical CVSS score on software you do not use, or that is not reachable from the internet, may matter less than a medium score on a system attackers are known to be hitting. The KEV list and EPSS were created because severity alone is a poor guide to urgency.'] },
      { h: 'Read the vector', p: ['The CVSS vector spells out the reasoning: can it be attacked over the network, how hard is it, does it need a login, does it need a user to click, and what is harmed. The detail pages here translate it into plain sentences.'] },
      { h: 'Limits to remember', p: ['NVD scores can lag behind a new CVE by days or weeks. Different scorers can give different scores to the same flaw, and the detail page says who scored it. KEV only lists what CISA has evidence for; absence does not prove safety.'] },
    ],
    actions: ['Start from what you actually run: list your software.', 'Fix KEV-listed flaws on your systems first.', 'Use CVSS and EPSS to order the rest.', 'Read the vendor advisory, not just the score.'],
    quiz: [
      { q: 'What does being on CISA KEV tell you?', options: ['The flaw is theoretical', 'CISA has evidence of real exploitation', 'The vendor has fixed it', 'It affects only governments'], answer: 1, why: 'KEV is a list of vulnerabilities known to be exploited in the wild.' },
      { q: 'EPSS is...', options: ['A severity score', 'A modelled probability of exploitation soon', 'A patch list', 'A vendor rating'], answer: 1, why: 'It forecasts likelihood; it does not rate severity.' },
      { q: 'A CVSS 9.8 flaw affects software you do not run. Priority?', options: ['Drop everything', 'Low for you; confirm you do not run it', 'Delete your computer', 'Ignore all CVEs'], answer: 1, why: 'Relevance to your own systems decides urgency.' },
    ],
    sources: [{ label: 'FIRST: CVSS', url: 'https://www.first.org/cvss/' }, { label: 'FIRST: EPSS', url: 'https://www.first.org/epss/' }, { label: 'CISA KEV catalogue', url: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog' }, { label: 'NIST NVD', url: 'https://nvd.nist.gov/' }],
    keywords: ['cve', 'cvss', 'kev', 'epss', 'severity', 'vulnerability', 'score', 'prioritise'],
  },
  {
    id: 'public-wifi', title: 'Public Wi-Fi, browsing and VPNs', level: 'Everyday', minutes: 4,
    summary: 'HTTPS covers most risk. A VPN is a tool with trade-offs, not a shield.',
    sections: [
      { h: 'HTTPS', p: ['Nearly all reputable sites use HTTPS, which encrypts traffic between you and the site, even on an open café network. Look for the padlock and a correct address, and do not click through certificate warnings.'] },
      { h: 'What a VPN does', p: ['A VPN encrypts your traffic to the VPN provider, so the local network cannot see it, but the provider can. It does not make you anonymous or protect you from phishing or malware. Choose a provider with a clear privacy policy, or use mobile data for sensitive tasks.'] },
      { h: 'Habits', p: ['Turn off auto-join for open Wi-Fi networks. Use MFA so a stolen password is not enough. Keep the browser updated, and limit extensions to those you need from reputable publishers.'] },
    ],
    actions: ['Do not click past browser certificate warnings.', 'Disable auto-connect to open networks.', 'Use mobile data for banking if you are unsure.', 'Remove browser extensions you do not use.'],
    quiz: [
      { q: 'What does a VPN not protect you from?', options: ['Others on the café Wi-Fi reading your traffic', 'Phishing and malware you download', 'Both of the above', 'Neither'], answer: 1, why: 'A VPN only wraps the connection; it cannot stop you giving a password to a fake site.' },
      { q: 'Your browser shows a certificate warning for your bank. You...', options: ['Click through', 'Stop and do not sign in', 'Sign in quickly', 'Disable the warning'], answer: 1, why: 'The warning may mean someone is intercepting the connection.' },
    ],
    sources: [{ label: 'NCSC: top tips for staying secure online', url: 'https://www.ncsc.gov.uk/collection/top-tips-for-staying-secure-online' }, { label: 'CISA Secure Our World', url: 'https://www.cisa.gov/secure-our-world' }],
    keywords: ['public wifi', 'vpn', 'https', 'browser', 'extension', 'certificate'],
  },
];

export const lessonById = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);
