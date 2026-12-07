# TerraPulse – Data Source Integration Report & Dataset Inventory

Generated from `public/data/catalog.json` (collection run 2026-11-26T12:14:37+00:00, build time 3.1 s).
Statuses come from real retrievals and validation checks performed by the pipeline; nothing is set by hand.

Status legend: **Operational** – retrieved and validated in the latest run · **Partially operational** · **Awaiting credentials** · **Unavailable** · **Historical snapshot** – latest retrieval failed, cached copy used.

## 1. Snapshot datasets (retrieved by the pipeline, served as static JSON)

| Dataset | Provider (via) | Type | Coverage | Period | Unit | Records | Validation | Status |
|---|---|---|---|---|---|---:|---|---|
| GISTEMP v4 – Global land-ocean temperature index | NASA Goddard Institute for Space Studies | observed | Global (land + ocean) | 1880 – 2025 | °C anomaly | 1,908 | passed | operational |
| GISTEMP v4 – Zonal annual means | NASA Goddard Institute for Space Studies | observed | Global, by hemisphere and latitude band | 1880 – 2025 | °C anomaly | 2,044 | passed | operational |
| Climate at a Glance – Global land surface temperature anomalies | NOAA National Centers for Environmental Information | observed | Global land | 1850 – 2025 | °C anomaly | 2,298 | passed | operational |
| Climate at a Glance – Global ocean surface temperature anomalies | NOAA National Centers for Environmental Information | observed | Global ocean surface | 1850 – 2025 | °C anomaly | 2,298 | passed | operational |
| ERA5 – Annual surface temperature anomaly by country | Copernicus Climate Change Service (ECMWF) (via Our World in Data (country aggregation)) | reanalysis | Country level, 1940–present | 1940 – 2025 | °C anomaly | 16,598 | passed | operational |
| ERA5 – Annual total precipitation by country | Copernicus Climate Change Service (ECMWF) (via Our World in Data (country aggregation)) | reanalysis | Country level, 1940–present | 1940 – 2025 | mm per year | 16,512 | passed | operational |
| CMIP6 multi-model ensemble – projected annual temperature anomaly by country | World Bank Climate Change Knowledge Portal | projection | Country level; 20-year periods to 2099 | 2020–2099 (20-year means) | °C change | 3,440 | passed | operational |
| Mauna Loa CO₂ monthly mean | NOAA Global Monitoring Laboratory | observed | Single station (Mauna Loa, Hawaii) – representative of well-mixed background air | 1958-03 – 2026-10 | ppm | 824 | passed | operational |
| Global marine surface CO₂ monthly mean | NOAA Global Monitoring Laboratory | observed | Global (marine boundary-layer sites) | 1979-01 – 2026-08 | ppm | 572 | passed | operational |
| Global monthly mean methane | NOAA Global Monitoring Laboratory | observed | Global (marine boundary-layer sites) | 1983-07 – 2026-08 | ppb | 518 | passed | operational |
| Global monthly mean nitrous oxide | NOAA Global Monitoring Laboratory | observed | Global (marine boundary-layer sites) | 2001-01 – 2026-08 | ppb | 308 | passed | operational |
| SatPM – Population-weighted PM2.5 exposure by country | Atmospheric Composition Analysis Group, Washington University in St. Louis (via Our World in Data) | satellite_estimate | Country level, 1998–present | 1998 – 2024 | µg/m³ | 6,507 | passed | operational |
| Territorial CO₂ and methane emissions by country | Global Carbon Project (via Our World in Data (CO₂ dataset)) | compiled | Country level | 1950 – 2024 | Mt CO₂ / t per person / Mt CO₂e | 46,490 | passed | operational |
| Global mean sea level reconstruction | NOAA Climate.gov (Church & White 2011; UHSLC) (via Our World in Data) | observed | Global mean | 1880-Q2 – 2020-Q4 | mm (relative to 1993–2008 mean) | 563 | passed | operational |
| Sea Ice Index v4 – Arctic September extent | National Snow and Ice Data Center | satellite_estimate | Arctic Ocean | 1979 – 2026 | million km² | 48 | passed | operational |
| Station ALOHA surface seawater pH | University of Hawaiʻi – Hawaii Ocean Time-series (HOT) (via Our World in Data) | observed | Single station (Station ALOHA, North Pacific) | 1988-10-31 – 2024-12-20 | pH | 346 | passed | operational |
| Forest area (% of land area) – AG.LND.FRST.ZS | Food and Agriculture Organization (FAO) (via World Bank Open Data) | compiled | Country level | 1990 – 2024 | % of land area | 7,270 | passed | operational |
| Tree cover loss (all drivers) | University of Maryland / Global Forest Watch (via Our World in Data) | satellite_estimate | Country level, 2001–present | 2001 – 2024 | hectares | 4,728 | passed | operational |
| Tree cover loss driven by wildfire | University of Maryland / Global Forest Watch (via Our World in Data) | satellite_estimate | Country level, 2001–present | 2001 – 2024 | hectares | 3,370 | passed | operational |
| Annual area burnt by wildfires | Global Wildfire Information System (GWIS / Copernicus EMS) (via Our World in Data) | satellite_estimate | Country level, 2012–present | 2012 – 2025 | hectares | 3,472 | passed | operational |
| Level of water stress (freshwater withdrawal as % of available resources) – ER.H2O.FWST.ZS | FAO AQUASTAT (via World Bank Open Data) | compiled | Country level | 1990 – 2022 | % | 5,266 | passed | operational |
| Renewable internal freshwater resources per capita – ER.H2O.INTR.PC | FAO AQUASTAT (via World Bank Open Data) | compiled | Country level | 1990 – 2022 | m³ per person | 5,927 | passed | operational |
| Land area (km²) – AG.LND.TOTL.K2 | Food and Agriculture Organization (FAO) (via World Bank Open Data) | compiled | Country level | 1990 – 2024 | km² | 7,343 | passed | operational |
| Reported natural disaster events by type | EM-DAT, CRED / UCLouvain (via Our World in Data) | compiled | Global | 1900 – 2025 | events per year | 452 | passed | operational |
| Admin-0 countries 1:110m | Natural Earth | compiled | Global | current | polygons | 176 | passed | operational |

