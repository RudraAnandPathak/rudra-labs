"""Registry of every dataset AegisGrid uses, with provenance metadata.

Delivery classes (shown in the Data Observatory):
  snapshot  – downloaded by this pipeline and served as static JSON
  derived   – computed by this pipeline from snapshot data
  live      – fetched at request time by a Pages Function (cached at the edge)
"""
from __future__ import annotations

from dataclasses import dataclass, field

WB = "https://api.worldbank.org/v2/country/all/indicator/{code}?format=json&per_page=20000&date=1990:2025"
WB_ORIGIN = "https://data.worldbank.org/indicator/{code}"


@dataclass
class Indicator:
    id: str
    code: str              # World Bank indicator code or OWID column
    title: str
    unit: str
    category: str          # energy | transport | water | digital | urban | economy | environment | investment
    provider: str          # original producer (WB attributes WDI indicators to their primary source)
    bounds: tuple[float, float]
    higher_is: str = "neutral"  # "better" | "worse" | "neutral" (used only for UI hints and the accessibility index)
    description: str = ""
    limitations: list[str] = field(default_factory=list)
    source: str = "worldbank"  # worldbank | owid


I = Indicator
INDICATORS: list[Indicator] = [
    # ---------------- energy
    I("elec_access", "EG.ELC.ACCS.ZS", "Access to electricity", "% of population", "energy", "World Bank (Energy Progress Report / SDG 7.1.1)", (0, 100), "better",
      "Share of the population with access to electricity, from household surveys and modelled estimates.", ["Access does not measure reliability, hours of supply or affordability.", "Values between surveys are modelled."]),
    I("elec_access_urban", "EG.ELC.ACCS.UR.ZS", "Access to electricity, urban", "% of urban population", "energy", "World Bank (SDG 7.1.1)", (0, 100), "better"),
    I("elec_access_rural", "EG.ELC.ACCS.RU.ZS", "Access to electricity, rural", "% of rural population", "energy", "World Bank (SDG 7.1.1)", (0, 100), "better"),
    I("clean_cooking", "EG.CFT.ACCS.ZS", "Access to clean fuels and technologies for cooking", "% of population", "energy", "WHO via World Bank (SDG 7.1.2)", (0, 100), "better"),
    I("elec_consumption_pc", "EG.USE.ELEC.KH.PC", "Electric power consumption (historical series)", "kWh per person", "energy", "IEA via World Bank", (0, 60000), "neutral",
      "Production of power plants and CHP plants less transmission, distribution and transformation losses and own use, per person.", ["Coverage is narrower than OWID electricity demand per person (about 150 economies)."]),
    # OWID energy columns
    I("elec_generation", "electricity_generation", "Electricity generation", "TWh", "energy", "Ember & Energy Institute via Our World in Data", (0, 12000), "neutral",
      "Total electricity generated in the country.", ["Generation, not consumption: excludes imports and includes exports."], source="owid"),
    I("elec_demand_pc", "electricity_demand_per_capita", "Electricity demand per person", "kWh per person", "energy", "Ember & Energy Institute via Our World in Data", (0, 60000), "neutral",
      "Generation plus net imports, divided by population.", [], source="owid"),
    I("renewables_share_elec", "renewables_share_elec", "Renewable share of electricity", "% of generation", "energy", "Ember & Energy Institute via Our World in Data", (0, 100), "neutral",
      "Hydro, wind, solar, bioenergy and other renewables as a share of electricity generation.", ["Share of electricity only; renewables' share of total energy is much lower."], source="owid"),
    I("low_carbon_share_elec", "low_carbon_share_elec", "Low-carbon share of electricity", "% of generation", "energy", "Ember & Energy Institute via Our World in Data", (0, 100), "neutral",
      "Renewables plus nuclear as a share of electricity generation.", [], source="owid"),
    I("fossil_share_elec", "fossil_share_elec", "Fossil share of electricity", "% of generation", "energy", "Ember & Energy Institute via Our World in Data", (0, 100), "neutral", "", [], source="owid"),
    I("net_elec_imports_share", "net_elec_imports_share_demand", "Net electricity imports", "% of demand", "energy", "Ember & Energy Institute via Our World in Data", (-1000, 100), "neutral",
      "Net imports as a share of electricity demand; negative values are net exports.", [], source="owid"),
    I("energy_pc", "energy_per_capita", "Primary energy consumption per person", "kWh per person", "energy", "Energy Institute & EIA via Our World in Data", (0, 400000), "neutral",
      "All primary energy (electricity, transport fuels, heating, industry) per person, substitution method.", ["Primary energy is not electricity: it includes fuels used directly for transport and heat."], source="owid"),
    # ---------------- transport
    I("rail_km", "IS.RRS.TOTL.KM", "Rail lines (total route length)", "km", "transport", "World Bank / UIC via WDI", (0, 300000), "neutral", "Length of railway route available for train service.", ["Many countries report irregularly; latest values may be several years old."]),
    I("rail_passenger_km", "IS.RRS.PASG.KM", "Railway passengers carried", "million passenger-km", "transport", "World Bank / UIC via WDI", (0, 2_000_000), "neutral"),
    I("rail_goods", "IS.RRS.GOOD.MT.K6", "Railway goods transported", "million ton-km", "transport", "World Bank / UIC via WDI", (0, 4_000_000), "neutral"),
    I("air_passengers", "IS.AIR.PSGR", "Air transport, passengers carried", "passengers", "transport", "ICAO via World Bank", (0, 2e9), "neutral",
      "Passengers carried by air carriers registered in the country (domestic + international).", ["Counts carriers registered in the country, not airport traffic."]),
    I("air_departures", "IS.AIR.DPRT", "Air transport, registered carrier departures", "departures", "transport", "ICAO via World Bank", (0, 2e7), "neutral"),
    I("air_freight", "IS.AIR.GOOD.MT.K1", "Air freight", "million ton-km", "transport", "ICAO via World Bank", (0, 1e6), "neutral"),
    I("container_teu", "IS.SHP.GOOD.TU", "Container port traffic", "TEU", "transport", "UNCTAD via World Bank", (0, 5e8), "neutral", "Twenty-foot-equivalent units handled by the country's ports.", []),
    I("lpi", "LP.LPI.OVRL.XQ", "Logistics Performance Index (overall)", "score 1–5", "transport", "World Bank LPI", (1, 5), "better",
      "Survey-based score of logistics performance (customs, infrastructure, shipments, tracking, timeliness).", ["Perception survey of logistics professionals; published in survey years only (2007–2023)."]),
    # ---------------- water
    I("water_safely", "SH.H2O.SMDW.ZS", "Safely managed drinking water", "% of population", "water", "WHO/UNICEF JMP via World Bank", (0, 100), "better",
      "Improved source, on premises, available when needed and free from contamination.", ["Many countries lack data for the 'safely managed' level; 'basic' coverage is more complete."]),
    I("water_basic", "SH.H2O.BASW.ZS", "At least basic drinking water", "% of population", "water", "WHO/UNICEF JMP via World Bank", (0, 100), "better",
      "Improved source within a 30-minute round trip.", ["Availability of a source; does not measure quality or reliability of supply."]),
    I("water_safely_urban", "SH.H2O.SMDW.UR.ZS", "Safely managed drinking water, urban", "% of urban population", "water", "WHO/UNICEF JMP via World Bank", (0, 100), "better"),
    I("water_safely_rural", "SH.H2O.SMDW.RU.ZS", "Safely managed drinking water, rural", "% of rural population", "water", "WHO/UNICEF JMP via World Bank", (0, 100), "better"),
    I("sanitation_safely", "SH.STA.SMSS.ZS", "Safely managed sanitation", "% of population", "water", "WHO/UNICEF JMP via World Bank", (0, 100), "better"),
    I("sanitation_basic", "SH.STA.BASS.ZS", "At least basic sanitation", "% of population", "water", "WHO/UNICEF JMP via World Bank", (0, 100), "better"),
    I("water_stress", "ER.H2O.FWST.ZS", "Level of water stress", "% of available freshwater", "water", "FAO AQUASTAT via World Bank", (0, 10000), "worse",
      "Freshwater withdrawal as a share of available renewable resources (SDG 6.4.2).", ["National average; hides basin-level stress."]),
    # ---------------- digital
    I("internet_users", "IT.NET.USER.ZS", "Individuals using the Internet", "% of population", "digital", "ITU via World Bank", (0, 100), "better",
      "Share of people who used the Internet in the last three months.", ["Some values are ITU estimates rather than survey results."]),
    I("mobile_subs", "IT.CEL.SETS.P2", "Mobile cellular subscriptions", "per 100 people", "digital", "ITU via World Bank", (0, 400), "neutral",
      "Subscriptions, not people: values above 100 mean multiple SIM cards per person.", ["Not a measure of unique users or coverage."]),
    I("broadband_subs", "IT.NET.BBND.P2", "Fixed broadband subscriptions", "per 100 people", "digital", "ITU via World Bank", (0, 100), "better",
      "Fixed high-speed connections (≥256 kbit/s) per 100 people.", ["Households share subscriptions, so values are well below 100 even with near-universal access."]),
    I("secure_servers", "IT.NET.SECR.P6", "Secure Internet servers", "per million people", "digital", "Netcraft via World Bank", (0, 2e6), "neutral"),
    # ---------------- urban & economy & environment
    I("urban_pop_share", "SP.URB.TOTL.IN.ZS", "Urban population", "% of total population", "urban", "UN World Urbanization Prospects via World Bank", (0, 100), "neutral",
      "", ["National definitions of 'urban' differ between countries."]),
    I("population", "SP.POP.TOTL", "Population", "people", "economy", "World Bank / UN", (0, 2e9), "neutral"),
    I("pop_density", "EN.POP.DNST", "Population density", "people per km² of land", "economy", "FAO & World Bank", (0, 30000), "neutral"),
    I("gdp_pc_ppp", "NY.GDP.PCAP.PP.KD", "GDP per capita, PPP", "constant 2021 international $", "economy", "World Bank ICP", (100, 250000), "neutral"),
    I("secondary_enrol", "SE.SEC.ENRR", "School enrolment, secondary (gross)", "% gross", "economy", "UNESCO UIS via World Bank", (0, 200), "neutral",
      "", ["Gross ratio can exceed 100% because of over-age and repeating students."]),
    I("co2_pc", "EN.GHG.CO2.PC.CE.AR5", "CO₂ emissions per person (excl. LULUCF)", "t CO₂ per person", "environment", "EDGAR via World Bank", (0, 250), "neutral"),
    # ---------------- investment (sparse)
    I("ppi_energy", "IE.PPI.ENGY.CD", "Investment in energy with private participation", "current US$", "investment", "World Bank PPI Database", (0, 1e12), "neutral",
      "Commitments to infrastructure projects with private participation reaching financial closure.", ["Covers low- and middle-income countries only; zero-investment years often unreported; not total infrastructure investment."]),
    I("ppi_transport", "IE.PPI.TRAN.CD", "Investment in transport with private participation", "current US$", "investment", "World Bank PPI Database", (0, 1e12), "neutral"),
    I("ppi_water", "IE.PPI.WATR.CD", "Investment in water & sanitation with private participation", "current US$", "investment", "World Bank PPI Database", (0, 1e12), "neutral"),
    I("ppi_telecom", "IE.PPI.ICTI.CD", "Investment in ICT with private participation", "current US$", "investment", "World Bank PPI Database", (0, 1e12), "neutral"),
]


