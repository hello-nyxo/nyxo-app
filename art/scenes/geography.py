"""Generate offline geography. Use uv run --with 'shapely>=2.1' python geography.py DATA_DIR."""
import json, re, sys, shapely
from pathlib import Path
from math import floor

data = Path(sys.argv[1])
root = Path(__file__).resolve().parents[2]
def features(name):
    return json.loads((data / (name + '.geojson')).read_text())['features']

# Cut into small pieces first. Large flat triangles would dip inside the ocean.
triangles = []
for feature in features('110m_land'):
    land = shapely.geometry.shape(feature['geometry'])
    west, south, east, north = land.bounds
    for lon in range(floor(west / 5)*5, int(east)+1, 5):
        for lat in range(floor(south / 5)*5, int(north)+1, 5):
            part = land.intersection(shapely.box(lon,lat,lon+5,lat+5))
            if part.area < 1e-8: continue
            for t in shapely.constrained_delaunay_triangles(part).geoms:
                triangles.append(list(t.exterior.coords)[:3])
(data / 'coast.json').write_text(json.dumps(triangles))

cities = {}
places = features('50m_populated_places_simple')
for name in re.findall("city: '([^']+)'",(root/'src/data/destinations.ts').read_text()):
    matches = [f for f in places if name in (f['properties']['name'],f['properties']['nameascii'])]
    lon,lat = max(matches,key=lambda f: f['properties']['pop_max'])['geometry']['coordinates']
    cities[name] = [round(lat,3), round(lon,3)]

# IANA zone.tab gives representative coordinates for time zones, including aliases.
def degrees(encoded):
    sign = -1 if encoded[0]=='-' else 1
    v = encoded[1:]
    if len(v) in (4,5): v+='00'
    return round(sign*(int(v[:-4])+int(v[-4:-2])/60+int(v[-2:])/3600),3)

zones = {}
for row in (data/'zone.tab').read_text().splitlines():
    if row.startswith('#') or not row: continue
    _, coord, tz, *_ = row.split('\t')
    zones[tz] = [degrees(x) for x in re.findall(r'[+-]\d+',coord)]
for name, coords in [('cities',cities), ('zones',zones)]:
    (root/'src/data'/('globe-'+name+'.json')).write_text('{\n'+',\n'.join('  '+json.dumps(k,ensure_ascii=False)+': '+json.dumps(v) for k,v in sorted(coords.items()))+'\n}\n')