## 2. Dataset details

### GISTEMP v4 – Global land-ocean temperature index
- **Source:** NASA Goddard Institute for Space Studies – https://data.giss.nasa.gov/gistemp/
- **Retrieved from:** `https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv`
- **Collected:** 2026-11-26 · **Observation period:** 1880 – 2025 · **Update frequency:** Monthly
- **Coverage:** Global (land + ocean) · **Unit:** °C anomaly · **Baseline:** 1951–1980
- **Data type:** observed
- **Methodology:** Combines GHCN v4 land station records with ERSST v5 sea-surface temperatures, gridded and area-weighted into a global mean anomaly.
- **Limitations:** Sparse station coverage before ~1950, especially polar regions and Africa. Anomalies are relative to 1951–1980, not to pre-industrial (1850–1900).
- **Integration status:** operational · **Validation:** passed (13/13 checks passed)

### GISTEMP v4 – Zonal annual means
- **Source:** NASA Goddard Institute for Space Studies – https://data.giss.nasa.gov/gistemp/
- **Retrieved from:** `https://data.giss.nasa.gov/gistemp/tabledata_v4/ZonAnn.Ts+dSST.csv`
- **Collected:** 2026-11-26 · **Observation period:** 1880 – 2025 · **Update frequency:** Monthly (annual values)
- **Coverage:** Global, by hemisphere and latitude band · **Unit:** °C anomaly · **Baseline:** 1951–1980
- **Data type:** observed
- **Methodology:** Area-weighted means of the GISTEMP grid over latitude bands.
- **Limitations:** Polar bands (64N–90N, 90S–64S) rely on heavy spatial interpolation.
- **Integration status:** operational · **Validation:** passed (5/5 checks passed)

