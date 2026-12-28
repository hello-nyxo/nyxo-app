"""Pack the offline WebGL viewer. Run with Python 3 and an output path."""
import base64,sys
from pathlib import Path
src=Path(__file__).resolve().parent
mesh=(src.parents[1]/'art/sky/Horizon.bin').read_bytes()
Path(sys.argv[1]).write_text((src/'preview.html').read_text().replace('MESH_PAYLOAD',base64.b64encode(mesh).decode()))
