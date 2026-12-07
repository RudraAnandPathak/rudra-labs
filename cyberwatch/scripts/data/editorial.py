"""Editorial selections: which items CYBERWATCH chooses to feature. The facts (dates, scores, descriptions) are never typed
here; they are fetched from NVD at build time. Only the *choice* and the short nickname are ours, and the validator drops any
entry whose id NVD does not return.
"""

# Widely discussed vulnerabilities. 'nickname' is the name the security community uses for it; 'why' is one sentence on why it
# is widely cited, written to be checkable against the NVD description and the cited advisory.
NOTABLE_CVES = [
    {'id': 'CVE-2014-0160', 'nickname': 'Heartbleed', 'why': 'A flaw in the OpenSSL heartbeat extension let a remote client read memory from the server.'},
    {'id': 'CVE-2014-6271', 'nickname': 'Shellshock', 'why': 'Bash evaluated commands hidden in environment variables, which web servers and other programs passed it from remote input.'},
    {'id': 'CVE-2017-0144', 'nickname': 'EternalBlue', 'why': 'A flaw in Microsoft SMBv1 that allowed remote code execution; it was used by the WannaCry worm in 2017.'},
    {'id': 'CVE-2017-5754', 'nickname': 'Meltdown', 'why': 'A processor design issue that let one program read memory it should not be able to see.'},
    {'id': 'CVE-2017-5753', 'nickname': 'Spectre (variant 1)', 'why': 'A processor speculative-execution issue that can leak data across security boundaries.'},
    {'id': 'CVE-2017-5638', 'nickname': 'Apache Struts file-upload flaw', 'why': 'A remote code execution flaw in the Struts web framework, exploited widely soon after disclosure.'},
    {'id': 'CVE-2019-0708', 'nickname': 'BlueKeep', 'why': 'A pre-authentication remote code execution flaw in Windows Remote Desktop Services.'},
    {'id': 'CVE-2020-1472', 'nickname': 'Zerologon', 'why': 'A cryptographic flaw in the Netlogon protocol that could let an attacker become a domain controller account.'},
    {'id': 'CVE-2021-44228', 'nickname': 'Log4Shell', 'why': 'Remote code execution in the Apache Log4j logging library through attacker-controlled log messages.'},
    {'id': 'CVE-2021-26855', 'nickname': 'ProxyLogon', 'why': 'A server-side request forgery in Microsoft Exchange Server that began a chain leading to remote code execution.'},
    {'id': 'CVE-2021-34527', 'nickname': 'PrintNightmare', 'why': 'A flaw in the Windows Print Spooler service allowing remote code execution or privilege escalation.'},
    {'id': 'CVE-2021-3156', 'nickname': 'Baron Samedit', 'why': 'A heap overflow in sudo that let a local user gain root privileges.'},
    {'id': 'CVE-2022-22965', 'nickname': 'Spring4Shell', 'why': 'Remote code execution in Spring Framework through data binding in certain deployments.'},
    {'id': 'CVE-2022-0847', 'nickname': 'Dirty Pipe', 'why': 'A Linux kernel flaw that let an unprivileged user overwrite data in read-only files.'},
    {'id': 'CVE-2023-34362', 'nickname': 'MOVEit Transfer SQL injection', 'why': 'A SQL injection in a managed file-transfer product that was exploited in many organisations\' data-theft incidents.'},
    {'id': 'CVE-2023-44487', 'nickname': 'HTTP/2 Rapid Reset', 'why': 'A protocol-level weakness in HTTP/2 that enabled record-size denial-of-service attacks.'},
    {'id': 'CVE-2023-4863', 'nickname': 'libwebp heap overflow', 'why': 'A heap buffer overflow in the WebP image library that affected browsers and many other applications.'},
    {'id': 'CVE-2024-3094', 'nickname': 'xz Utils backdoor', 'why': 'Malicious code was found in the xz compression library\'s release tarballs, caught before reaching most stable distributions.'},
    {'id': 'CVE-2024-6387', 'nickname': 'regreSSHion', 'why': 'A signal-handler race condition in OpenSSH\'s server that could allow unauthenticated remote code execution.'},
]

# Milestones are dated facts about the field. Each cites a page where it can be checked; the validator requires a URL.
MILESTONES = [
    {'date': '1988-11-02', 'precision': 'day', 'title': 'Morris worm spreads across the early internet', 'category': 'Incident',
     'detail': 'One of the first widely spread internet worms. Its aftermath led to the creation of the CERT Coordination Center.',
     'source': 'Wikipedia', 'url': 'https://en.wikipedia.org/wiki/Morris_worm'},
    {'date': '1999-09-01', 'precision': 'month', 'title': 'The CVE programme begins', 'category': 'Milestone',
     'detail': 'MITRE launched the Common Vulnerabilities and Exposures list, the shared naming scheme for publicly known vulnerabilities.',
     'source': 'CVE Program', 'url': 'https://www.cve.org/About/History'},
    {'date': '2000-10-17', 'precision': 'day', 'title': 'India\'s Information Technology Act comes into force', 'category': 'Policy',
     'detail': 'India\'s first law on electronic commerce and cybercrime.',
     'source': 'Wikipedia', 'url': 'https://en.wikipedia.org/wiki/Information_Technology_Act,_2000'},
    {'date': '2004-01-01', 'precision': 'month', 'title': 'CERT-In becomes operational', 'category': 'Milestone',
     'detail': 'The Indian Computer Emergency Response Team began operating as India\'s national agency for cyber incident response.',
     'source': 'Wikipedia', 'url': 'https://en.wikipedia.org/wiki/Indian_Computer_Emergency_Response_Team'},
    {'date': '2015-06-01', 'precision': 'month', 'title': 'CVSS version 3.0 published', 'category': 'Standard',
     'detail': 'FIRST published the third major version of the Common Vulnerability Scoring System, the 0-10 severity scale used in the vulnerability explorer.',
     'source': 'FIRST', 'url': 'https://www.first.org/cvss/'},
    {'date': '2018-05-25', 'precision': 'day', 'title': 'The EU General Data Protection Regulation applies', 'category': 'Policy',
     'detail': 'GDPR began to apply, setting breach-notification duties and penalties that shaped how many organisations disclose incidents.',
     'source': 'EUR-Lex', 'url': 'https://eur-lex.europa.eu/eli/reg/2016/679/oj'},
    {'date': '2022-04-28', 'precision': 'day', 'title': 'CERT-In issues directions on incident reporting', 'category': 'Policy',
     'detail': 'Directions under section 70B(6) of the IT Act require covered entities to report specified cyber incidents to CERT-In within six hours.',
     'source': 'CERT-In', 'url': 'https://www.cert-in.org.in/Directions70B.jsp'},
    {'date': '2023-08-11', 'precision': 'day', 'title': 'India enacts the Digital Personal Data Protection Act', 'category': 'Policy',
     'detail': 'India\'s data-protection law received presidential assent.',
     'source': 'Wikipedia', 'url': 'https://en.wikipedia.org/wiki/Digital_Personal_Data_Protection_Act,_2023'},
    {'date': '2023-11-01', 'precision': 'month', 'title': 'CVSS version 4.0 published', 'category': 'Standard',
     'detail': 'FIRST released CVSS v4.0, adding finer exploit-maturity and supplemental metrics.',
     'source': 'FIRST', 'url': 'https://www.first.org/cvss/v4-0/'},
]
