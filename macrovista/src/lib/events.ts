export type EventKind = 'crisis' | 'monetary' | 'trade' | 'energy' | 'health';
export interface EconEvent {
  id: string; name: string; kind: EventKind;
  start: number; end?: number;
  /** The year used as the centre of the data window */
  focus: number;
  /** Plain statement of what happened (historical record, not statistics). */
  record: string;
  source: { label: string; url: string };
}
/** Events are historical records with a citation. Each description states only what the cited source supports. */
export const EVENTS: EconEvent[] = [
  { id: 'depression', name: 'The Great Depression', kind: 'crisis', start: 1929, end: 1939, focus: 1931,
    record: 'A severe, worldwide economic contraction that began after the 1929 US stock market crash and lasted through the 1930s.',
    source: { label: 'Federal Reserve History: The Great Depression', url: 'https://www.federalreservehistory.org/essays/great-depression' } },
  { id: 'bretton', name: 'Bretton Woods conference', kind: 'monetary', start: 1944, focus: 1944,
    record: 'Delegates meeting at Bretton Woods, New Hampshire, created the International Monetary Fund and the World Bank and set up an exchange-rate system in which currencies were pegged to the US dollar, which was convertible to gold.',
    source: { label: 'Federal Reserve History: Creation of the Bretton Woods System', url: 'https://www.federalreservehistory.org/essays/bretton-woods-created' } },
  { id: 'gatt', name: 'General Agreement on Tariffs and Trade (GATT)', kind: 'trade', start: 1947, focus: 1947,
    record: 'The GATT was agreed in 1947 as a framework for reducing tariffs and other trade barriers. It operated through rounds of negotiations until the World Trade Organization replaced it in 1995.',
    source: { label: 'WTO: The GATT years, from Havana to Marrakesh', url: 'https://www.wto.org/english/thewto_e/whatis_e/tif_e/fact4_e.htm' } },
  { id: 'nixon', name: 'End of dollar–gold convertibility', kind: 'monetary', start: 1971, focus: 1971,
    record: 'In August 1971 the United States ended the convertibility of the dollar into gold, which led to the end of the Bretton Woods exchange-rate system.',
    source: { label: 'Federal Reserve History: Nixon ends convertibility of US dollars to gold', url: 'https://www.federalreservehistory.org/essays/gold-convertibility-ends' } },
  { id: 'oil73', name: 'Oil shock of 1973–74', kind: 'energy', start: 1973, end: 1974, focus: 1974,
    record: 'Oil exporters restricted supply in late 1973 and oil prices rose sharply over the following months.',
    source: { label: 'Federal Reserve History: Oil Shock of 1973–74', url: 'https://www.federalreservehistory.org/essays/oil-shock-of-1973-74' } },
  { id: 'oil79', name: 'Oil shock of 1978–79', kind: 'energy', start: 1978, end: 1979, focus: 1979,
    record: 'Disruption to oil supply, linked to the Iranian revolution, led to a second large rise in oil prices.',
    source: { label: 'Federal Reserve History: Oil Shock of 1978–79', url: 'https://www.federalreservehistory.org/essays/oil-shock-of-1978-79' } },
  { id: 'wto', name: 'World Trade Organization established', kind: 'trade', start: 1995, focus: 1995,
    record: 'The World Trade Organization began operating on 1 January 1995, succeeding the GATT.',
    source: { label: 'WTO: The GATT years, from Havana to Marrakesh', url: 'https://www.wto.org/english/thewto_e/whatis_e/tif_e/fact4_e.htm' } },
  { id: 'asia', name: 'Asian financial crisis', kind: 'crisis', start: 1997, end: 1998, focus: 1998,
    record: 'A financial crisis that began in Thailand in mid-1997 spread to other East and Southeast Asian economies, bringing sharp currency falls and recessions.',
    source: { label: 'Federal Reserve History: Asian Financial Crisis', url: 'https://www.federalreservehistory.org/essays/asian-financial-crisis' } },
  { id: 'china', name: 'China joins the WTO', kind: 'trade', start: 2001, focus: 2001,
    record: 'China became a member of the World Trade Organization on 11 December 2001.',
    source: { label: 'WTO: China, member information', url: 'https://www.wto.org/english/thewto_e/countries_e/china_e.htm' } },
  { id: 'gfc', name: 'Global financial crisis and Great Recession', kind: 'crisis', start: 2007, end: 2009, focus: 2009,
    record: 'The US recession ran from December 2007 to June 2009, the longest since World War II. Lehman Brothers filed for bankruptcy in September 2008, and the crisis spread through global financial markets.',
    source: { label: 'Federal Reserve History: The Great Recession', url: 'https://www.federalreservehistory.org/essays/great-recession-of-200709' } },
  { id: 'covid', name: 'COVID-19 pandemic', kind: 'health', start: 2020, end: 2021, focus: 2020,
    record: 'On 11 March 2020 the World Health Organization characterised COVID-19 as a pandemic. Public-health measures and travel restrictions disrupted economic activity and trade in many countries.',
    source: { label: 'WHO Director-General’s remarks, 11 March 2020', url: 'https://www.who.int/news-room/speeches/item/who-director-general-s-opening-remarks-at-the-media-briefing-on-covid-19---11-march-2020' } },
];
export const KIND_LABEL: Record<EventKind, string> = { crisis: 'Crisis', monetary: 'Monetary system', trade: 'Trade policy', energy: 'Energy', health: 'Health' };