### Climate at a Glance – Global land surface temperature anomalies
- **Source:** NOAA National Centers for Environmental Information – https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/
- **Retrieved from:** `https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/global/time-series/globe/land/tavg/1/0/1850-2026/data.csv`
- **Collected:** 2026-11-26 · **Observation period:** 1850 – 2025 · **Update frequency:** Monthly
- **Coverage:** Global land · **Unit:** °C anomaly · **Baseline:** 1901–2000
- **Data type:** observed
- **Methodology:** NOAAGlobalTemp: GHCN-M land station data, gridded and area-averaged.
- **Limitations:** Different baseline (1901–2000) from GISTEMP; compare trends, not absolute anomaly values.
- **Integration status:** operational · **Validation:** passed (12/12 checks passed)

### Climate at a Glance – Global ocean surface temperature anomalies
- **Source:** NOAA National Centers for Environmental Information – https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/
- **Retrieved from:** `https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/global/time-series/globe/ocean/tavg/1/0/1850-2026/data.csv`
- **Collected:** 2026-11-26 · **Observation period:** 1850 – 2025 · **Update frequency:** Monthly
- **Coverage:** Global ocean surface · **Unit:** °C anomaly · **Baseline:** 1901–2000
- **Data type:** observed
- **Methodology:** ERSST v5 sea-surface temperature reconstruction from ships, buoys and Argo floats.
- **Limitations:** Early record depends on ship-based measurements with bias corrections.
- **Integration status:** operational · **Validation:** passed (12/12 checks passed)

### ERA5 – Annual surface temperature anomaly by country
- **Source:** Copernicus Climate Change Service (ECMWF) – https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels
- **Retrieved from:** `https://ourworldindata.org/grapher/annual-temperature-anomalies.csv?v=1&csvType=full&useColumnShortNames=true`
- **Collected:** 2026-11-26 · **Observation period:** 1940 – 2025 · **Update frequency:** Monthly (annual aggregate)
- **Coverage:** Country level, 1940–present · **Unit:** °C anomaly · **Baseline:** 1991–2020
- **Data type:** reanalysis
- **Methodology:** ERA5 reanalysis 2 m temperature averaged over each country's land area; anomaly vs 1991–2020 mean.
- **Limitations:** Reanalysis is a model-data blend, not a direct station measurement. Current year may be incomplete. Small countries are represented by few grid cells.
- **Integration status:** operational · **Validation:** passed (4/4 checks passed)

### ERA5 – Annual total precipitation by country
- **Source:** Copernicus Climate Change Service (ECMWF) – https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels
- **Retrieved from:** `https://ourworldindata.org/grapher/average-precipitation-per-year.csv?v=1&csvType=full&useColumnShortNames=true`
- **Collected:** 2026-11-26 · **Observation period:** 1940 – 2025 · **Update frequency:** Monthly (annual aggregate)
- **Coverage:** Country level, 1940–present · **Unit:** mm per year
- **Data type:** reanalysis
- **Methodology:** Sum of ERA5 daily precipitation averaged over each country.
- **Limitations:** Reanalysis precipitation has larger uncertainty than temperature, particularly in the tropics and mountains.
- **Integration status:** operational · **Validation:** passed (4/4 checks passed)

### CMIP6 multi-model ensemble – projected annual temperature anomaly by country
- **Source:** World Bank Climate Change Knowledge Portal – https://climateknowledgeportal.worldbank.org/
- **Retrieved from:** `https://cckpapi.worldbank.org/cckp/v1/`
- **Collected:** 2026-11-26 · **Observation period:** 2020–2099 (20-year means) · **Update frequency:** Static (CMIP6 release)
- **Coverage:** Country level; 20-year periods to 2099 · **Unit:** °C change · **Baseline:** 1995–2014
- **Data type:** projection
- **Methodology:** Median of the CMIP6 ensemble (0.25° downscaled) mean annual temperature, expressed as change vs 1995–2014, for SSP scenarios.
- **Limitations:** Projections are conditional on the emissions scenario; they are not forecasts. The ensemble median hides the model spread. Baseline is 1995–2014, not pre-industrial.
- **Integration status:** operational · **Validation:** passed (3/3 checks passed)

