"""Source registry: one entry per upstream dataset.

Every dataset TerraPulse shows is declared here with its provenance metadata.
The build step fills in the runtime fields (collection date, record count,
integration status, validation status). Nothing here is shown to users unless
the corresponding fetch actually succeeded.
"""
from __future__ import annotations

from dataclasses import dataclass, field, asdict
from typing import Literal

DataKind = Literal["observed", "satellite_estimate", "reanalysis", "modelled", "projection", "compiled"]
Status = Literal["operational", "partially_operational", "awaiting_credentials", "unavailable", "historical_snapshot"]

OWID = "https://ourworldindata.org/grapher/{slug}.csv?v=1&csvType=full&useColumnShortNames=true"
WB = "https://api.worldbank.org/v2/country/all/indicator/{code}?format=json&per_page=20000&date=1990:2025"


@dataclass
class Source:
    id: str
    provider: str            # Original scientific institution
    dataset: str
    url: str                 # URL TerraPulse actually retrieves
    origin_url: str          # Human-readable landing page of the original source
    kind: DataKind
    unit: str
    coverage: str            # Geographic coverage
    methodology: str
    update_frequency: str
    limitations: list[str]
    domain: str              # atmosphere | climate | ocean | forest | wildfire | water | air | hazards | geo
    intermediary: str | None = None   # e.g. Our World in Data, if data is redistributed
    baseline: str | None = None
    # runtime fields
    collected_at: str | None = None
    period: str | None = None
    records: int = 0
    status: Status = "unavailable"
    validation: dict = field(default_factory=dict)
    error: str | None = None

    def to_dict(self) -> dict:
        return asdict(self)


