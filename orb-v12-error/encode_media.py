"""Encode the rendered RGBA frame sequences as transparent VP9 WebM."""
import json
import math
import sys
from pathlib import Path

import bpy


output = Path(__file__).resolve().parent.parent / "media" / "orb-v12"
name = sys.argv[sys.argv.index("--") + 1]
fps = 30
destination = output / (".probe-alpha.webm" if name == "probe" else f".render-frames/{name}.webm")
if name != "probe" and destination.is_file():
    print(f"Using completed encode: {destination}", flush=True)
    sys.exit(0)
frames = sorted((output / ".render-frames" / name).glob("*.png"))
if name == "probe":
    frames = [output / "error.png"] * 2
else:
    config_path = Path(__file__).resolve().with_name("orb-states.json")
    states = json.loads(config_path.read_text(encoding="utf-8"))["states"]
    expected_frames = round(math.tau * fps / abs(states[name]["speed"]))
    if len(frames) != expected_frames:
        raise RuntimeError(f"{name}: expected {expected_frames} rendered PNG frames, found {len(frames)}")

scene = bpy.context.scene
strip = scene.sequence_editor_create().strips.new_image(
    name, str(frames[0]), channel=1, frame_start=1
)
for path in frames[1:]:
    strip.elements.append(path.name)
first = strip.elements[0]
scene.frame_start = 1
scene.frame_end = len(frames)
scene.render.fps = fps
scene.render.fps_base = 1
scene.render.resolution_percentage = 100
scene.render.resolution_x = first.orig_width
scene.render.resolution_y = first.orig_height
scene.render.film_transparent = True
scene.render.image_settings.media_type = "VIDEO"
scene.render.ffmpeg.format = "WEBM"
scene.render.ffmpeg.codec = "WEBM"
scene.render.ffmpeg.constant_rate_factor = "HIGH"
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "Standard"
partial = destination.with_suffix(".part.webm")
scene.render.filepath = str(partial)
scene.render.use_file_extension = False
result = bpy.ops.render.render(animation=True)
if result != {"FINISHED"}:
    raise RuntimeError(f"{name}: encode did not finish")
partial.replace(destination)