# Definitions and caveats for indicators declared above without them (paraphrased from the providers' metadata).
_NOTES: dict[str, tuple[str, list[str]]] = {
    "elec_access_urban": ("Share of the urban population with access to electricity.", ["Urban/rural definitions are national and differ between countries.", "Access does not measure reliability or hours of supply."]),
    "elec_access_rural": ("Share of the rural population with access to electricity.", ["Urban/rural definitions are national and differ between countries.", "Off-grid solar access may be under-counted in older surveys."]),
    "clean_cooking": ("Share of the population relying primarily on clean fuels and technologies (electricity, LPG, natural gas, biogas, solar, alcohol) for cooking (SDG 7.1.2).", ["Modelled by WHO from household surveys; many countries have few surveys.", "Measures the primary fuel only; households often stack several fuels."]),
    "elec_demand_pc": ("Electricity demand (generation plus net imports) divided by population.", ["Includes industrial and commercial use, so it is not household consumption.", "Ember/Energy Institute data via Our World in Data; small economies may be estimated."]),
    "low_carbon_share_elec": ("Share of electricity generation from renewables and nuclear.", ["Shares of generation, not of total energy use.", "Recent years can be preliminary."]),
    "fossil_share_elec": ("Share of electricity generation from coal, oil and gas.", ["Shares of generation, not of total energy use.", "Recent years can be preliminary."]),
    "net_elec_imports_share": ("Net electricity imports as a share of electricity demand; negative values mean net exports.", ["Annual net flows hide seasonal and hourly trade.", "Not all countries report cross-border trade consistently."]),
    "rail_passenger_km": ("Passengers carried by rail multiplied by kilometres travelled.", ["Reported by fewer than half of countries, often with long gaps.", "Urban metro and light rail are usually excluded."]),
    "rail_goods": ("Goods transported by rail, in million tonne-kilometres.", ["Reported by fewer than half of countries, often with long gaps."]),
    "air_departures": ("Domestic and international take-offs of air carriers registered in the country (ICAO).", ["Counts flights by carrier nationality, not by airport location."]),
    "air_freight": ("Volume of freight, express and diplomatic bags carried on each flight stage, in million tonne-km (ICAO).", ["Attributed to the carrier's country of registration, not where freight is loaded."]),
    "container_teu": ("Flow of containers from land to sea transport modes and vice versa, in twenty-foot equivalent units (TEU), including transhipment.", ["Transhipment hubs record very high values relative to their domestic economy."]),
    "water_safely_urban": ("Share of the urban population using a safely managed drinking-water service (JMP).", ["Not estimated for many countries; missing values are not zero."]),
    "water_safely_rural": ("Share of the rural population using a safely managed drinking-water service (JMP).", ["Not estimated for many countries; missing values are not zero.", "Water-quality testing is sparse in rural areas."]),
    "sanitation_safely": ("Share of the population using safely managed sanitation: an improved facility not shared with other households, with excreta safely disposed of or treated (JMP, SDG 6.2.1).", ["Requires data on treatment and disposal that many countries lack; missing values are not zero."]),
    "sanitation_basic": ("Share of the population using at least a basic sanitation service: an improved facility not shared with other households (JMP).", ["Does not capture whether waste is safely treated downstream."]),
    "secure_servers": ("Distinct publicly trusted TLS/SSL certificates found by Netcraft's survey, per million people.", ["Reflects where servers are hosted, which is concentrated in a few countries; not a measure of national Internet use."]),
    "urban_pop_share": ("Share of the population living in areas defined as urban by national statistical offices (UN World Urbanization Prospects).", ["National urban definitions vary widely, so levels are not strictly comparable."]),
    "population": ("Total resident population, de facto, mid-year estimate.", ["Based on censuses of varying age, with projections in between."]),
    "pop_density": ("Mid-year population divided by land area in square kilometres.", ["A national average that hides very uneven settlement patterns."]),
    "gdp_pc_ppp": ("Gross domestic product per person converted to constant international dollars using purchasing power parity rates.", ["PPP rates are revised with each International Comparison Program round.", "Used here as context, not as a measure of infrastructure."]),
    "secondary_enrol": ("Total secondary enrolment regardless of age as a share of the official secondary-school-age population (gross ratio).", ["Can exceed 100% because of over-age and under-age students and repetition."]),
    "co2_pc": ("Carbon dioxide emissions per person, excluding land use, land-use change and forestry (EDGAR via World Bank).", ["Territorial emissions; excludes emissions embodied in imports.", "Very small economies can show extreme per-person values; these are kept as published."]),
    "ppi_transport": ("Commitments to transport infrastructure projects with private participation reaching financial closure (World Bank PPI database), current US$.", ["Covers low- and middle-income countries only.", "Large single projects make annual values very volatile."]),
    "ppi_water": ("Commitments to water and sewerage projects with private participation reaching financial closure (World Bank PPI database), current US$.", ["Covers low- and middle-income countries only.", "Many countries record no such projects in most years."]),
    "ppi_telecom": ("Commitments to ICT infrastructure projects with private participation reaching financial closure (World Bank PPI database), current US$.", ["Covers low- and middle-income countries only.", "Large single projects make annual values very volatile."]),
}
for _ind in INDICATORS:
    if _ind.id in _NOTES:
        _d, _l = _NOTES[_ind.id]
        if not _ind.description:
            _ind.description = _d
        if not _ind.limitations:
            _ind.limitations = list(_l)


