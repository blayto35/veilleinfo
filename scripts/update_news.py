import json
from datetime import datetime, timezone
from pathlib import Path
from time import sleep
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from xml.etree import ElementTree


CATEGORIES = {
    "releases": '("lance" OR "sortie" OR "nouvelle version" OR "available now" OR "released" OR "unveils") (Microsoft OR Apple OR Google OR OpenAI OR Nvidia OR Meta OR Samsung OR Amazon OR Mistral OR Anthropic) (Windows OR iPhone OR Android OR IA OR AI OR GPU OR logiciel OR cloud) -opinion -tribune -interview -discours when:7d',
    "cyber": '("zero-day" OR "zero day" OR "actively exploited" OR "exploited in the wild" OR "faille critique" OR "vulnérabilité critique" OR "cyberattaque majeure" OR "massive cyberattack" OR "ransomware attack") (Microsoft OR Apple OR Google OR Cisco OR Fortinet OR Ivanti OR VMware OR Adobe OR Windows OR Android OR CERT-FR OR CISA) -opinion -tribune -discours when:7d',
    "major": '("panne mondiale" OR "global outage" OR acquisition OR rachète OR "cyberattaque majeure" OR "massive data breach" OR "amende record" OR "antitrust" OR "launches new" OR "announces major") (Microsoft OR Apple OR Google OR Amazon OR Meta OR OpenAI OR Nvidia OR France OR Europe OR Cloudflare OR AWS) -opinion -tribune -éditorial -interview -discours when:7d',
}


def fetch_category(query):
    rss_url = "https://news.google.com/rss/search?" + urlencode(
        {"q": query, "hl": "fr", "gl": "FR", "ceid": "FR:fr"}
    )
    request = Request(
        rss_url,
        headers={"User-Agent": "Mozilla/5.0 (compatible; LeRadarBTS/1.0)"},
    )
    for attempt in range(5):
        try:
            with urlopen(request, timeout=30) as response:
                root = ElementTree.fromstring(response.read())
            break
        except HTTPError as error:
            if error.code not in (429, 500, 502, 503, 504) or attempt == 4:
                raise
            try:
                delay = min(int(error.headers.get("Retry-After", "")), 30)
            except (TypeError, ValueError):
                delay = min(2 ** attempt, 30)
            print(f"Google News returned HTTP {error.code}; retrying in {delay}s.")
            sleep(delay)
        except URLError:
            if attempt == 4:
                raise
            delay = min(2 ** attempt, 30)
            print(f"Google News request failed; retrying in {delay}s.")
            sleep(delay)
    else:
        raise RuntimeError("Google News RSS request did not complete.")

    channel = root.find("channel")
    if channel is None:
        raise ValueError("Google News returned an RSS document without a channel.")

    items = []
    for entry in channel.findall("item")[:40]:
        source = entry.find("source")
        items.append(
            {
                "title": entry.findtext("title", default=""),
                "link": entry.findtext("link", default=""),
                "date_published": entry.findtext("pubDate", default=""),
                "summary": entry.findtext("description", default=""),
                "source": source.text.strip() if source is not None and source.text else "",
            }
        )
    return items


def main():
    feed = {
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "categories": {
            category: fetch_category(query)
            for category, query in CATEGORIES.items()
        },
    }
    output = Path(__file__).resolve().parents[1] / "news.json"
    output.write_text(json.dumps(feed, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Updated {output} with {sum(map(len, feed['categories'].values()))} RSS items.")


if __name__ == "__main__":
    main()
