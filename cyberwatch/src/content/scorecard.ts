export interface Option { label: string; points: 0 | 1 | 2 | 3 }
export interface Question { id: string; domain: DomainId; text: string; why: string; options: Option[]; fix: string; effort: 'Minutes' | 'An hour' | 'Ongoing' }
export type DomainId = 'passwords' | 'mfa' | 'updates' | 'recovery' | 'devices' | 'backups';
export interface Domain { id: DomainId; name: string; weight: number; lesson: string; blurb: string }

/** Weights add to 100. MFA and passwords carry the most because account takeover is the most common harm to individuals. */
export const DOMAINS: Domain[] = [
  { id: 'passwords', name: 'Passwords', weight: 20, lesson: 'passwords', blurb: 'How you create, store and reuse passwords.' },
  { id: 'mfa', name: 'Multi-factor authentication', weight: 22, lesson: 'mfa', blurb: 'The second step that stops a stolen password being enough.' },
  { id: 'updates', name: 'Updates', weight: 18, lesson: 'updates', blurb: 'Whether known flaws are fixed on your devices.' },
  { id: 'recovery', name: 'Account recovery', weight: 10, lesson: 'account-recovery', blurb: 'How an attacker, or you, can get back into an account.' },
  { id: 'devices', name: 'Device security', weight: 15, lesson: 'home-network', blurb: 'Locks, encryption and where you install apps from.' },
  { id: 'backups', name: 'Backups', weight: 15, lesson: 'backups', blurb: 'Whether you could recover from loss or ransomware.' },
];

