export interface RtiInput { applicant: string; address: string; authority: string; pioAddress: string; subject: string; items: string; period: string; place: string; bpl: boolean }

/** Builds a draft RTI application. Nothing is sent anywhere; the user prints or posts it themselves. */
export function draftRti(i: RtiInput, today: string): string {
  const items = i.items.split('\n').map((s) => s.trim()).filter(Boolean).map((s, n) => `${n + 1}. ${s}`).join('\n');
  return [
    'To,',
    'The Public Information Officer,',
    i.authority || '[Name of public authority]',
    i.pioAddress || '[Address of the Public Information Officer]',
    '',
    `Date: ${today}`,
    `Subject: Request for information under Section 6(1) of the Right to Information Act, 2005 – ${i.subject || '[subject]'}`,
    '',
    'Sir/Madam,',
    '',
    'Under Section 6(1) of the Right to Information Act, 2005, I request the following information' + (i.period ? ` for the period ${i.period}` : '') + ':',
    '',
    items || '1. [Describe the information you want, one point per line]',
    '',
    i.bpl ? 'I belong to a below-poverty-line family and request exemption from the application fee under Section 7(5) of the Act. A copy of my BPL certificate is enclosed.' : 'I am enclosing the application fee as prescribed for this public authority.',
    '',
    'If any part of the information is held by another public authority, please transfer this request to that authority under Section 6(3) and inform me.',
    'If any information is refused, please give the reasons and the details of the appellate authority as required by Section 7(8).',
    '',
    'I am a citizen of India.',
    '',
    'Yours faithfully,',
    i.applicant || '[Your name]',
    i.address || '[Your postal address]',
    i.place ? `Place: ${i.place}` : '',
  ].filter((l, idx, arr) => !(l === '' && arr[idx - 1] === '')).join('\n');
}
