"""NASA GIBS layer registry.

Reads the live WMTS capabilities document, keeps only the layers TerraPulse uses,
records their real date ranges and legends, and fetches one test tile per layer so
the integration status reflects an actual request, not just a name in a list.
"""
from __future__ import annotations

import logging
import re

from .http import Fetcher, FetchError

log = logging.getLogger("terrapulse.gibs")

CAPS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml"
WMTS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/{layer}/default/{time}/{tms}/{z}/{y}/{x}.{ext}"
WMS = ("https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0"
       "&LAYERS={layer}&STYLES=&CRS=EPSG:3857&BBOX={bbox}&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=true&TIME={time}")

# id, GIBS identifier, title, domain, kind, protocol, description, limitation
LAYERS = [
    ("truecolor", "VIIRS_NOAA20_CorrectedReflectance_TrueColor", "True colour (VIIRS NOAA-20)", "base", "satellite_estimate", "wmts",
     "Corrected reflectance imagery as the satellite saw it – clouds, smoke, dust and snow are visible.",
     "Daily swaths leave diagonal gaps near the equator; clouds hide the surface."),
    ("lst_day", "MODIS_Terra_Land_Surface_Temp_Day", "Land surface temperature – day (MODIS Terra)", "climate", "satellite_estimate", "wmts",
     "Skin temperature of the land surface from thermal infrared, daytime overpass.",
     "Surface skin temperature is not air temperature; no data under clouds."),
    ("sst", "GHRSST_L4_MUR_Sea_Surface_Temperature", "Sea surface temperature (GHRSST MUR L4)", "ocean", "satellite_estimate", "wmts",
     "Gap-free daily foundation SST blending multiple satellite sensors with in-situ data (JPL MUR analysis).",
     "L4 product is interpolated where satellites see no data."),
    ("sst_anomaly", "GHRSST_L4_MUR_Sea_Surface_Temperature_Anomalies", "Sea surface temperature anomaly (GHRSST MUR)", "ocean", "satellite_estimate", "wmts",
     "Daily SST departure from the MUR climatology.", "Anomaly relative to the product's own climatology, not pre-industrial."),
    ("chlorophyll", "VIIRS_NOAA20_Chlorophyll_a", "Ocean colour – chlorophyll-a (VIIRS NOAA-20)", "ocean", "satellite_estimate", "wmts",
     "Phytoplankton pigment concentration estimated from ocean colour.", "Algorithm is less reliable in turbid coastal water; no data under clouds."),
    ("aod", "MODIS_Combined_Value_Added_AOD", "Aerosol optical depth (MODIS combined)", "air", "satellite_estimate", "wmts",
     "Column aerosol load (smoke, dust, haze) from Terra and Aqua.", "Column amount, not surface PM2.5 concentration."),
    ("no2", "TROPOMI_L2_Nitrogen_Dioxide_Tropospheric_Column", "Nitrogen dioxide column (Sentinel-5P TROPOMI)", "air", "satellite_estimate", "wmts",
     "Tropospheric NO₂ column from ESA/Copernicus Sentinel-5P – a marker of combustion.", "Only recent days are retained by GIBS for this layer; cloud-affected pixels are removed."),
    ("methane_airs", "AIRS_L3_Methane_400hPa_Volume_Mixing_Ratio_Monthly_Day", "Mid-troposphere methane 400 hPa (AIRS, monthly)", "atmosphere", "satellite_estimate", "wmts",
     "Methane volume mixing ratio near 400 hPa (~7 km altitude) from AIRS infrared sounding.", "Sensitive to the mid-troposphere, not surface emissions."),
    ("air_temp_merra2", "MERRA2_2m_Air_Temperature_Monthly", "2 m air temperature (MERRA-2, monthly)", "climate", "reanalysis", "wmts",
     "Monthly mean near-surface air temperature from NASA's MERRA-2 reanalysis.", "Reanalysis: model constrained by observations."),
    ("ndvi", "MODIS_Terra_NDVI_8Day", "Vegetation health – NDVI 8-day (MODIS Terra)", "forest", "satellite_estimate", "wmts",
     "Normalised Difference Vegetation Index – greenness of vegetation.", "Saturates over dense forest; affected by cloud and snow."),
    ("fires", "VIIRS_NOAA20_Thermal_Anomalies_375m_All", "Active fire / thermal anomaly detections (VIIRS NOAA-20)", "wildfire", "satellite_estimate", "wms",
     "375 m pixels where the satellite detected unusually high thermal emission during the day's overpasses.",
     "A detection is not a confirmed wildfire: it may be agricultural burning, gas flares, volcanoes or industrial heat."),
    ("flood", "VIIRS_Combined_Flood_3-Day", "Flood – 3-day composite (VIIRS)", "water", "satellite_estimate", "wmts",
     "Surface water outside the reference water mask observed over 3 days (NASA LANCE flood product).", "Cloud and terrain shadow cause false or missed detections."),
    ("precip", "IMERG_Precipitation_Rate", "Precipitation rate (GPM IMERG)", "water", "satellite_estimate", "wmts",
     "Multi-satellite precipitation estimate from the Global Precipitation Measurement mission.", "Estimates; less reliable for light rain and snowfall."),
    ("soil_moisture", "SMAP_L4_Analyzed_Root_Zone_Soil_Moisture", "Root-zone soil moisture (SMAP L4)", "water", "modelled", "wmts",
     "SMAP satellite microwave data assimilated into a land-surface model.", "Model output at ~9 km; a drought indicator, not a measurement."),
    ("water_mask", "MODIS_Water_Mask", "Permanent water bodies (MODIS water mask)", "water", "satellite_estimate", "wmts",
     "Static land/water mask derived from MODIS and SRTM.", "Static: does not show seasonal change."),
]