SOURCES: list[Source] = [
    # ---------------- Climate / temperature ----------------
    Source(
        id="gistemp_global", provider="NASA Goddard Institute for Space Studies",
        dataset="GISTEMP v4 – Global land-ocean temperature index",
        url="https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv",
        origin_url="https://data.giss.nasa.gov/gistemp/", kind="observed", unit="°C anomaly",
        coverage="Global (land + ocean)", baseline="1951–1980",
        methodology="Combines GHCN v4 land station records with ERSST v5 sea-surface temperatures, gridded and area-weighted into a global mean anomaly.",
        update_frequency="Monthly", domain="climate",
        limitations=["Sparse station coverage before ~1950, especially polar regions and Africa.",
                     "Anomalies are relative to 1951–1980, not to pre-industrial (1850–1900)."],
    ),
    Source(
        id="gistemp_zonal", provider="NASA Goddard Institute for Space Studies",
        dataset="GISTEMP v4 – Zonal annual means",
        url="https://data.giss.nasa.gov/gistemp/tabledata_v4/ZonAnn.Ts+dSST.csv",
        origin_url="https://data.giss.nasa.gov/gistemp/", kind="observed", unit="°C anomaly",
        coverage="Global, by hemisphere and latitude band", baseline="1951–1980",
        methodology="Area-weighted means of the GISTEMP grid over latitude bands.",
        update_frequency="Monthly (annual values)", domain="climate",
        limitations=["Polar bands (64N–90N, 90S–64S) rely on heavy spatial interpolation."],
    ),
    Source(
        id="noaa_land", provider="NOAA National Centers for Environmental Information",
        dataset="Climate at a Glance – Global land surface temperature anomalies",
        url="https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/global/time-series/globe/land/tavg/1/0/1850-2026/data.csv",
        origin_url="https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/", kind="observed",
        unit="°C anomaly", coverage="Global land", baseline="1901–2000",
        methodology="NOAAGlobalTemp: GHCN-M land station data, gridded and area-averaged.",
        update_frequency="Monthly", domain="climate",
        limitations=["Different baseline (1901–2000) from GISTEMP; compare trends, not absolute anomaly values."],
    ),
    Source(
        id="noaa_ocean", provider="NOAA National Centers for Environmental Information",
        dataset="Climate at a Glance – Global ocean surface temperature anomalies",
        url="https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/global/time-series/globe/ocean/tavg/1/0/1850-2026/data.csv",
        origin_url="https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/", kind="observed",
        unit="°C anomaly", coverage="Global ocean surface", baseline="1901–2000",
        methodology="ERSST v5 sea-surface temperature reconstruction from ships, buoys and Argo floats.",
        update_frequency="Monthly", domain="ocean",
        limitations=["Early record depends on ship-based measurements with bias corrections."],
    ),
    Source(
        id="country_temperature", provider="Copernicus Climate Change Service (ECMWF)",
        dataset="ERA5 – Annual surface temperature anomaly by country",
        url=OWID.format(slug="annual-temperature-anomalies"),
        origin_url="https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels",
        intermediary="Our World in Data (country aggregation)", kind="reanalysis", unit="°C anomaly",
        coverage="Country level, 1940–present", baseline="1991–2020",
        methodology="ERA5 reanalysis 2 m temperature averaged over each country's land area; anomaly vs 1991–2020 mean.",
        update_frequency="Monthly (annual aggregate)", domain="climate",
        limitations=["Reanalysis is a model-data blend, not a direct station measurement.",
                     "Current year may be incomplete.", "Small countries are represented by few grid cells."],
    ),
    Source(
        id="country_precipitation", provider="Copernicus Climate Change Service (ECMWF)",
        dataset="ERA5 – Annual total precipitation by country",
        url=OWID.format(slug="average-precipitation-per-year"),
        origin_url="https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels",
        intermediary="Our World in Data (country aggregation)", kind="reanalysis", unit="mm per year",
        coverage="Country level, 1940–present",
        methodology="Sum of ERA5 daily precipitation averaged over each country.",
        update_frequency="Monthly (annual aggregate)", domain="water",
        limitations=["Reanalysis precipitation has larger uncertainty than temperature, particularly in the tropics and mountains."],
    ),
    Source(
        id="cmip6_projections", provider="World Bank Climate Change Knowledge Portal",
        dataset="CMIP6 multi-model ensemble – projected annual temperature anomaly by country",
        url="https://cckpapi.worldbank.org/cckp/v1/",
        origin_url="https://climateknowledgeportal.worldbank.org/", kind="projection", unit="°C change",
        coverage="Country level; 20-year periods to 2099", baseline="1995–2014",
        methodology="Median of the CMIP6 ensemble (0.25° downscaled) mean annual temperature, expressed as change vs 1995–2014, for SSP scenarios.",
        update_frequency="Static (CMIP6 release)", domain="climate",
        limitations=["Projections are conditional on the emissions scenario; they are not forecasts.",
                     "The ensemble median hides the model spread.", "Baseline is 1995–2014, not pre-industrial."],
    ),
    # ---------------- Atmosphere ----------------
    Source(
        id="co2_mlo", provider="NOAA Global Monitoring Laboratory",
        dataset="Mauna Loa CO₂ monthly mean",
        url="https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.csv",
        origin_url="https://gml.noaa.gov/ccgg/trends/", kind="observed", unit="ppm",
        coverage="Single station (Mauna Loa, Hawaii) – representative of well-mixed background air",
        methodology="Continuous in-situ infrared analyser measurements, calibrated to the WMO X2019 scale; monthly means of background-selected hours.",
        update_frequency="Monthly", domain="atmosphere",
        limitations=["One location; the global average differs slightly.", "Recent months are preliminary."],
    ),
    Source(
        id="co2_global", provider="NOAA Global Monitoring Laboratory",
        dataset="Global marine surface CO₂ monthly mean",
        url="https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_gl.csv",
        origin_url="https://gml.noaa.gov/ccgg/trends/global.html", kind="observed", unit="ppm",
        coverage="Global (marine boundary-layer sites)",
        methodology="Flask samples from a global network of remote marine sites, smoothed and averaged.",
        update_frequency="Monthly", domain="atmosphere",
        limitations=["Lags Mauna Loa by a few months.", "Represents background air, not urban levels."],
    ),
    Source(
        id="ch4_global", provider="NOAA Global Monitoring Laboratory",
        dataset="Global monthly mean methane",
        url="https://gml.noaa.gov/webdata/ccgg/trends/ch4/ch4_mm_gl.csv",
        origin_url="https://gml.noaa.gov/ccgg/trends_ch4/", kind="observed", unit="ppb",
        coverage="Global (marine boundary-layer sites)",
        methodology="Flask air samples from the NOAA Cooperative Global Air Sampling Network.",
        update_frequency="Monthly", domain="atmosphere",
        limitations=["Recent months are preliminary and revised."],
    ),
    Source(
        id="n2o_global", provider="NOAA Global Monitoring Laboratory",
        dataset="Global monthly mean nitrous oxide",
        url="https://gml.noaa.gov/webdata/ccgg/trends/n2o/n2o_mm_gl.csv",
        origin_url="https://gml.noaa.gov/ccgg/trends_n2o/", kind="observed", unit="ppb",
        coverage="Global (marine boundary-layer sites)",
        methodology="Flask air samples from the NOAA global network.", update_frequency="Monthly",
        domain="atmosphere", limitations=["Recent months are preliminary."],
    ),
    Source(
        id="country_pm25", provider="Atmospheric Composition Analysis Group, Washington University in St. Louis",
        dataset="SatPM – Population-weighted PM2.5 exposure by country",
        url=OWID.format(slug="outdoor-air-pollution-exposure"),
        origin_url="https://sites.wustl.edu/acag/datasets/surface-pm2-5/",
        intermediary="Our World in Data", kind="satellite_estimate", unit="µg/m³",
        coverage="Country level, 1998–present",
        methodology="Satellite aerosol optical depth combined with a chemical transport model (GEOS-Chem) and calibrated against ground monitors; population-weighted.",
        update_frequency="Annual", domain="air",
        limitations=["Satellite-derived estimate, not direct monitor measurements.",
                     "Annual means hide seasonal pollution episodes."],
    ),
    Source(
        id="country_emissions", provider="Global Carbon Project",
        dataset="Territorial CO₂ and methane emissions by country",
        url="https://raw.githubusercontent.com/owid/co2-data/master/owid-co2-data.csv",
        origin_url="https://globalcarbonbudget.org/", intermediary="Our World in Data (CO₂ dataset)",
        kind="compiled", unit="Mt CO₂ / t per person / Mt CO₂e",
        coverage="Country level",
        methodology="Fossil and industry CO₂ from the Global Carbon Budget; methane from Jones et al. (2023).",
        update_frequency="Annual", domain="atmosphere",
        limitations=["Territorial (production-based) accounting; excludes emissions embedded in trade.",
                     "Land-use emissions are excluded from per-capita CO₂."],
    ),
    # ---------------- Ocean ----------------
    Source(
        id="sea_level", provider="NOAA Climate.gov (Church & White 2011; UHSLC)",
        dataset="Global mean sea level reconstruction",
        url=OWID.format(slug="sea-level"),
        origin_url="https://www.climate.gov/news-features/understanding-climate/climate-change-global-sea-level",
        intermediary="Our World in Data", kind="observed", unit="mm (relative to 1993–2008 mean)",
        coverage="Global mean", baseline="1993–2008 average",
        methodology="Tide-gauge reconstruction (Church & White) blended with University of Hawaii Sea Level Center data; satellite altimetry era included in UHSLC.",
        update_frequency="Irregular", domain="ocean",
        limitations=["Record ends when the source compilation was last updated.", "Global mean hides strong regional differences."],
    ),
    Source(
        id="sea_ice_arctic", provider="National Snow and Ice Data Center",
        dataset="Sea Ice Index v4 – Arctic September extent",
        url="https://noaadata.apps.nsidc.org/NOAA/G02135/north/monthly/data/N_09_extent_v4.0.csv",
        origin_url="https://nsidc.org/data/g02135", kind="satellite_estimate", unit="million km²",
        coverage="Arctic Ocean", methodology="Passive-microwave satellite brightness temperatures; extent = area with ≥15 % ice concentration.",
        update_frequency="Monthly", domain="ocean",
        limitations=["Extent is not volume; thickness is not captured.", "Sensor transitions require intercalibration."],
    ),
    Source(
        id="ocean_ph", provider="University of Hawaiʻi – Hawaii Ocean Time-series (HOT)",
        dataset="Station ALOHA surface seawater pH",
        url=OWID.format(slug="seawater-ph"),
        origin_url="https://hahana.soest.hawaii.edu/hot/", intermediary="Our World in Data",
        kind="observed", unit="pH", coverage="Single station (Station ALOHA, North Pacific)",
        methodology="Ship-based bottle samples; pH calculated from measured dissolved inorganic carbon and alkalinity.",
        update_frequency="Irregular", domain="ocean",
        limitations=["One open-ocean site; coastal pH varies far more.", "Satellites cannot measure pH directly."],
    ),
    # ---------------- Forest ----------------
    Source(
        id="country_forest_share", provider="Food and Agriculture Organization (FAO)",
        dataset="Forest area (% of land area) – AG.LND.FRST.ZS",
        url=WB.format(code="AG.LND.FRST.ZS"),
        origin_url="https://data.worldbank.org/indicator/AG.LND.FRST.ZS", intermediary="World Bank Open Data",
        kind="compiled", unit="% of land area", coverage="Country level",
        methodology="FAO Forest Resources Assessment country reports: land >0.5 ha with trees >5 m and canopy >10 %.",
        update_frequency="Annual (FRA cycles every 5 years, interpolated)", domain="forest",
        limitations=["Country-reported; definitions include plantations.", "Interpolated between assessment years."],
    ),
    Source(
        id="country_tree_loss", provider="University of Maryland / Global Forest Watch",
        dataset="Tree cover loss (all drivers)",
        url=OWID.format(slug="tree-cover-loss"),
        origin_url="https://www.globalforestwatch.org/", intermediary="Our World in Data",
        kind="satellite_estimate", unit="hectares", coverage="Country level, 2001–present",
        methodology="Landsat-based classification (Hansen et al.) of stand-replacement disturbance of vegetation >5 m tall.",
        update_frequency="Annual", domain="forest",
        limitations=["Tree cover loss ≠ deforestation: includes harvest of plantations, fire and temporary loss.",
                     "Method changes in 2011–2015 make later years not strictly comparable with earlier ones."],
    ),
    Source(
        id="country_tree_loss_fire", provider="University of Maryland / Global Forest Watch",
        dataset="Tree cover loss driven by wildfire",
        url=OWID.format(slug="tree-cover-loss-from-wildfires"),
        origin_url="https://www.globalforestwatch.org/", intermediary="Our World in Data",
        kind="satellite_estimate", unit="hectares", coverage="Country level, 2001–present",
        methodology="Subset of tree cover loss attributed to fire without subsequent human land-use conversion.",
        update_frequency="Annual", domain="forest",
        limitations=["Driver attribution is model-based and uncertain at local scale."],
    ),
    # ---------------- Wildfire ----------------
    Source(
        id="country_burnt_area", provider="Global Wildfire Information System (GWIS / Copernicus EMS)",
        dataset="Annual area burnt by wildfires",
        url=OWID.format(slug="annual-area-burnt-by-wildfires"),
        origin_url="https://gwis.jrc.ec.europa.eu/", intermediary="Our World in Data",
        kind="satellite_estimate", unit="hectares", coverage="Country level, 2012–present",
        methodology="Burnt-area mapping from MODIS/VIIRS imagery aggregated per country.",
        update_frequency="Weekly (annual aggregate)", domain="wildfire",
        limitations=["The current year is incomplete.", "Includes agricultural and prescribed burning."],
    ),
    # ---------------- Water ----------------
    Source(
        id="country_water_stress", provider="FAO AQUASTAT",
        dataset="Level of water stress (freshwater withdrawal as % of available resources) – ER.H2O.FWST.ZS",
        url=WB.format(code="ER.H2O.FWST.ZS"),
        origin_url="https://data.worldbank.org/indicator/ER.H2O.FWST.ZS", intermediary="World Bank Open Data",
        kind="compiled", unit="%", coverage="Country level",
        methodology="SDG 6.4.2: total freshwater withdrawn / (total renewable freshwater − environmental flow requirements).",
        update_frequency="Annual (sparse)", domain="water",
        limitations=["National averages hide basin-level stress.", "Many years are estimated or missing."],
    ),
    Source(
        id="country_freshwater", provider="FAO AQUASTAT",
        dataset="Renewable internal freshwater resources per capita – ER.H2O.INTR.PC",
        url=WB.format(code="ER.H2O.INTR.PC"),
        origin_url="https://data.worldbank.org/indicator/ER.H2O.INTR.PC", intermediary="World Bank Open Data",
        kind="compiled", unit="m³ per person", coverage="Country level",
        methodology="Long-term average internal river flow and groundwater recharge divided by population.",
        update_frequency="Annual (resource value static; population changes)", domain="water",
        limitations=["Excludes inflows from upstream countries.", "Long-term averages, not current-year availability."],
    ),
    Source(
        id="country_land_area", provider="Food and Agriculture Organization (FAO)",
        dataset="Land area (km²) – AG.LND.TOTL.K2",
        url=WB.format(code="AG.LND.TOTL.K2"),
        origin_url="https://data.worldbank.org/indicator/AG.LND.TOTL.K2", intermediary="World Bank Open Data",
        kind="compiled", unit="km²", coverage="Country level",
        methodology="Total country area excluding inland water bodies; used only to normalise hectare totals by country size.",
        update_frequency="Annual", domain="geo",
        limitations=["Used as a denominator; small definitional changes between years are ignored (latest value used)."],
    ),
    # ---------------- Hazards ----------------
    Source(
        id="disasters", provider="EM-DAT, CRED / UCLouvain",
        dataset="Reported natural disaster events by type",
        url=OWID.format(slug="number-of-natural-disaster-events"),
        origin_url="https://www.emdat.be/", intermediary="Our World in Data",
        kind="compiled", unit="events per year", coverage="Global",
        methodology="Events meeting EM-DAT entry criteria (≥10 deaths, ≥100 affected, or emergency declaration).",
        update_frequency="Continuous", domain="hazards",
        limitations=["The historical increase largely reflects improved reporting – do not read it as a trend in event frequency."],
    ),
    # ---------------- Geography ----------------
    Source(
        id="countries_geo", provider="Natural Earth",
        dataset="Admin-0 countries 1:110m",
        url="https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson",
        origin_url="https://www.naturalearthdata.com/", kind="compiled", unit="polygons",
        coverage="Global", methodology="Public-domain cartographic boundaries; simplified for web display.",
        update_frequency="Irregular", domain="geo",
        limitations=["De facto boundaries; small island states are omitted at 1:110m scale.",
                     "Boundaries do not imply endorsement of any territorial claim."],
    ),
]