export const QUESTIONS: Question[] = [
  { id: 'p1', domain: 'passwords', text: 'How do you keep track of your passwords?', why: 'Unique, long passwords are only realistic with a tool to remember them.',
    options: [{ label: 'I use the same one or two everywhere', points: 0 }, { label: 'I remember or write down different ones, some of them simple', points: 1 }, { label: 'My browser or phone saves them', points: 2 }, { label: 'A password manager, with a long master passphrase', points: 3 }],
    fix: 'Set up a password manager and move your most important accounts into it, starting with email.', effort: 'An hour' },
  { id: 'p2', domain: 'passwords', text: 'How many of your accounts share a password with another account?', why: 'When one site is breached, attackers try the same password everywhere else.',
    options: [{ label: 'Most of them', points: 0 }, { label: 'Several', points: 1 }, { label: 'One or two minor ones', points: 2 }, { label: 'None', points: 3 }],
    fix: 'Replace reused passwords, starting with email, banking and shopping, with unique ones.', effort: 'An hour' },
  { id: 'p3', domain: 'passwords', text: 'Have you checked whether your email address appeared in a known data breach?', why: 'Knowing which password leaked lets you change it before it is used.',
    options: [{ label: 'I have never checked', points: 0 }, { label: 'I know the idea but have not checked', points: 1 }, { label: 'I checked and did nothing', points: 1 }, { label: 'I checked and changed any reused passwords', points: 3 }],
    fix: 'Enter your email addresses at haveibeenpwned.com and change the passwords for any breach it lists.', effort: 'Minutes' },

  { id: 'm1', domain: 'mfa', text: 'Is multi-factor authentication on for your main email account?', why: 'Email resets everything else, so it is the most valuable account to protect.',
    options: [{ label: 'No', points: 0 }, { label: 'I am not sure', points: 0 }, { label: 'Yes, with a code sent by SMS', points: 2 }, { label: 'Yes, with an authenticator app, security key or passkey', points: 3 }],
    fix: 'Turn on MFA for your email account today, preferably with an authenticator app or passkey.', effort: 'Minutes' },
  { id: 'm2', domain: 'mfa', text: 'What about your bank, payments and shopping accounts?', why: 'These hold money and card details. Most offer a second step if you switch it on.',
    options: [{ label: 'None have it', points: 0 }, { label: 'A few do', points: 1 }, { label: 'Most do', points: 2 }, { label: 'All of them, and I use app or device based confirmation where offered', points: 3 }],
    fix: 'List your banking, payment and shopping accounts and enable the strongest second step each one offers.', effort: 'An hour' },
  { id: 'm3', domain: 'mfa', text: 'If you lost your phone, could you still get into your key accounts?', why: 'MFA without a plan for loss can lock you out, which pushes people to switch it off.',
    options: [{ label: 'No', points: 0 }, { label: 'I do not know', points: 0 }, { label: 'Probably, backup codes are on the same phone', points: 1 }, { label: 'Yes, I keep backup codes offline or have a second method', points: 3 }],
    fix: 'Save the backup codes for your main accounts somewhere offline, and add a second sign-in method.', effort: 'An hour' },

  { id: 'u1', domain: 'updates', text: 'How do you handle updates for your phone and computer?', why: 'Most attacks use flaws for which a fix already exists.',
    options: [{ label: 'I postpone or ignore them', points: 0 }, { label: 'I update when I remember', points: 1 }, { label: 'Automatic for most things', points: 2 }, { label: 'Automatic, and I restart when asked', points: 3 }],
    fix: 'Turn on automatic updates and restart when your device asks.', effort: 'Minutes' },
  { id: 'u2', domain: 'updates', text: 'And your apps and web browser?', why: 'Browsers and apps are the front line and are updated often.',
    options: [{ label: 'I rarely update them', points: 0 }, { label: 'Sometimes', points: 1 }, { label: 'Automatically for most', points: 2 }, { label: 'Automatically for all, and I remove apps I no longer use', points: 3 }],
    fix: 'Enable auto-update in your app store and browser, and uninstall unused apps and extensions.', effort: 'Minutes' },
  { id: 'u3', domain: 'updates', text: 'What about devices that rarely tell you to update, such as your router, cameras or old tablets?', why: 'Forgotten devices are easy targets and sit inside your network.',
    options: [{ label: 'I have not thought about them', points: 0 }, { label: 'I know I should', points: 1 }, { label: 'I have checked the router once', points: 2 }, { label: 'I check them regularly and replace unsupported ones', points: 3 }],
    fix: 'Log in to your router, check for firmware updates, and replace devices the maker no longer supports.', effort: 'An hour' },

  { id: 'r1', domain: 'recovery', text: 'Are the recovery email and phone number on your important accounts current and yours?', why: 'Whoever controls the recovery address can take the account.',
    options: [{ label: 'I do not know', points: 0 }, { label: 'Some are out of date', points: 1 }, { label: 'Mostly current', points: 2 }, { label: 'I checked within the last year', points: 3 }],
    fix: 'Open the security settings of your email, banking and social accounts and confirm the recovery details.', effort: 'An hour' },
  { id: 'r2', domain: 'recovery', text: 'A caller says they are from your bank and asks for the one-time code just sent to you. What would you do?', why: 'Real staff never need your code; it is the key to your account.',
    options: [{ label: 'Read it out, they sent it so it must be fine', points: 0 }, { label: 'Read it if they know my name and details', points: 0 }, { label: 'Hesitate, but probably help', points: 1 }, { label: 'Refuse, hang up, and call the number on my card', points: 3 }],
    fix: 'Adopt one rule: never share a code, PIN or password with anyone who contacts you. Call back on the number on your card.', effort: 'Minutes' },
  { id: 'r3', domain: 'recovery', text: 'Do you know what to do first if an account of yours is taken over?', why: 'The first hour decides how much damage is done.',
    options: [{ label: 'No idea', points: 0 }, { label: 'I would work it out', points: 1 }, { label: 'I know the main steps', points: 2 }, { label: 'I know the steps and have the bank, helpline 1930 and cybercrime.gov.in saved', points: 3 }],
    fix: 'Read the "When something goes wrong" lesson and save the key contacts in your phone.', effort: 'Minutes' },

  { id: 'd1', domain: 'devices', text: 'How is your phone locked?', why: 'A lost or stolen phone is a lost identity if it opens without a lock.',
    options: [{ label: 'No lock, or a simple swipe', points: 0 }, { label: 'A pattern or a short PIN', points: 1 }, { label: 'A 6 digit or longer PIN', points: 2 }, { label: 'A strong PIN or passphrase, with biometrics for convenience', points: 3 }],
    fix: 'Set a 6 digit or longer PIN and turn on auto-lock after a short time.', effort: 'Minutes' },
  { id: 'd2', domain: 'devices', text: 'Are your phone and laptop encrypted, with find-my-device turned on?', why: 'Encryption protects the data if the device is lost; tracking helps recover or wipe it.',
    options: [{ label: 'No', points: 0 }, { label: 'I do not know', points: 1 }, { label: 'One of the two', points: 2 }, { label: 'Both are', points: 3 }],
    fix: 'Check your phone and laptop settings for device encryption and find-my-device, and switch both on.', effort: 'Minutes' },
  { id: 'd3', domain: 'devices', text: 'Where do you install apps and programs from?', why: 'Pirated and sideloaded apps are a common way for malware to arrive.',
    options: [{ label: 'Anywhere, including links that people send', points: 0 }, { label: 'Mostly stores, sometimes files from elsewhere', points: 1 }, { label: 'Official stores and official sites', points: 2 }, { label: 'Official sources only, and I check the permissions an app asks for', points: 3 }],
    fix: 'Install only from official stores and the maker\'s own site, and review the permissions of the apps you have.', effort: 'An hour' },

  { id: 'b1', domain: 'backups', text: 'How do you back up your photos and important files?', why: 'Backups turn loss, theft and ransomware into an inconvenience.',
    options: [{ label: 'I do not', points: 0 }, { label: 'Occasionally, by hand', points: 1 }, { label: 'Automatically to one place', points: 2 }, { label: 'Automatically to more than one place', points: 3 }],
    fix: 'Turn on automatic backup for your phone and laptop, and add a second destination.', effort: 'An hour' },
  { id: 'b2', domain: 'backups', text: 'Have you ever tried restoring from your backup?', why: 'A backup that has never been restored is a hope, not a plan.',
    options: [{ label: 'No', points: 0 }, { label: 'I do not know how', points: 0 }, { label: 'Once, long ago', points: 2 }, { label: 'Yes, within the last year', points: 3 }],
    fix: 'Restore a few files from your backup this month and open them.', effort: 'Minutes' },
  { id: 'b3', domain: 'backups', text: 'Is at least one backup kept separate, offline or with old versions, where ransomware could not reach it?', why: 'Anything permanently connected can be encrypted along with the original.',
    options: [{ label: 'No', points: 0 }, { label: 'I am not sure', points: 1 }, { label: 'Probably, my cloud keeps old versions', points: 2 }, { label: 'Yes, an offline copy or a versioned service', points: 3 }],
    fix: 'Keep one backup disconnected, or use a service that retains previous versions for at least 30 days.', effort: 'An hour' },
];

export const TIERS = [
  { min: 80, name: 'Strong', text: 'Your habits are in good shape. The remaining actions, if any, are refinements.' },
  { min: 60, name: 'Good', text: 'A solid base. A few changes would close the larger gaps.' },
  { min: 40, name: 'Fair', text: 'Some protections are in place, but gaps remain that attackers commonly use. The actions below are the highest value fixes.' },
  { min: 0, name: 'Needs attention', text: 'Several common risks are open. The good news is that the first few fixes take minutes and make the biggest difference.' },
];