### Mauna Loa CO₂ monthly mean
- **Source:** NOAA Global Monitoring Laboratory – https://gml.noaa.gov/ccgg/trends/
- **Retrieved from:** `https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.csv`
- **Collected:** 2026-11-26 · **Observation period:** 1958-03 – 2026-10 · **Update frequency:** Monthly
- **Coverage:** Single station (Mauna Loa, Hawaii) – representative of well-mixed background air · **Unit:** ppm
- **Data type:** observed
- **Methodology:** Continuous in-situ infrared analyser measurements, calibrated to the WMO X2019 scale; monthly means of background-selected hours.
- **Limitations:** One location; the global average differs slightly. Recent months are preliminary.
- **Integration status:** operational · **Validation:** passed (7/7 checks passed)

### Global marine surface CO₂ monthly mean
- **Source:** NOAA Global Monitoring Laboratory – https://gml.noaa.gov/ccgg/trends/global.html
- **Retrieved from:** `https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_gl.csv`
- **Collected:** 2026-11-26 · **Observation period:** 1979-01 – 2026-08 · **Update frequency:** Monthly
- **Coverage:** Global (marine boundary-layer sites) · **Unit:** ppm
- **Data type:** observed
- **Methodology:** Flask samples from a global network of remote marine sites, smoothed and averaged.
- **Limitations:** Lags Mauna Loa by a few months. Represents background air, not urban levels.
- **Integration status:** operational · **Validation:** passed (7/7 checks passed)

### Global monthly mean methane
- **Source:** NOAA Global Monitoring Laboratory – https://gml.noaa.gov/ccgg/trends_ch4/
- **Retrieved from:** `https://gml.noaa.gov/webdata/ccgg/trends/ch4/ch4_mm_gl.csv`
- **Collected:** 2026-11-26 · **Observation period:** 1983-07 – 2026-08 · **Update frequency:** Monthly
- **Coverage:** Global (marine boundary-layer sites) · **Unit:** ppb
- **Data type:** observed
- **Methodology:** Flask air samples from the NOAA Cooperative Global Air Sampling Network.
- **Limitations:** Recent months are preliminary and revised.
- **Integration status:** operational · **Validation:** passed (7/7 checks passed)

### Global monthly mean nitrous oxide
- **Source:** NOAA Global Monitoring Laboratory – https://gml.noaa.gov/ccgg/trends_n2o/
- **Retrieved from:** `https://gml.noaa.gov/webdata/ccgg/trends/n2o/n2o_mm_gl.csv`
- **Collected:** 2026-11-26 · **Observation period:** 2001-01 – 2026-08 · **Update frequency:** Monthly
- **Coverage:** Global (marine boundary-layer sites) · **Unit:** ppb
- **Data type:** observed
- **Methodology:** Flask air samples from the NOAA global network.
- **Limitations:** Recent months are preliminary.
- **Integration status:** operational · **Validation:** passed (7/7 checks passed)

### SatPM – Population-weighted PM2.5 exposure by country
- **Source:** Atmospheric Composition Analysis Group, Washington University in St. Louis – https://sites.wustl.edu/acag/datasets/surface-pm2-5/
- **Retrieved from:** `https://ourworldindata.org/grapher/outdoor-air-pollution-exposure.csv?v=1&csvType=full&useColumnShortNames=true`
- **Collected:** 2026-11-26 · **Observation period:** 1998 – 2024 · **Update frequency:** Annual
- **Coverage:** Country level, 1998–present · **Unit:** µg/m³
- **Data type:** satellite_estimate
- **Methodology:** Satellite aerosol optical depth combined with a chemical transport model (GEOS-Chem) and calibrated against ground monitors; population-weighted.
- **Limitations:** Satellite-derived estimate, not direct monitor measurements. Annual means hide seasonal pollution episodes.
- **Integration status:** operational · **Validation:** passed (4/4 checks passed)

### Territorial CO₂ and methane emissions by country
- **Source:** Global Carbon Project – https://globalcarbonbudget.org/
- **Retrieved from:** `https://raw.githubusercontent.com/owid/co2-data/master/owid-co2-data.csv`
- **Collected:** 2026-11-26 · **Observation period:** 1950 – 2024 · **Update frequency:** Annual
- **Coverage:** Country level · **Unit:** Mt CO₂ / t per person / Mt CO₂e
- **Data type:** compiled
- **Methodology:** Fossil and industry CO₂ from the Global Carbon Budget; methane from Jones et al. (2023).
- **Limitations:** Territorial (production-based) accounting; excludes emissions embedded in trade. Land-use emissions are excluded from per-capita CO₂.
- **Integration status:** operational · **Validation:** passed (12/12 checks passed)