# Live (runtime) integrations served by Cloudflare Pages Functions. Their status
# is checked by /api/status at runtime; the build records the result of a build-time probe.
LIVE_SOURCES = [
    {"id": "live_co2_daily", "provider": "NOAA Global Monitoring Laboratory", "dataset": "Mauna Loa daily CO₂",
     "endpoint": "/api/live/co2", "upstream": "https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_daily_mlo.csv",
     "credentials": None, "kind": "observed"},
    {"id": "live_point_climate", "provider": "NASA POWER (Langley Research Center)", "dataset": "MERRA-2 based monthly temperature & precipitation for any point",
     "endpoint": "/api/live/point-climate", "upstream": "https://power.larc.nasa.gov/api/temporal/monthly/point",
     "credentials": None, "kind": "reanalysis"},
    {"id": "live_air_quality", "provider": "Copernicus Atmosphere Monitoring Service (via Open-Meteo API)", "dataset": "CAMS global air-quality forecast for any point",
     "endpoint": "/api/live/air-quality", "upstream": "https://air-quality-api.open-meteo.com/v1/air-quality",
     "credentials": None, "kind": "modelled"},
    {"id": "live_firms", "provider": "NASA FIRMS", "dataset": "VIIRS / MODIS active fire detections (points)",
     "endpoint": "/api/live/fires", "upstream": "https://firms.modaps.eosdis.nasa.gov/api/area/csv/",
     "credentials": "FIRMS_MAP_KEY", "kind": "satellite_estimate"},
    {"id": "live_gibs", "provider": "NASA Global Imagery Browse Services (GIBS)", "dataset": "Satellite imagery tiles (WMTS/WMS)",
     "endpoint": "browser → gibs.earthdata.nasa.gov", "upstream": "https://gibs.earthdata.nasa.gov/",
     "credentials": None, "kind": "satellite_estimate"},
    {"id": "live_ai", "provider": "Google Gemini API (fallback: Cloudflare Workers AI)", "dataset": "LLM used to phrase answers from retrieved TerraPulse data",
     "endpoint": "/api/assistant", "upstream": "https://generativelanguage.googleapis.com/ (fallback: Workers AI binding `AI`)", "credentials": "GEMINI_API_KEY (fallback: AI binding)", "kind": "modelled"},
]
