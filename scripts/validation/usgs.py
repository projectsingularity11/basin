"""Retrieve approved daily summaries for USGS 08069000. No interpolation or gap filling."""
import json
from datetime import date, timedelta, datetime, timezone
from pathlib import Path
from urllib.request import urlopen

ROOT = "https://api.waterdata.usgs.gov/ogcapi/v1/collections/"
STATION = "USGS-08069000"
METADATA = f"{ROOT}monitoring-locations/items/{STATION}?f=json"
WINDOWS = [
    ("Memorial Day", "2015-05-23"),
    ("Tax Day", "2016-04-15"),
    ("Hurricane Harvey", "2017-08-24"),
    ("Tropical Storm Imelda", "2019-09-15"),
]


def read(url):
    with urlopen(url, timeout=30) as response:
        return json.load(response)


def event(name, start):
    dates = [(date.fromisoformat(start) + timedelta(days=d)).isoformat() for d in range(12)]
    end = dates[-1]
    url = (f"{ROOT}daily/items?monitoring_location_id={STATION}&parameter_code=00060"
           f"&datetime={start}/{end}&limit=100&f=json")
    data = read(url)
    if any(link["rel"] == "next" for link in data["links"]):
        raise ValueError("Partial records")
    values = {}
    for feature in data["features"]:
        row = feature["properties"]
        key = (row["time"], row["statistic_id"])
        if (row["approval_status"] != "Approved" or row["qualifier"] or
                row["unit_of_measure"] != "ft^3/s" or row["parameter_code"] != "00060" or
                row["monitoring_location_id"] != STATION or key in values):
            raise ValueError(row)
        values[key] = float(row["value"])
    days = [{"date": d, "meanCfs": values[d,"00003"], "maxCfs": values[d,"00001"]} for d in dates]
    return dict(name=name, start=start, end=end, source=url, days=days)


if __name__ == "__main__":
    station = read(METADATA)
    observations = {
        "provider": "USGS Water Data for the Nation",
        "station": STATION,
        "metadata": METADATA,
        "name": station["properties"]["monitoring_location_name"],
        "coordinates": station["geometry"]["coordinates"],
        "areaMi2": station["properties"]["drainage_area"],
        "retrieved": datetime.now(timezone.utc).isoformat(),
        "events": [event(*window) for window in WINDOWS],
    }
    path = Path(__file__).resolve().parents[2] / "docs/validation/cypress-creek.json"
    path.write_text(json.dumps(observations, indent=2, allow_nan=False) + "\n")
