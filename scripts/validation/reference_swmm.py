"""Cross-check closed-plane hydrology against the SWMM engine. Run from repository root."""
import json
import re
from pathlib import Path
from tempfile import TemporaryDirectory

from swmm.toolkit import solver

HERE = Path(__file__).resolve().parent
SOURCE = (HERE / "plane.inp").read_text()


def simulate(impervious, rates):
    rain = "\n".join(
        f"Rain 01/01/2024 0:{minute:02} {value}"
        for minute, value in enumerate(rates * (60 // len(rates)))
    )
    model = (
        SOURCE.replace("Outlet 5.76 100 ", f"Outlet 5.76 {impervious} ")
        .replace("INTENSITY 1:00", "INTENSITY 0:01")
        .replace("Rain 01/01/2024 0:00 60", rain)
    )
    with TemporaryDirectory() as directory:
        work = Path(directory)
        (work / "event.inp").write_text(model)
        solver.swmm_run(*(str(work / f"event.{ext}") for ext in ("inp", "rpt", "out")))
        report = (work / "event.rpt").read_text()
    if "ERROR" in report or "WARNING" in report:
        raise ValueError(report)
    version = re.search(r"EPA STORM WATER MANAGEMENT MODEL.*", report)[0].strip()

    def mm(metric):
        return float(re.search(rf"^ +{metric} [. ]+([0-9.]+) +([0-9.]+)$", report, re.M)[2])

    return {
        "engine": version,
        "rainfall": mm("Total Precipitation"),
        "infiltrated": mm("Infiltration Loss"),
        "surface": mm("Final Storage"),
        "outflow": mm("Surface Runoff"),
    }


def comparison():
    for label, impervious, rates in [
        ("impermeable", 100, [60]),
        ("constant loss", 0, [60]),
        ("delayed rain and recession", 0, [0] * 20 + [120] * 20 + [0] * 20),
        ("supply limited", 0, [2]),
    ]:
        yield {
            "label": label,
            "infiltrationMmH": 0 if impervious else 5,
            "ratesMmH": rates,
            "swmmMm": simulate(impervious, rates),
        }


if __name__ == "__main__":
    target = HERE / "../../docs/validation/swmm.json"
    target.write_text(json.dumps(list(comparison()), indent=2) + "\n")