EXTRA_TILE_LAYERS = [
    {"id": "surface_water", "title": "Surface water occurrence 1984–2021 (JRC Global Surface Water)", "domain": "water",
     "kind": "satellite_estimate", "protocol": "xyz",
     "tiles": "https://storage.googleapis.com/global-surface-water/tiles2021/occurrence/{z}/{x}/{y}.png",
     "maxzoom": 13, "time": None,
     "description": "How often each 30 m Landsat pixel was water between 1984 and 2021 (European Commission JRC, Pekel et al. 2016).",
     "limitation": "Long-term statistic; does not show the current situation.",
     "provider": "European Commission Joint Research Centre", "origin_url": "https://global-surface-water.appspot.com/",
     "legend": [{"label": "Rarely water", "color": "#ffcccc"}, {"label": "Always water", "color": "#0000ff"}]},
    {"id": "forest_loss", "title": "Tree cover loss 2001–2024 (Hansen / UMD Global Forest Change v1.12)", "domain": "forest",
     "kind": "satellite_estimate", "protocol": "xyz",
     "tiles": "https://storage.googleapis.com/earthenginepartners-hansen/tiles/gfc_v1.12/loss_alpha/{z}/{x}/{y}.png",
     "maxzoom": 12, "time": None,
     "description": "30 m Landsat pixels where tree cover was lost at any time 2001–2024 (Hansen et al., University of Maryland).",
     "limitation": "Loss includes plantation harvest, fire and other temporary disturbance – not all is deforestation.",
     "provider": "University of Maryland / Google", "origin_url": "https://glad.earthengine.app/view/global-forest-change",
     "legend": [{"label": "Tree cover lost 2001–2024", "color": "#ff0000"}]},
]


def parse_capabilities(xml: str) -> dict[str, dict]:
    out = {}
    for block in re.findall(r"<Layer>(.*?)</Layer>", xml, re.S):
        m = re.search(r"<ows:Identifier>(.*?)</ows:Identifier>", block)
        if not m:
            continue
        ident = m.group(1)
        tms = re.search(r"<TileMatrixSet>(.*?)</TileMatrixSet>", block)
        fmt = re.search(r"<Format>(.*?)</Format>", block)
        default = re.search(r"<Default>(.*?)</Default>", block)
        values = re.findall(r"<Value>(.*?)</Value>", block)
        legend_h = re.search(r"xlink:href='([^']*_H\.svg)'", block)
        start = values[0].split("/")[0] if values else None
        end = values[-1].split("/")[1] if values and "/" in values[-1] else None
        step = values[-1].split("/")[2] if values and values[-1].count("/") == 2 else None
        out[ident] = {"tms": tms.group(1) if tms else None, "format": fmt.group(1) if fmt else None,
                      "default": default.group(1) if default else None, "start": start, "end": end, "step": step,
                      "legend": legend_h.group(1) if legend_h else None}
    return out


def build_layers(fetcher: Fetcher) -> list[dict]:
    caps = parse_capabilities(fetcher.get(CAPS).decode("utf-8", "replace"))
    result = []
    for lid, ident, title, domain, kind, protocol, desc, limit in LAYERS:
        c = caps.get(ident)
        entry = {"id": lid, "gibs_id": ident, "title": title, "domain": domain, "kind": kind, "protocol": protocol,
                 "description": desc, "limitation": limit, "provider": "NASA GIBS / EOSDIS",
                 "origin_url": "https://nasa-gibs.github.io/gibs-api-docs/"}
        if not c:
            entry.update(status="unavailable", error="layer not present in GIBS capabilities")
            result.append(entry)
            continue
        ext = "jpg" if c["format"] == "image/jpeg" else "png"
        maxz = int(re.sub(r"\D", "", c["tms"] or "6") or 6)
        time = c["default"] or ""
        entry.update(tms=c["tms"], maxzoom=maxz, ext=ext, time={"start": c["start"], "end": c["end"], "default": time, "step": c["step"]},
                     legend_url=c["legend"])
        if protocol == "wms":
            entry["tiles"] = WMS.format(layer=ident, bbox="{bbox-epsg-3857}", time="{time}")
            test = WMS.format(layer=ident, bbox="0,0,5009377.085,5009377.085", time=(time[:10] if time else ""))
        else:
            entry["tiles"] = WMTS.format(layer=ident, time="{time}", tms=c["tms"], z="{z}", y="{y}", x="{x}", ext=ext)
            t = time[:10] if c["step"] and "D" in c["step"] else time
            test = WMTS.format(layer=ident, time=t or "default", tms=c["tms"], z=1, y=0, x=1, ext=ext)
        try:
            body = fetcher.get(test, allow_stale=False)
            ok = body[:4] in (b"\x89PNG", b"\xff\xd8\xff\xe0", b"\xff\xd8\xff\xe1", b"\xff\xd8\xff\xdb") or body[:3] == b"\xff\xd8\xff"
            entry["status"] = "operational" if ok else "partially_operational"
            entry["test_tile"] = {"url": test, "bytes": len(body), "image": ok}
        except FetchError as e:
            entry.update(status="unavailable", error=str(e))
        result.append(entry)
    for extra in EXTRA_TILE_LAYERS:
        e = dict(extra)
        test = e["tiles"].format(z=3, x=5, y=3)
        try:
            body = fetcher.get(test, allow_stale=False)
            e["status"] = "operational" if body[:4] == b"\x89PNG" else "partially_operational"
            e["test_tile"] = {"url": test, "bytes": len(body), "image": body[:4] == b"\x89PNG"}
        except FetchError as err:
            e.update(status="unavailable", error=str(err))
        result.append(e)
    return result
