/**
 * Explanatory notes used by the AI Research Assistant's retrieval step.
 * These are TerraPulse-authored summaries of well-established science, each pointing to the
 * authoritative reference a reader should consult. They are labelled as "explanation" (not data)
 * in every answer.
 */
export interface KnowledgeDoc { id: string; title: string; text: string; ref: string; refUrl: string; tags: string[] }

export const KNOWLEDGE: KnowledgeDoc[] = [
  {
    id: "k_warming_cause", title: "Why global temperatures are rising",
    text: "Global surface temperature has risen mainly because human activities have increased the concentration of heat-trapping greenhouse gases – chiefly carbon dioxide from burning fossil fuels and land-use change, plus methane and nitrous oxide. These gases absorb outgoing infrared radiation and re-emit part of it downward, so the climate system accumulates energy. The IPCC Sixth Assessment Report concluded it is unequivocal that human influence has warmed the atmosphere, ocean and land, and estimated observed warming of about 1.1 °C for 2011–2020 relative to 1850–1900. Natural factors (solar variability, volcanic eruptions) and internal variability such as El Niño cause year-to-year fluctuations but do not explain the long-term trend.",
    ref: "IPCC AR6 WG1 Summary for Policymakers (2021)", refUrl: "https://www.ipcc.ch/report/ar6/wg1/chapter/summary-for-policymakers/", tags: ["temperature", "warming", "greenhouse", "cause", "climate change", "why"],
  },
  {
    id: "k_anomaly", title: "What a temperature anomaly is",
    text: "A temperature anomaly is the difference between an observed temperature and the average for a reference (baseline) period. Anomalies are used instead of absolute temperatures because they are more consistent across nearby locations and stations, which makes it possible to combine sparse measurements into regional and global averages. Different datasets use different baselines – NASA GISTEMP uses 1951–1980, NOAA uses 1901–2000 (or 20th century), Copernicus ERA5 uses 1991–2020 and the IPCC uses 1850–1900 as an approximation of pre-industrial – so anomaly values from different sources are only comparable after accounting for the baseline offset. Trends are unaffected by the choice of baseline.",
    ref: "NASA GISS – GISTEMP FAQ", refUrl: "https://data.giss.nasa.gov/gistemp/", tags: ["anomaly", "baseline", "temperature", "explain"],
  },
  {
    id: "k_co2", title: "Atmospheric carbon dioxide and the Keeling Curve",
    text: "Carbon dioxide has been measured continuously at Mauna Loa Observatory, Hawaii, since 1958 (the Keeling Curve). Concentrations show a seasonal cycle – falling during Northern Hemisphere summer as vegetation takes up CO₂ and rising in winter – superimposed on a persistent increase driven by fossil-fuel emissions and land-use change. Pre-industrial concentrations were about 280 ppm, based on ice-core records. CO₂ is long-lived: a substantial fraction of emitted CO₂ remains in the atmosphere for centuries, which is why concentrations keep rising even when annual emissions level off.",
    ref: "NOAA Global Monitoring Laboratory – Trends in CO₂", refUrl: "https://gml.noaa.gov/ccgg/trends/", tags: ["co2", "carbon dioxide", "keeling", "atmosphere", "mauna loa", "greenhouse"],
  },
  {
    id: "k_methane", title: "What atmospheric methane concentration indicates",
    text: "Methane (CH₄) is the second most important human-influenced greenhouse gas. Per molecule it traps far more heat than CO₂ but it is removed from the atmosphere in roughly a decade, mainly by reaction with hydroxyl radicals. Its concentration reflects the balance between sources – wetlands, agriculture (livestock and rice), fossil-fuel production, landfills and biomass burning – and this chemical sink. Global methane roughly stalled in the early 2000s and then resumed rising after about 2007, with very rapid growth in 2020–2022. The causes of recent growth are still being researched; studies point to increased microbial emissions (wetlands and agriculture) and possibly changes in the atmospheric sink. A rising global concentration indicates sources exceed removal; it does not by itself identify which source is responsible.",
    ref: "NOAA GML – Trends in atmospheric methane", refUrl: "https://gml.noaa.gov/ccgg/trends_ch4/", tags: ["methane", "ch4", "greenhouse", "atmosphere", "indicate"],
  },
  {
    id: "k_n2o", title: "Nitrous oxide",
    text: "Nitrous oxide (N₂O) is a long-lived greenhouse gas (lifetime above 100 years) that also depletes stratospheric ozone. The largest human source is agriculture, especially nitrogen fertiliser use and manure. Its concentration rises steadily, measured by NOAA's global flask network.",
    ref: "NOAA GML – Trends in N₂O", refUrl: "https://gml.noaa.gov/ccgg/trends_n2o/", tags: ["n2o", "nitrous oxide", "greenhouse", "agriculture"],
  },
  {
    id: "k_deforestation_climate", title: "The relationship between deforestation and climate change",
    text: "Forests store large amounts of carbon in biomass and soils. When forests are cleared or burned, much of that carbon is released as CO₂, so deforestation is a significant source of greenhouse-gas emissions (land-use change emissions are estimated in the Global Carbon Budget). Deforestation also removes a carbon sink, and changes local climate through reduced evapotranspiration and altered surface reflectivity – tropical deforestation generally warms and dries the local surface. In the other direction, a warmer, drier climate raises the risk of drought stress and fire in forests, which can release further carbon. Tree cover loss detected by satellites is broader than deforestation: it includes harvest of plantations and temporary loss from fire, much of which may regrow.",
    ref: "Global Carbon Budget; IPCC AR6 WG1 Ch.5", refUrl: "https://globalcarbonbudget.org/", tags: ["deforestation", "forest", "climate", "carbon", "relationship", "tree cover"],
  },
  {
    id: "k_tree_cover_loss", title: "Tree cover loss versus deforestation",
    text: "The University of Maryland / Global Forest Watch tree cover loss dataset maps, from Landsat imagery at 30 m resolution, where vegetation taller than 5 m was removed or died in a given year. It does not distinguish natural from planted forests, and it counts loss whether or not the land later regrows – so it is not the same as permanent deforestation. Global Forest Watch publishes a separate driver classification (for example permanent agriculture, forestry, wildfire). FAO's forest area statistics, in contrast, are based on land use reported by countries and count net change, so the two sources can show very different numbers for the same country.",
    ref: "Global Forest Watch – Tree cover loss methodology", refUrl: "https://www.globalforestwatch.org/", tags: ["tree cover loss", "deforestation", "forest", "permanent", "temporary", "satellite"],
  },
  {
    id: "k_fire_detection", title: "What a satellite fire detection means",
    text: "NASA FIRMS active fire detections come from MODIS (1 km) and VIIRS (375 m) sensors. A detection marks a pixel that was significantly hotter than its surroundings during an overpass. It can be a wildfire, but also an agricultural burn, a prescribed burn, a gas flare, a volcano or an industrial heat source. Fires that are small, short-lived, under cloud or under dense canopy may be missed, and one large fire produces many detections, so detection counts are not counts of fires. Burnt-area products (such as GWIS) measure the area that burned rather than hot spots.",
    ref: "NASA FIRMS FAQ", refUrl: "https://www.earthdata.nasa.gov/data/tools/firms/faq", tags: ["fire", "wildfire", "firms", "detection", "satellite", "limitations"],
  },
  {
    id: "k_sea_level", title: "Why sea level is rising",
    text: "Global mean sea level rises for two main reasons: thermal expansion of seawater as the ocean warms, and the addition of water from melting glaciers and the Greenland and Antarctic ice sheets. Before 1993 global sea level is reconstructed from tide gauges; since 1993 satellite altimetry measures it nearly globally. The rate of rise has increased over the 20th and early 21st century. Regional sea-level change differs from the global mean because of ocean circulation, land subsidence or uplift, and gravitational effects of ice loss.",
    ref: "NOAA Climate.gov – Global sea level", refUrl: "https://www.climate.gov/news-features/understanding-climate/climate-change-global-sea-level", tags: ["sea level", "ocean", "ice", "rise"],
  },
  {
    id: "k_acidification", title: "Ocean acidification",
    text: "The ocean absorbs roughly a quarter of human CO₂ emissions. Dissolved CO₂ forms carbonic acid, lowering seawater pH and the availability of carbonate ions that corals, shellfish and some plankton need to build shells and skeletons. Long time series such as the Hawaii Ocean Time-series at Station ALOHA show surface pH declining steadily. pH cannot be measured directly from satellites; it is measured from ships, moorings and floats, or estimated by combining satellite data with models.",
    ref: "Hawaii Ocean Time-series (HOT)", refUrl: "https://hahana.soest.hawaii.edu/hot/", tags: ["ocean", "acidification", "ph", "co2", "carbonate"],
  },
  {
    id: "k_sea_ice", title: "Arctic sea ice",
    text: "Arctic sea-ice extent reaches its annual minimum in September. Satellite passive-microwave records since 1979 show a strong decline in September extent; extent is the area where ice concentration is at least 15 %. Ice thickness and volume, which are not captured by extent, have also declined. Year-to-year variation is large because summer weather strongly affects melt.",
    ref: "NSIDC Sea Ice Index", refUrl: "https://nsidc.org/data/g02135", tags: ["sea ice", "arctic", "ocean", "ice"],
  },
  {
    id: "k_pm25", title: "Fine particulate matter (PM2.5) and air quality",
    text: "PM2.5 are airborne particles smaller than 2.5 micrometres, from combustion (vehicles, industry, power, household fuels), dust, agricultural and wildfire smoke, and secondary formation from gases. They penetrate deep into the lungs and are strongly associated with cardiovascular and respiratory disease. The WHO 2021 air-quality guideline for annual mean PM2.5 is 5 µg/m³. Satellite-derived estimates combine aerosol optical depth with chemical transport models and ground monitors; they are estimates, especially uncertain where few monitors exist.",
    ref: "WHO Global Air Quality Guidelines (2021)", refUrl: "https://www.who.int/publications/i/item/9789240034228", tags: ["air quality", "pm2.5", "pollution", "health", "particulate"],
  },
  {
    id: "k_no2", title: "Nitrogen dioxide from satellites",
    text: "Nitrogen dioxide (NO₂) is emitted mainly by combustion in vehicles, power plants and industry. The TROPOMI instrument on ESA's Copernicus Sentinel-5P measures the NO₂ column – the amount of gas in the air above each point – not the concentration at ground level. Satellite maps reveal emission hotspots and shipping lanes, but daily values are affected by cloud and weather.",
    ref: "Copernicus Sentinel-5P", refUrl: "https://www.esa.int/Applications/Observing_the_Earth/Copernicus/Sentinel-5P", tags: ["no2", "nitrogen dioxide", "air", "sentinel", "tropomi", "atmosphere"],
  },
  {
    id: "k_projections", title: "Observations, models and projections",
    text: "Observed data are measurements (stations, buoys, satellites). Reanalyses such as ERA5 and MERRA-2 combine observations with a weather model to produce complete gridded fields – they are model-based estimates constrained by observations. Climate projections are model simulations of possible futures under assumed scenarios of emissions and land use (the Shared Socioeconomic Pathways, SSPs). A projection answers 'what would happen if emissions followed this pathway' – it is not a forecast or a guarantee. The spread between models and between scenarios is part of the result. Under the IPCC AR6 assessment, global warming by 2081–2100 relative to 1850–1900 is very likely 1.0–1.8 °C under the very low emissions scenario SSP1-1.9, 2.1–3.5 °C under the intermediate SSP2-4.5 and 3.3–5.7 °C under the very high SSP5-8.5.",
    ref: "IPCC AR6 WG1 Summary for Policymakers (2021), B.1.1", refUrl: "https://www.ipcc.ch/report/ar6/wg1/chapter/summary-for-policymakers/", tags: ["projection", "scenario", "ssp", "model", "future", "forecast", "observed", "modelled"],
  },
  {
    id: "k_water_stress", title: "Water stress",
    text: "SDG indicator 6.4.2 'level of water stress' is total freshwater withdrawn by all sectors divided by total renewable freshwater resources after accounting for environmental flow requirements. Values above 25 % indicate the start of water stress and above 100 % mean withdrawals exceed renewable supply (possible through fossil groundwater or desalination). National values hide strong differences between river basins and seasons.",
    ref: "FAO AQUASTAT – SDG 6.4.2", refUrl: "https://www.fao.org/aquastat/en/", tags: ["water", "water stress", "freshwater", "drought", "sdg"],
  },
  {
    id: "k_drought", title: "Drought indicators",
    text: "Drought has several definitions: meteorological (below-normal precipitation), agricultural (low soil moisture), hydrological (low streamflow and reservoir levels) and socio-economic. Precipitation anomalies, satellite soil-moisture products (such as NASA SMAP Level 4, which assimilates satellite data into a land model) and standardised indices are used to monitor them. A single dry year does not establish a trend; natural variability is large.",
    ref: "WMO Handbook of Drought Indicators and Indices (2016)", refUrl: "https://library.wmo.int/idurl/4/55169", tags: ["drought", "precipitation", "soil moisture", "water", "dry"],
  },
  {
    id: "k_extremes", title: "Extreme weather and disaster statistics",
    text: "The IPCC AR6 assessed that human-induced climate change is already affecting many weather and climate extremes, with high confidence for increases in hot extremes and heavy precipitation over most land regions. Disaster databases such as EM-DAT record events that caused casualties or damage; increases in recorded disaster counts over the 20th century largely reflect better reporting and growing exposure, not only changes in hazards, so counts should not be read directly as a climate trend.",
    ref: "IPCC AR6 WG1 Ch.11; EM-DAT", refUrl: "https://www.ipcc.ch/report/ar6/wg1/chapter/chapter-11/", tags: ["extreme", "weather", "disaster", "flood", "heatwave", "hazard"],
  },
  {
    id: "k_correlation", title: "Correlation is not causation",
    text: "Two indicators moving together in a chart (for example, forest loss and temperature in one country) does not show that one causes the other. Both may respond to a third factor, trends may coincide by chance, and national statistics aggregate very different places. Attribution of climate change and of specific events relies on physical understanding and dedicated detection-and-attribution studies, not on simple comparisons. TerraPulse comparisons are descriptive.",
    ref: "IPCC AR6 WG1 Ch.3 (detection and attribution)", refUrl: "https://www.ipcc.ch/report/ar6/wg1/chapter/chapter-3/", tags: ["correlation", "causation", "compare", "attribution", "interpret"],
  },
  {
    id: "k_ndvi", title: "Vegetation health from satellites (NDVI)",
    text: "The Normalised Difference Vegetation Index (NDVI) compares red and near-infrared reflectance: healthy green vegetation reflects strongly in the near-infrared and absorbs red light, giving high NDVI. Lower NDVI than usual can indicate drought stress, fire scars, harvest or clearing, but also seasonal change, cloud contamination or snow. NDVI saturates over dense forest, so it is a poor measure of forest loss on its own.",
    ref: "NASA Earth Observatory – Measuring Vegetation (NDVI)", refUrl: "https://earthobservatory.nasa.gov/features/MeasuringVegetation", tags: ["ndvi", "vegetation", "greenness", "satellite", "forest"],
  },
  {
    id: "k_sst", title: "Sea surface temperature",
    text: "Sea surface temperature (SST) is measured by ships, drifting and moored buoys, Argo floats and satellites (infrared and microwave radiometers). Satellites observe only the thin surface skin and infrared sensors cannot see through clouds, so analysed products such as the GHRSST MUR L4 blend several sensors and in-situ data to fill gaps. Marine heatwaves are periods of unusually high SST that can cause coral bleaching and ecosystem disruption.",
    ref: "Group for High Resolution Sea Surface Temperature (GHRSST)", refUrl: "https://www.ghrsst.org/", tags: ["sea surface temperature", "sst", "ocean", "marine heatwave", "satellite"],
  },
];
