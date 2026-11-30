"""Write only observed ISO country codes from the homepage's last 30 days of page views."""
import json
import sys
from pathlib import Path
from urllib.request import Request, urlopen

SOURCE = "https://librecounter.org/james-tyq.github.io/siteStats?days=30"


def country_codes(stats, points):
    total = stats.get("total")
    if type(total) is not int or total < 0:
        raise ValueError("Expected a nonnegative total")
    if total == 0 and stats.get("byDay") == [] and "byCountry" not in stats:
        return []
    countries = stats.get("byCountry")
    if not isinstance(countries, dict):
        raise ValueError("Missing country breakdown")
    result = []
    for code, count in countries.items():
        if type(count) is not int or count < 0 or count > total:
            raise ValueError("Invalid country count")
        if code in points and count > 0:
            result.append(code)
    return sorted(result)


def main():
    points_file, output_file = map(Path, sys.argv[1:])
    points = json.loads(points_file.read_text(encoding="utf-8"))
    request = Request(SOURCE, headers={"Accept": "application/json"})
    with urlopen(request, timeout=25) as response:
        if response.headers.get_content_type() != "application/json":
            raise ValueError("Expected JSON from LibreCounter")
        stats = json.load(response)
    codes = country_codes(stats, points)
    output_file.write_text(json.dumps(codes, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
