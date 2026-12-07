export interface Term { term: string; aka?: string[]; def: string; example?: string; see?: string; seeLabel?: string; group: 'Basics' | 'Attacks' | 'Defences' | 'Vulnerability data' | 'Privacy' }

/** Written for CYBERWATCH in plain language. For formal definitions see the NIST Computer Security Resource Center glossary. */
export const GLOSSARY_SOURCE = { label: 'NIST CSRC glossary', url: 'https://csrc.nist.gov/glossary' };

export const GLOSSARY: Term[] = [
  // Basics
  { group: 'Basics', term: 'Threat actor', aka: ['attacker', 'adversary'], def: 'A person or group that carries out, or tries to carry out, a harmful action against a system or its users. Motives range from money to espionage to disruption.' },
  { group: 'Basics', term: 'Vulnerability', aka: ['flaw', 'security hole'], def: 'A weakness in software, hardware or a process that an attacker could use. A vulnerability is not an attack; it is the opening that an attack might use.' },
  { group: 'Basics', term: 'Exploit', def: 'A method or piece of code that takes advantage of a vulnerability. Defenders study exploits to know what to fix and how to detect misuse.' },
  { group: 'Basics', term: 'Attack surface', def: 'Everything about a system that an attacker could reach: open services, web pages, accounts, apps, even staff who answer the phone. A smaller surface means fewer ways in.' },
  { group: 'Basics', term: 'Risk', def: 'How likely something bad is and how much it would cost if it happened. A severe flaw nobody can reach may be lower risk than a modest one that is exposed and exploited.' },
  { group: 'Basics', term: 'Patch', aka: ['security update', 'fix'], def: 'A software update that removes a vulnerability. Applying patches promptly is one of the most effective defences there is.' },
  { group: 'Basics', term: 'Zero-day', aka: ['0-day'], def: 'A vulnerability that attackers are using, or could use, before the vendor has released a fix. "Zero days" refers to the days the vendor has had to prepare.' },
  { group: 'Basics', term: 'Incident', aka: ['security incident'], def: 'An event that harms, or threatens to harm, the confidentiality, integrity or availability of information or systems.' },
  { group: 'Basics', term: 'Confidentiality, integrity, availability', aka: ['CIA triad', 'CIA'], def: 'The three goals of security: keep information private (confidentiality), keep it correct and unaltered (integrity), and keep it usable when needed (availability).' },
  { group: 'Basics', term: 'Encryption', def: 'Scrambling data with a key so only someone holding the right key can read it. It protects data in storage and while travelling over a network.' },
  { group: 'Basics', term: 'Hash', aka: ['hashing'], def: 'A one-way fingerprint of data. Sites should store a salted hash of your password rather than the password, so a stolen database does not hand over the passwords directly.' },
  { group: 'Basics', term: 'Firewall', def: 'A filter that allows or blocks network traffic according to rules. It reduces exposure but does not stop attacks that arrive through allowed paths such as email.' },
  { group: 'Basics', term: 'VPN', aka: ['virtual private network'], def: 'An encrypted tunnel between your device and another network. It hides your traffic from the local network and gives the VPN operator visibility instead, so trust matters.' },
  { group: 'Basics', term: 'Botnet', def: 'A network of infected devices controlled together by an attacker, often used to send spam or flood a site with traffic.' },
  // Attacks
  { group: 'Attacks', term: 'Phishing', def: 'A message that pretends to come from a trusted party to trick you into clicking, signing in, paying or sharing something. Email is common, but so are SMS (smishing), calls (vishing) and messaging apps.', example: 'A text that says your parcel is held and asks for a small fee on a look-alike website.' },
  { group: 'Attacks', term: 'Spear phishing', def: 'Phishing aimed at a specific person or organisation, using details about them to look believable.' },
  { group: 'Attacks', term: 'Social engineering', def: 'Manipulating people, rather than breaking technology, to get access or information. Urgency, authority and fear are the usual levers.' },
  { group: 'Attacks', term: 'Ransomware', def: 'Malware that locks or steals an organisation\'s data and demands payment. Many groups now steal data first and threaten to publish it, so backups alone are not a full answer.' },
  { group: 'Attacks', term: 'Malware', def: 'Software built to harm or spy: viruses, trojans, spyware, ransomware and similar.' },
  { group: 'Attacks', term: 'Credential stuffing', def: 'Trying email and password pairs leaked from one site on many other sites, hoping people reused them. Unique passwords defeat it.' },
  { group: 'Attacks', term: 'Brute force', def: 'Guessing passwords or keys by trying very many possibilities. Long passwords, rate limits and lockouts slow it down.' },
  { group: 'Attacks', term: 'Man-in-the-middle', aka: ['MITM', 'adversary-in-the-middle'], def: 'An attacker secretly sitting between two parties and reading or changing what passes between them. HTTPS and certificate checks guard against it.' },
  { group: 'Attacks', term: 'DDoS', aka: ['denial of service', 'distributed denial of service'], def: 'Flooding a service with traffic so real users cannot reach it. It disrupts availability but does not by itself steal data.' },
  { group: 'Attacks', term: 'SQL injection', aka: ['SQLi'], def: 'Sending crafted input that a website passes into its database query as if it were part of the query. Developers prevent it with parameterised queries.' },
  { group: 'Attacks', term: 'Cross-site scripting', aka: ['XSS'], def: 'A flaw that lets an attacker make a trusted website run their script in your browser. It is prevented by treating user input as data and encoding output.' },
  { group: 'Attacks', term: 'Remote code execution', aka: ['RCE'], def: 'A flaw that lets an attacker run their own commands on a system from afar. It is usually rated as among the most serious kinds of vulnerability.' },
  { group: 'Attacks', term: 'Privilege escalation', def: 'Gaining more rights than you were given, for example going from an ordinary user to an administrator.' },
  { group: 'Attacks', term: 'Supply chain attack', def: 'Compromising a supplier, update channel or software library so the damage reaches everyone who depends on it.' },
  { group: 'Attacks', term: 'Business email compromise', aka: ['BEC'], def: 'Fraud where an attacker takes over or imitates a business email account to redirect a payment. Checking changed bank details by phone stops most of it.' },
  { group: 'Attacks', term: 'SIM swap', def: 'Persuading a mobile operator to move your number to a SIM the attacker holds, so they receive your calls and one-time codes by SMS.' },
  { group: 'Attacks', term: 'Deepfake', def: 'Audio, image or video made or altered by AI to look real. Used in fraud, for example a cloned voice asking for urgent money.' },
  // Defences
  { group: 'Defences', term: 'Multi-factor authentication', aka: ['MFA', '2FA', 'two-factor', 'two-step verification'], def: 'Signing in with two or more different kinds of proof, such as a password plus a code or a security key. It stops most account takeovers that start with a stolen password.', see: 'https://www.cisa.gov/MFA', seeLabel: 'CISA: more than a password' },
  { group: 'Defences', term: 'Passkey', def: 'A sign-in method that replaces the password with a cryptographic key stored on your device and unlocked by your fingerprint, face or PIN. It cannot be typed into a fake site.', see: 'https://fidoalliance.org/passkeys/', seeLabel: 'FIDO Alliance' },
  { group: 'Defences', term: 'Password manager', def: 'An app that creates and stores a different strong password for every account, and fills it only on the correct site. That also helps you notice look-alike sites.' },
  { group: 'Defences', term: 'Security key', aka: ['hardware key', 'FIDO2'], def: 'A small physical device used as a second factor. It is among the strongest protections against phishing because it checks the website it is talking to.' },
  { group: 'Defences', term: 'One-time password', aka: ['OTP', 'authenticator code'], def: 'A code that works once, sent by SMS or made by an app. Never read one out to anyone who calls you: no genuine bank or service will ask.' },
  { group: 'Defences', term: 'Backup', def: 'A separate copy of your data. A good backup is kept apart from the original, is versioned, and has been test-restored. The 3-2-1 rule is three copies, two kinds of storage, one off-site.' },
  { group: 'Defences', term: 'Least privilege', def: 'Giving each person or program only the access it needs. If that account is compromised, the damage is limited.' },
  { group: 'Defences', term: 'Network segmentation', def: 'Splitting a network into zones so a breach in one does not spread freely to the others.' },
  { group: 'Defences', term: 'Zero trust', def: 'A design approach that does not trust a device or user just for being "inside" the network; each request is checked.' },
  { group: 'Defences', term: 'Endpoint detection and response', aka: ['EDR'], def: 'Security software on laptops and servers that watches for suspicious behaviour and lets defenders investigate and isolate a device.' },
  { group: 'Defences', term: 'Incident response', def: 'The planned way an organisation detects, contains, removes and learns from an incident. Practised plans cut the damage.' },
  { group: 'Defences', term: 'Responsible disclosure', aka: ['coordinated disclosure'], def: 'Reporting a vulnerability privately to the vendor and allowing time to fix it before publishing details.' },
  { group: 'Defences', term: 'Auto-update', def: 'Letting devices and apps install security updates by themselves. For most people this is the single easiest protection.' },
  // Vulnerability data
  { group: 'Vulnerability data', term: 'CVE', aka: ['Common Vulnerabilities and Exposures'], def: 'A public identifier, such as CVE-2021-44228, given to a specific vulnerability so everyone can refer to the same one. A CVE entry names the flaw; it does not rate it.', see: 'https://www.cve.org/', seeLabel: 'CVE Program' },
  { group: 'Vulnerability data', term: 'NVD', aka: ['National Vulnerability Database'], def: 'The US government\'s database that adds scores, product lists and references to CVE entries. CYBERWATCH reads it live through its public API.', see: 'https://nvd.nist.gov/', seeLabel: 'NIST NVD' },
  { group: 'Vulnerability data', term: 'CVSS', aka: ['Common Vulnerability Scoring System', 'CVSS score'], def: 'A 0 to 10 score for how serious a vulnerability is in the abstract, built from how it can be reached, how hard it is, and what it affects. Bands: 0.1–3.9 low, 4.0–6.9 medium, 7.0–8.9 high, 9.0–10 critical. It is not a measure of how likely an attack is.', see: 'https://www.first.org/cvss/', seeLabel: 'FIRST CVSS' },
  { group: 'Vulnerability data', term: 'CVSS vector', aka: ['attack vector string'], def: 'The short code behind a CVSS score, such as AV:N/AC:L/PR:N, listing each factor. CYBERWATCH translates it into plain sentences.' },
  { group: 'Vulnerability data', term: 'KEV', aka: ['Known Exploited Vulnerabilities', 'CISA KEV'], def: 'A list kept by the US cyber agency CISA of vulnerabilities it has evidence are being exploited. Being on it is a strong sign a fix should be prioritised.', see: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog', seeLabel: 'CISA KEV catalog' },
  { group: 'Vulnerability data', term: 'EPSS', aka: ['Exploit Prediction Scoring System'], def: 'A modelled probability, from 0 to 1, that a vulnerability will see exploitation activity in the next 30 days. It is a forecast and can be wrong.', see: 'https://www.first.org/epss/', seeLabel: 'FIRST EPSS' },
  { group: 'Vulnerability data', term: 'CWE', aka: ['Common Weakness Enumeration'], def: 'A catalogue of kinds of software weakness, such as CWE-79 for cross-site scripting. Many CVEs can share one CWE; it shows the underlying mistake.', see: 'https://cwe.mitre.org/', seeLabel: 'MITRE CWE' },
  { group: 'Vulnerability data', term: 'CERT-In', aka: ['Indian Computer Emergency Response Team'], def: 'India\'s national agency for cyber incident response. It issues advisories on vulnerabilities and threats and receives incident reports.', see: 'https://www.cert-in.org.in/', seeLabel: 'CERT-In' },
  { group: 'Vulnerability data', term: 'CISA', aka: ['Cybersecurity and Infrastructure Security Agency'], def: 'The US government agency that coordinates cyber defence for civilian networks and publishes advisories and the KEV catalogue.' },
  { group: 'Vulnerability data', term: 'Advisory', aka: ['security advisory'], def: 'An official notice from a vendor or agency that describes a problem and how to fix or reduce it. CYBERWATCH separates advisories from news reports about the same event.' },
  { group: 'Vulnerability data', term: 'Indicator of compromise', aka: ['IOC'], def: 'A trace, such as a file hash or web address, that suggests a system has been attacked. Defenders share IOCs so others can check for them.' },
  // Privacy
  { group: 'Privacy', term: 'Data breach', def: 'An incident in which information is accessed or taken by someone who should not have it. Check whether your email appears in known breaches, then change reused passwords.' },
  { group: 'Privacy', term: 'Personal data', aka: ['personally identifiable information', 'PII'], def: 'Information that identifies you or can be linked to you: name, phone number, address, ID numbers, location, and more.' },
  { group: 'Privacy', term: 'Data minimisation', def: 'Collecting and keeping only the data you need. Information not stored cannot be breached.' },
  { group: 'Privacy', term: 'Digital Personal Data Protection Act', aka: ['DPDP Act', 'DPDP'], def: 'India\'s law on handling digital personal data, passed in 2023. It sets duties for organisations that process personal data and rights for the people it concerns.' },
  { group: 'Privacy', term: 'Metadata', def: 'Data about data, such as when and where a photo was taken or who a message was sent to. It can reveal a lot even when content is private.' },
  { group: 'Privacy', term: 'Tracking cookie', def: 'A small file a site or advertiser uses to recognise your browser across visits or sites. Browser settings and blockers limit it.' },
  { group: 'Privacy', term: 'End-to-end encryption', aka: ['E2EE'], def: 'Messages are encrypted on your device and can only be read by the recipient\'s device, not by the service in the middle.' },
];

export function findTerm(q: string): Term | null {
  const n = q.toLowerCase().trim().replace(/[?.!]+$/g, '');
  for (const t of GLOSSARY) {
    if (t.term.toLowerCase() === n) return t;
    if (t.aka?.some((a) => a.toLowerCase() === n)) return t;
  }
  return null;
}