### Global mean sea level reconstruction
- **Source:** NOAA Climate.gov (Church & White 2011; UHSLC) – https://www.climate.gov/news-features/understanding-climate/climate-change-global-sea-level
- **Retrieved from:** `https://ourworldindata.org/grapher/sea-level.csv?v=1&csvType=full&useColumnShortNames=true`
- **Collected:** 2026-11-26 · **Observation period:** 1880-Q2 – 2020-Q4 · **Update frequency:** Irregular
- **Coverage:** Global mean · **Unit:** mm (relative to 1993–2008 mean) · **Baseline:** 1993–2008 average
- **Data type:** observed
- **Methodology:** Tide-gauge reconstruction (Church & White) blended with University of Hawaii Sea Level Center data; satellite altimetry era included in UHSLC.
- **Limitations:** Record ends when the source compilation was last updated. Global mean hides strong regional differences.
- **Integration status:** operational · **Validation:** passed (6/6 checks passed)

### Sea Ice Index v4 – Arctic September extent
- **Source:** National Snow and Ice Data Center – https://nsidc.org/data/g02135
- **Retrieved from:** `https://noaadata.apps.nsidc.org/NOAA/G02135/north/monthly/data/N_09_extent_v4.0.csv`
- **Collected:** 2026-11-26 · **Observation period:** 1979 – 2026 · **Update frequency:** Monthly
- **Coverage:** Arctic Ocean · **Unit:** million km²
- **Data type:** satellite_estimate
- **Methodology:** Passive-microwave satellite brightness temperatures; extent = area with ≥15 % ice concentration.
- **Limitations:** Extent is not volume; thickness is not captured. Sensor transitions require intercalibration.
- **Integration status:** operational · **Validation:** passed (6/6 checks passed)

### Station ALOHA surface seawater pH
- **Source:** University of Hawaiʻi – Hawaii Ocean Time-series (HOT) – https://hahana.soest.hawaii.edu/hot/
- **Retrieved from:** `https://ourworldindata.org/grapher/seawater-ph.csv?v=1&csvType=full&useColumnShortNames=true`
- **Collected:** 2026-11-26 · **Observation period:** 1988-10-31 – 2024-12-20 · **Update frequency:** Irregular
- **Coverage:** Single station (Station ALOHA, North Pacific) · **Unit:** pH
- **Data type:** observed
- **Methodology:** Ship-based bottle samples; pH calculated from measured dissolved inorganic carbon and alkalinity.
- **Limitations:** One open-ocean site; coastal pH varies far more. Satellites cannot measure pH directly.
- **Integration status:** operational · **Validation:** passed (6/6 checks passed)

### Forest area (% of land area) – AG.LND.FRST.ZS
- **Source:** Food and Agriculture Organization (FAO) – https://data.worldbank.org/indicator/AG.LND.FRST.ZS
- **Retrieved from:** `https://api.worldbank.org/v2/country/all/indicator/AG.LND.FRST.ZS?format=json&per_page=20000&date=1990:2025`
- **Collected:** 2026-11-26 · **Observation period:** 1990 – 2024 · **Update frequency:** Annual (FRA cycles every 5 years, interpolated)
- **Coverage:** Country level · **Unit:** % of land area
- **Data type:** compiled
- **Methodology:** FAO Forest Resources Assessment country reports: land >0.5 ha with trees >5 m and canopy >10 %.
- **Limitations:** Country-reported; definitions include plantations. Interpolated between assessment years.
- **Integration status:** operational · **Validation:** passed (4/4 checks passed)