# OWID energy-mix columns kept for the Energy module (TWh)
OWID_MIX = ["coal_electricity", "gas_electricity", "oil_electricity", "nuclear_electricity", "hydro_electricity", "wind_electricity",
            "solar_electricity", "biofuel_electricity", "other_renewable_exc_biofuel_electricity"]
OWID_URL = "https://raw.githubusercontent.com/owid/energy-data/master/owid-energy-data.csv"

GEO_SOURCES = {
    "countries": {"provider": "Natural Earth", "dataset": "Admin-0 countries 1:110m", "license": "Public domain",
                  "url": "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson", "origin_url": "https://www.naturalearthdata.com/"},
    "airports": {"provider": "OurAirports", "dataset": "Airports (large and medium, open)", "license": "Public domain",
                 "url": "https://davidmegginson.github.io/ourairports-data/airports.csv", "origin_url": "https://ourairports.com/data/"},
    "ports": {"provider": "Natural Earth", "dataset": "Ports 1:10m", "license": "Public domain",
              "url": "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_ports.geojson", "origin_url": "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/"},
    "railways": {"provider": "Natural Earth", "dataset": "Railroads 1:10m (simplified)", "license": "Public domain",
                 "url": "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_railroads.geojson", "origin_url": "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/railroads/"},
    "roads": {"provider": "Natural Earth", "dataset": "Roads 1:10m – major highways (simplified)", "license": "Public domain",
              "url": "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_roads.geojson", "origin_url": "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/roads/"},
    "cities": {"provider": "Natural Earth", "dataset": "Populated places 1:10m", "license": "Public domain",
               "url": "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_populated_places_simple.geojson", "origin_url": "https://www.naturalearthdata.com/"},
    "power_plants": {"provider": "World Resources Institute", "dataset": "Global Power Plant Database v1.3.0", "license": "CC BY 4.0",
                     "url": "https://raw.githubusercontent.com/wri/global-power-plant-database/master/output_database/global_power_plant_database.csv",
                     "origin_url": "https://datasets.wri.org/dataset/globalpowerplantdatabase"},
}
