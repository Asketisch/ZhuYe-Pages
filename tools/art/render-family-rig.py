"""Run with Blender 5.1's bpy Python module to regenerate the homepage artwork."""

import json
from math import radians
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
IMAGE = ROOT / "themes/zhuye/source/images/family-rig.webp"
DATA = ROOT / "source/_data/family_rig.json"
WIDTH, HEIGHT = 1500, 760
ORTHO_WIDTH = 13.5


def material(name, color, metallic=0, roughness=.4, emission=0):
    result = bpy.data.materials.new(name)
    result.use_nodes = True
    shader = result.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Emission Color"].default_value = (*color, 1)
    shader.inputs["Emission Strength"].default_value = emission
    return result


def block(name, location, dimensions, finish, bevel=.045, angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.rotation_euler.z = angle
    obj.data.materials.append(finish)
    if bevel:
        rounding = obj.modifiers.new("Machined edges", "BEVEL")
        rounding.width = bevel
        rounding.segments = 4
        obj.modifiers.new("Weighted normals", "WEIGHTED_NORMAL")
    return obj


def conductor(name, points, finish, radius=.021):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 4
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for point, coord in zip(spline.points, points):
        point.co = (*coord, 1)
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(finish)


def light(name, position, target, power, color, size):
    bpy.ops.object.light_add(type="AREA", location=position)
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()
    obj.data.energy = power
    obj.data.color = color
    obj.data.shape = "DISK"
    obj.data.size = size


def device(name, center, width, ratio, angle, metal, highlight, black, teal):
    height = width / ratio
    mount = Vector(center)
    axis_x = Vector((1, 0, 0))
    axis_x.rotate(Matrix.Rotation(angle, 3, "Z"))
    axis_up = Vector((0, 0, 1))
    axis_back = axis_up.cross(axis_x)

    def local(x, depth, z):
        return mount + axis_x * x + axis_back * depth + axis_up * z

    edge = .18 if teal else .21
    block(name + " housing", local(0, .09, 0), (width + edge * 2, .23, height + edge * 2), metal, .08, angle)
    block(name + " polished frame", local(0, -.035, 0), (width + .21, .07, height + .21), highlight, .055, angle)
    block(name + " inner bezel", local(0, -.084, 0), (width + .105, .06, height + .105), black, .039, angle)
    block(name + " blank glass", local(0, -.117, 0), (width, .021, height), black, .006, angle)
    block(name + " camera", local(0, -.075, height / 2 + .145), (.085, .025, .043), black, .012, angle)

    if teal:
        block("Laptop spine", local(0, .13, -height / 2 - .19), (width + .16, .28, .14), metal, .06, angle)
        block("Laptop base", local(0, -.62, -height / 2 - .29), (width + .48, 1.72, .20), metal, .081, angle)
        block("Laptop deck", local(0, -.65, -height / 2 - .176), (width + .34, 1.59, .05), highlight, .023, angle)
        block("Keyboard recess", local(0, -.44, -height / 2 - .143), (width - .36, .67, .022), black, .03, angle)
        for row in range(4):
            for column in range(15):
                block("Key cap", local((column - 7) * .255, -.67 + row * .146, -height / 2 - .12),
                      (.22, .111, .025), metal, .013, angle)
        block("Touchpad", local(0, -1.13, -height / 2 - .14), (1.21, .36, .026), metal, .03, angle)
        block("Laptop riser", local(0, -.62, -height / 2 - .44), (width + .12, 1.36, .19), metal, .064, angle)
    else:
        block("Desktop neck", local(0, .37, -height / 2 - .47), (.44, .41, 1.22), metal, .085, angle)
        block("Desktop foot", local(0, .06, -height / 2 - 1.0), (2.35, 1.21, .18), metal, .08, angle)
        block("Desktop foot trim", local(0, .06, -height / 2 - .92), (2.21, 1.08, .027), highlight, .025, angle)

    return width, height, [
        local(-width / 2, -.128, height / 2),
        local(width / 2, -.128, height / 2),
        local(-width / 2, -.128, -height / 2),
    ]


def screen_coordinates(scene, camera, screen):
    width, height, corners = screen
    projected = [world_to_camera_view(scene, camera, corner) for corner in corners]
    origin, right, bottom = [Vector((p.x * WIDTH, (1 - p.y) * HEIGHT)) for p in projected]
    width *= WIDTH / ORTHO_WIDTH
    height *= WIDTH / ORTHO_WIDTH
    horizontal = (right - origin) / width
    vertical = (bottom - origin) / height
    return {
        "x": round(origin.x, 5),
        "y": round(origin.y, 5),
        "width": round(width, 5),
        "height": round(height, 5),
        "matrix": [round(value, 7) for value in (*horizontal, *vertical)],
    }


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    navy = material("Anodized slate", (.028, .044, .077), .73, .34)
    edge = material("Dark blue alloy", (.047, .072, .116), .7, .27)
    teal = material("Oxidized teal alloy", (.041, .238, .244), .72, .27)
    teal_trim = material("Satin cyan trim", (.093, .47, .45), .62, .22)
    violet = material("Violet anodized aluminum", (.17, .12, .34), .73, .24)
    violet_trim = material("Lilac trim", (.32, .22, .62), .63, .24)
    black = material("Dark blank glass", (.005, .008, .014), .18, .29)
    brass = material("Amber plated alloy", (.40, .16, .048), .72, .28)
    gold = material("Gold contact", (.81, .42, .11), .66, .28)
    amber = material("Amber emitter", (1, .38, .07), .16, .31, 3.5)
    cyan = material("Cyan emitter", (.13, .82, .69), .12, .29, 2.3)
    purple = material("Purple emitter", (.49, .26, 1), .12, .29, 2.3)
    floor = material("Matte charcoal", (.018, .026, .043), .18, .57)

    block("Studio floor", (0, 0, -.53), (200, 200, .15), floor, 0)
    block("Main plinth side", (0, -.23, -.22), (12.4, 5.8, .41), navy, .24)
    block("Main plinth top", (0, -.23, -.02), (12.4, 5.8, .18), edge, .09)
    for side in (-1, 1):
        for index in range(13):
            x = side * (2.06 + index * .268)
            block("Board contacts", (x, -2.78, .079), (.134, .21, .025), navy, .017)

    screens = {
        "cli": device("CLI", (-3.08, .26, 2.05), 4.95, 1720 / 998, radians(9), teal, teal_trim, black, True),
        "desktop": device("Desktop", (3.08, .52, 2.74), 4.93, 2560 / 1600, radians(-9), violet, violet_trim, black, False),
    }
    for side, finish in ((-1, cyan), (1, purple)):
        jack_depth = -.87 if side < 0 else -.075
        points = [(side * 3.06, jack_depth, .09), (side * 3.06, -1.22, .09),
                  (side * 2.79, -1.48, .09), (side * 2.01, -1.48, .09),
                  (side * 1.55, -1.9, .09), (side * .97, -1.9, .09)]
        conductor("Illuminated data route", points, finish, .023)
        conductor("Secondary trace", [(x + side * .16, y - .14, z) for x, y, z in points], finish, .009)

    block("Engine socket", (0, -1.89, .18), (2.2, 1.56, .23), brass, .1)
    block("Illuminated engine seam", (0, -1.89, .317), (1.95, 1.39, .08), amber, .034)
    block("Engine heat spreader", (0, -1.89, .43), (1.75, 1.24, .215), brass, .086)
    block("Engine ceramic face", (0, -1.89, .55), (1.47, 1.02, .055), black, .028)
    for side in (-1, 1):
        for idx in range(8):
            block("Engine pins", (side * 1.06, -2.42 + idx * .155, .245), (.34, .065, .05), gold, .015)
    for offset, finish in ((0, amber), (.095, gold), (-.095, gold)):
        conductor("Etched processor symbol", [
            (-.44 + offset, -1.89, .584), (-.21 + offset, -1.67, .584),
            (offset, -1.89, .584), (.23 + offset, -2.11, .584), (.44 + offset, -1.89, .584)
        ], finish, .018)

    scene.world = bpy.data.worlds.new("Studio world")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs["Color"].default_value = (.11, .15, .23, 1)
    scene.world.node_tree.nodes.get("Background").inputs["Strength"].default_value = .34
    light("Softbox", (0, -6, 8), (0, 0, .5), 1450, (.76, .88, 1), 7)
    light("Teal strip", (-6, .9, 4.1), (-2, 0, 1), 710, (.27, 1, .89), 5)
    light("Violet strip", (6, .1, 4.5), (2, 0, 1), 810, (.65, .49, 1), 5)
    light("Crown strip", (0, 5, 7), (0, 0, 1), 1210, (.58, .69, 1), 5)
    light("Warm bounced key", (0, -2.7, 2.6), (0, -1.85, 0), 42, (1, .51, .21), 2)

    bpy.ops.object.camera_add(location=(0, -14, 8.2))
    camera = bpy.context.object
    camera.rotation_euler = (Vector((0, -.25, 1.55)) - camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = ORTHO_WIDTH
    scene.camera = camera
    scene.render.resolution_percentage = 100
    scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 91
    scene.render.filepath = str(IMAGE)
    scene.view_settings.view_transform = "AgX"
    bpy.context.view_layer.update()

    DATA.write_text(json.dumps({
        "width": WIDTH,
        "height": HEIGHT,
        "screens": {name: screen_coordinates(scene, camera, screen) for name, screen in screens.items()},
    }, indent=2) + "\n")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