### Tree cover loss (all drivers)
- **Source:** University of Maryland / Global Forest Watch – https://www.globalforestwatch.org/
- **Retrieved from:** `https://ourworldindata.org/grapher/tree-cover-loss.csv?v=1&csvType=full&useColumnShortNames=true`
- **Collected:** 2026-11-26 · **Observation period:** 2001 – 2024 · **Update frequency:** Annual
- **Coverage:** Country level, 2001–present · **Unit:** hectares
- **Data type:** satellite_estimate
- **Methodology:** Landsat-based classification (Hansen et al.) of stand-replacement disturbance of vegetation >5 m tall.
- **Limitations:** Tree cover loss ≠ deforestation: includes harvest of plantations, fire and temporary loss. Method changes in 2011–2015 make later years not strictly comparable with earlier ones.
- **Integration status:** operational · **Validation:** passed (4/4 checks passed)

### Tree cover loss driven by wildfire
- **Source:** University of Maryland / Global Forest Watch – https://www.globalforestwatch.org/
- **Retrieved from:** `https://ourworldindata.org/grapher/tree-cover-loss-from-wildfires.csv?v=1&csvType=full&useColumnShortNames=true`
- **Collected:** 2026-11-26 · **Observation period:** 2001 – 2024 · **Update frequency:** Annual
- **Coverage:** Country level, 2001–present · **Unit:** hectares
- **Data type:** satellite_estimate
- **Methodology:** Subset of tree cover loss attributed to fire without subsequent human land-use conversion.
- **Limitations:** Driver attribution is model-based and uncertain at local scale.
- **Integration status:** operational · **Validation:** passed (4/4 checks passed)

### Annual area burnt by wildfires
- **Source:** Global Wildfire Information System (GWIS / Copernicus EMS) – https://gwis.jrc.ec.europa.eu/
- **Retrieved from:** `https://ourworldindata.org/grapher/annual-area-burnt-by-wildfires.csv?v=1&csvType=full&useColumnShortNames=true`
- **Collected:** 2026-11-26 · **Observation period:** 2012 – 2025 · **Update frequency:** Weekly (annual aggregate)
- **Coverage:** Country level, 2012–present · **Unit:** hectares
- **Data type:** satellite_estimate
- **Methodology:** Burnt-area mapping from MODIS/VIIRS imagery aggregated per country.
- **Limitations:** The current year is incomplete. Includes agricultural and prescribed burning.
- **Integration status:** operational · **Validation:** passed (4/4 checks passed)

### Level of water stress (freshwater withdrawal as % of available resources) – ER.H2O.FWST.ZS
- **Source:** FAO AQUASTAT – https://data.worldbank.org/indicator/ER.H2O.FWST.ZS
- **Retrieved from:** `https://api.worldbank.org/v2/country/all/indicator/ER.H2O.FWST.ZS?format=json&per_page=20000&date=1990:2025`
- **Collected:** 2026-11-26 · **Observation period:** 1990 – 2022 · **Update frequency:** Annual (sparse)
- **Coverage:** Country level · **Unit:** %
- **Data type:** compiled
- **Methodology:** SDG 6.4.2: total freshwater withdrawn / (total renewable freshwater − environmental flow requirements).
- **Limitations:** National averages hide basin-level stress. Many years are estimated or missing.
- **Integration status:** operational · **Validation:** passed (4/4 checks passed)

### Renewable internal freshwater resources per capita – ER.H2O.INTR.PC
- **Source:** FAO AQUASTAT – https://data.worldbank.org/indicator/ER.H2O.INTR.PC
- **Retrieved from:** `https://api.worldbank.org/v2/country/all/indicator/ER.H2O.INTR.PC?format=json&per_page=20000&date=1990:2025`
- **Collected:** 2026-11-26 · **Observation period:** 1990 – 2022 · **Update frequency:** Annual (resource value static; population changes)
- **Coverage:** Country level · **Unit:** m³ per person
- **Data type:** compiled
- **Methodology:** Long-term average internal river flow and groundwater recharge divided by population.
- **Limitations:** Excludes inflows from upstream countries. Long-term averages, not current-year availability.
- **Integration status:** operational · **Validation:** passed (4/4 checks passed)

