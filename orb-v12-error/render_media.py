"""Render the original Blender states to separate transparent media."""
import json
import math
import sys
from pathlib import Path

import bpy


source = Path(bpy.data.filepath)
output = source.parent.parent / "media" / "orb-v12"
states = json.loads((source.parent / "orb-states.json").read_text(encoding="utf-8"))["states"]
selection, mode, engine = sys.argv[sys.argv.index("--") + 1:]
scene = bpy.context.scene
orb = next(obj for obj in scene.objects if obj.type == "MESH" and obj.name.startswith("Basir Silk Orb"))
spin = orb.parent
tint = orb.data.materials[0].node_tree.nodes["Basir State Tint"]
keys = orb.data.shape_keys

start_angles = {}
for name, frame in {"idle": 1, "listening": 241, "processing": 481, "speaking": 721}.items():
    scene.frame_set(frame)
    start_angles[name] = spin.rotation_euler.z
spin.animation_data_clear()
keys.animation_data_clear()
orb.data.materials[0].node_tree.animation_data_clear()

scene.render.film_transparent = True
scene.render.resolution_percentage = 100
scene.render.resolution_x = scene.render.resolution_y = 1400 if mode == "still" else 1080
scene.render.fps = 30
scene.render.fps_base = 1
scene.render.engine = engine
scene.cycles.samples = 160 if mode == "still" else 8
scene.cycles.use_denoising = True
scene.render.image_settings.media_type = "IMAGE"
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "16" if mode == "still" else "8"
scene.render.image_settings.compression = 15
scene.eevee.taa_render_samples = 8


def render_state(name):
    state = states[name]
    start_angle = start_angles[name]
    keys.key_blocks["Listening"].value = state["morph"][0]
    keys.key_blocks["Processing"].value = state["morph"][1]
    tint.inputs[2].default_value = (*state["tint"], 1)
    spin.rotation_euler.z = start_angle

    if mode == "frames":
        frames = output / ".render-frames" / name
        frames.mkdir(parents=True, exist_ok=True)
        scene.frame_start = 1
        scene.frame_end = round(math.tau * scene.render.fps / abs(state["speed"]))
        scene.render.use_overwrite = False
        scene.render.filepath = str(frames / "####.png")
        # The next frame after the last rendered frame is the first pose again.
        angle_step = math.copysign(math.tau / scene.frame_end, -state["speed"])

        def apply_spin(render_scene):
            spin.rotation_euler.z = start_angle + angle_step * (render_scene.frame_current - 1)

        bpy.app.handlers.frame_change_pre.append(apply_spin)
        try:
            bpy.ops.render.render(animation=True)
        finally:
            bpy.app.handlers.frame_change_pre.remove(apply_spin)
    else:
        scene.render.filepath = str(output / (
            f"{name}.png" if mode == "still" else f".test-{name}.png"
        ))
        bpy.ops.render.render(write_still=True)


for name in start_angles if selection == "all" else (selection,):
    render_state(name)
