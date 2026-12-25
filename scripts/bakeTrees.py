import bpy
import math
import json

from pathlib import Path
from mathutils import Vector


ROOT = Path(__file__).resolve().parent.parent

MODELS = ROOT / "public" / "models" / "vegetation"

OUTPUT = ROOT / "public" / "impostors"

RESOLUTION = 512
SAMPLES = 16

TREES = [
    "island_tree_01",
    "island_tree_02",
    "island_tree_03"
]


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_render():
    scene = bpy.context.scene

    scene.render.engine = "CYCLES"

    scene.cycles.samples = SAMPLES
    scene.cycles.use_denoising = True

    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transparent_max_bounces = 16

    scene.render.resolution_x = RESOLUTION
    scene.render.resolution_y = RESOLUTION
    scene.render.resolution_percentage = 100

    scene.render.film_transparent = True

    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"

    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = -0.35

    return scene


def setup_world():
    world = bpy.data.worlds.new("Tropical daylight")

    bpy.context.scene.world = world

    world.use_nodes = True

    background = world.node_tree.nodes.get("Background")

    background.inputs["Color"].default_value = (
        0.72,
        0.83,
        1.0,
        1.0
    )

    background.inputs["Strength"].default_value = 0.65


def create_sun():
    bpy.ops.object.light_add(
        type="SUN",
        location=(10, -10, 20)
    )

    sun = bpy.context.object

    sun.name = "Afternoon sunlight"

    sun.data.energy = 2.2

    sun.data.color = (
        1.0,
        0.94,
        0.83
    )

    sun.data.angle = math.radians(8)

    sun.rotation_euler = (
        math.radians(32),
        math.radians(-28),
        math.radians(35)
    )


def load_tree(name):
    folder = MODELS / name

    original = folder / "model.gltf"
    optimized = folder / "optimized" / "high.glb"

    path = original if original.exists() else optimized

    if not path.exists():
        raise FileNotFoundError(path)

    print(f"Loading {path}", flush=True)

    bpy.ops.import_scene.gltf(
        filepath=str(path)
    )

    bpy.context.view_layer.update()

    meshes = [
        obj for obj in bpy.context.scene.objects
        if obj.type == "MESH"
    ]

    if not meshes:
        raise RuntimeError(f"No meshes found in {name}")

    return meshes


def get_bounds(meshes):
    points = []

    for obj in meshes:
        for corner in obj.bound_box:
            points.append(
                obj.matrix_world @ Vector(corner)
            )

    minimum = Vector((
        min(p.x for p in points),
        min(p.y for p in points),
        min(p.z for p in points)
    ))

    maximum = Vector((
        max(p.x for p in points),
        max(p.y for p in points),
        max(p.z for p in points)
    ))

    centre = (minimum + maximum) / 2
    dimensions = maximum - minimum

    radius = max(
        (point - centre).length
        for point in points
    )

    return centre, dimensions, radius


def create_camera(radius):
    bpy.ops.object.camera_add()

    camera = bpy.context.object

    camera.name = "Tree camera"

    camera.data.type = "ORTHO"
    camera.data.ortho_scale = radius * 2.1

    camera.data.clip_start = 0.001
    camera.data.clip_end = max(1000, radius * 20)

    bpy.context.scene.camera = camera

    return camera


def position_camera(camera, centre, radius, angle, elevation):
    azimuth = math.radians(angle)
    pitch = math.radians(elevation)

    distance = radius * 4

    offset = Vector((
        math.cos(azimuth) * math.cos(pitch),
        math.sin(azimuth) * math.cos(pitch),
        math.sin(pitch)
    ))

    camera.location = centre + offset * distance

    direction = centre - camera.location

    camera.rotation_euler = (
        direction.to_track_quat("-Z", "Y").to_euler()
    )

    bpy.context.view_layer.update()


def render_view(scene, destination):
    scene.render.filepath = str(destination)

    bpy.ops.render.render(write_still=True)

    print(f"Saved {destination.name}", flush=True)


def bake_tree(name):
    print(f"\nPreparing {name}", flush=True)

    clear_scene()

    scene = setup_render()

    setup_world()
    create_sun()

    meshes = load_tree(name)

    centre, dimensions, radius = get_bounds(meshes)

    camera = create_camera(radius)

    folder = OUTPUT / name

    folder.mkdir(
        parents=True,
        exist_ok=True
    )

    views = []

    for elevation in [0, 45]:
        for index in range(8):
            angle = index * 45

            filename = f"view_{elevation}_{index}.png"

            position_camera(
                camera,
                centre,
                radius,
                angle,
                elevation
            )

            render_view(
                scene,
                folder / filename
            )

            views.append({
                "file": filename,
                "angle": angle,
                "elevation": elevation
            })

    position_camera(
        camera,
        centre,
        radius,
        0,
        90
    )

    render_view(
        scene,
        folder / "top.png"
    )

    views.append({
        "file": "top.png",
        "angle": 0,
        "elevation": 90
    })

    metadata = {
        "name": name,
        "resolution": RESOLUTION,
        "width": dimensions.x,
        "depth": dimensions.y,
        "height": dimensions.z,
        "orthoScale": camera.data.ortho_scale,
        "views": views
    }

    with open(folder / "metadata.json", "w") as file:
        json.dump(metadata, file, indent=4)

    print(f"Finished {name}", flush=True)


OUTPUT.mkdir(
    parents=True,
    exist_ok=True
)

for tree in TREES:
    bake_tree(tree)

print("\nAll tree renders complete!", flush=True)