### Land area (km²) – AG.LND.TOTL.K2
- **Source:** Food and Agriculture Organization (FAO) – https://data.worldbank.org/indicator/AG.LND.TOTL.K2
- **Retrieved from:** `https://api.worldbank.org/v2/country/all/indicator/AG.LND.TOTL.K2?format=json&per_page=20000&date=1990:2025`
- **Collected:** 2026-11-26 · **Observation period:** 1990 – 2024 · **Update frequency:** Annual
- **Coverage:** Country level · **Unit:** km²
- **Data type:** compiled
- **Methodology:** Total country area excluding inland water bodies; used only to normalise hectare totals by country size.
- **Limitations:** Used as a denominator; small definitional changes between years are ignored (latest value used).
- **Integration status:** operational · **Validation:** passed (4/4 checks passed)

### Reported natural disaster events by type
- **Source:** EM-DAT, CRED / UCLouvain – https://www.emdat.be/
- **Retrieved from:** `https://ourworldindata.org/grapher/number-of-natural-disaster-events.csv?v=1&csvType=full&useColumnShortNames=true`
- **Collected:** 2026-11-26 · **Observation period:** 1900 – 2025 · **Update frequency:** Continuous
- **Coverage:** Global · **Unit:** events per year
- **Data type:** compiled
- **Methodology:** Events meeting EM-DAT entry criteria (≥10 deaths, ≥100 affected, or emergency declaration).
- **Limitations:** The historical increase largely reflects improved reporting – do not read it as a trend in event frequency.
- **Integration status:** operational · **Validation:** passed (1/1 checks passed)

### Admin-0 countries 1:110m
- **Source:** Natural Earth – https://www.naturalearthdata.com/
- **Retrieved from:** `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson`
- **Collected:** 2026-11-26 · **Observation period:** current · **Update frequency:** Irregular
- **Coverage:** Global · **Unit:** polygons
- **Data type:** compiled
- **Methodology:** Public-domain cartographic boundaries; simplified for web display.
- **Limitations:** De facto boundaries; small island states are omitted at 1:110m scale. Boundaries do not imply endorsement of any territorial claim.
- **Integration status:** operational · **Validation:** passed (1/1 checks passed)

## 3. Satellite map layers (tested by downloading one real tile each)

| Layer | Identifier | Type | Available dates | Status |
|---|---|---|---|---|
| True colour (VIIRS NOAA-20) | `VIIRS_NOAA20_CorrectedReflectance_TrueColor` | satellite_estimate | 2018-01-05 → 2026-11-26 | operational |
| Land surface temperature – day (MODIS Terra) | `MODIS_Terra_Land_Surface_Temp_Day` | satellite_estimate | 2000-02-24 → 2026-11-26 | operational |
| Sea surface temperature (GHRSST MUR L4) | `GHRSST_L4_MUR_Sea_Surface_Temperature` | satellite_estimate | 2002-06-01 → 2026-11-24 | operational |
| Sea surface temperature anomaly (GHRSST MUR) | `GHRSST_L4_MUR_Sea_Surface_Temperature_Anomalies` | satellite_estimate | 2019-07-23 → 2026-11-24 | operational |
| Ocean colour – chlorophyll-a (VIIRS NOAA-20) | `VIIRS_NOAA20_Chlorophyll_a` | satellite_estimate | 2017-12-13 → 2026-11-25 | operational |
| Aerosol optical depth (MODIS combined) | `MODIS_Combined_Value_Added_AOD` | satellite_estimate | 2017-04-19 → 2026-11-25 | operational |
| Nitrogen dioxide column (Sentinel-5P TROPOMI) | `TROPOMI_L2_Nitrogen_Dioxide_Tropospheric_Column` | satellite_estimate | 2018-05-06 → 2026-11-26 | operational |
| Mid-troposphere methane 400 hPa (AIRS, monthly) | `AIRS_L3_Methane_400hPa_Volume_Mixing_Ratio_Monthly_Day` | satellite_estimate | 2002-09-01 → 2026-10-01 | operational |
| 2 m air temperature (MERRA-2, monthly) | `MERRA2_2m_Air_Temperature_Monthly` | reanalysis | 1980-01-01 → 2026-09-01 | operational |
| Vegetation health – NDVI 8-day (MODIS Terra) | `MODIS_Terra_NDVI_8Day` | satellite_estimate | 2025-02-12 → 2026-11-25 | operational |
| Active fire / thermal anomaly detections (VIIRS NOAA-20) | `VIIRS_NOAA20_Thermal_Anomalies_375m_All` | satellite_estimate | 2020-01-01 → 2026-11-26 | operational |
| Flood – 3-day composite (VIIRS) | `VIIRS_Combined_Flood_3-Day` | satellite_estimate | 2025-06-03 → 2026-11-26 | operational |
| Precipitation rate (GPM IMERG) | `IMERG_Precipitation_Rate` | satellite_estimate | 2000-06-01 → 2026-11-25 | operational |
| Root-zone soil moisture (SMAP L4) | `SMAP_L4_Analyzed_Root_Zone_Soil_Moisture` | modelled | 2015-03-31 → 2026-11-23 | operational |
| Permanent water bodies (MODIS water mask) | `MODIS_Water_Mask` | satellite_estimate | static | operational |
| Surface water occurrence 1984–2021 (JRC Global Surface Water) | `https://storage.googleapis.com/global-surface-water/tiles202` | satellite_estimate | static | operational |
| Tree cover loss 2001–2024 (Hansen / UMD Global Forest Change v1.12) | `https://storage.googleapis.com/earthenginepartners-hansen/ti` | satellite_estimate | static | operational |

## 4. Live integrations (Cloudflare Pages Functions)

| Integration | Provider | Endpoint | Credentials | Status at release testing |
|---|---|---|---|---|
| Mauna Loa daily CO₂ | NOAA Global Monitoring Laboratory | `/api/live/co2` | none | Operational (tested via wrangler pages dev) |
| MERRA-2 based monthly temperature & precipitation for any point | NASA POWER (Langley Research Center) | `/api/live/point-climate` | none | Operational (tested) |
| CAMS global air-quality forecast for any point | Copernicus Atmosphere Monitoring Service (via Open-Meteo API) | `/api/live/air-quality` | none | Operational (tested) |
| VIIRS / MODIS active fire detections (points) | NASA FIRMS | `/api/live/fires` | FIRMS_MAP_KEY | Awaiting credentials – FIRMS_MAP_KEY not configured; code path unit-tested with mocked responses |
| Satellite imagery tiles (WMTS/WMS) | NASA Global Imagery Browse Services (GIBS) | `browser → gibs.earthdata.nasa.gov` | none | Operational (tested) |
| LLM used to phrase answers from retrieved TerraPulse data | Google Gemini API (fallback: Cloudflare Workers AI) | `/api/assistant` | GEMINI_API_KEY (fallback: AI binding) | Awaiting credentials – set the GEMINI_API_KEY secret (Workers AI binding optional as fallback); provider chain and fallbacks unit-tested with mocked responses |

## 5. Cross-source consistency checks

- NASA GISTEMP vs Copernicus ERA5 global annual anomaly (after baseline offset): **passed** – 86 overlapping years; mean offset +0.625; RMS residual 0.057; r=0.990
- NOAA Mauna Loa vs NOAA global marine CO₂ annual mean: **passed** – 47 overlapping years; mean offset +0.943; RMS residual 0.486; r=1.000

## 6. Retrieval failures in the latest run

None.

## 7. Sources investigated but not integrated

- **NASA Earthdata (CMR / authenticated downloads)** – requires an Earthdata Login; TerraPulse uses the key-free NASA GIBS, POWER and FIRMS services instead.
- **Global Forest Watch Data API** – requires an API key; the same UMD tree-cover-loss data is used via Our World in Data and the public Hansen GFC tiles.
- **Copernicus Climate Data Store / ADS (direct)** – requires an account and queued jobs, unsuitable for a static build; ERA5 country aggregates (OWID) and CAMS forecasts (Open-Meteo) are used.
- **WMO** – publishes reports and the State of the Climate, not a machine-readable API used here; referenced in explanations only.
- **NASA FIRMS from the build environment** – the FIRMS host was not reachable from the build sandbox; the live Function was verified with mocked responses and must be checked after deployment with a MAP_KEY.
