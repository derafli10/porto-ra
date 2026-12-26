"""Checks workspace_wip.blend against the site's rules and applies rotation and scale.

Blender 5.3. Open this file in the Scripting workspace and press Run Script. The report
goes to the System Console (Window > Toggle System Console on Windows).

Only step 3 changes anything, only outside REFERENCE, and one Ctrl+Z undoes it. The file
is never saved for you. Running it again on a clean file changes nothing.
"""

import math
from collections import Counter, defaultdict
from contextlib import contextmanager

import bpy
import numpy as np
from mathutils import Matrix, Vector

APPLY_TRANSFORMS = True  # False reports only.

REFERENCE = "REFERENCE"
EXPORTABLE = ("STATIC_BAKED", "DYNAMIC_PBR", "SCREENS")

# From src/scene/contracts.ts.
MONITOR = "MONITOR_SCREEN"
OLED = "HEALTH_OLED_SCREEN"
REQUIRED = (MONITOR, OLED, "SERVER_RACK", "STM32_MONITOR")
LED_PREFIX = "SERVER_LED_"
# The site has its own window, so a file only needs one if it replaces that wall.
WINDOW = "BACK_WALL_WINDOW"
WINDOW_ZONE = "ZONE_SOUTH"

# The way each screen faces in src/scene/greybox, in Blender's axes.
FACING = {MONITOR: Vector((0, -1, 0)), OLED: Vector((-1, 0, 0))}

MAX_DRIFT = 0.02  # metres
MAX_RATIO = 0.03  # aspect ratio, and the site's own limit for width and height
MAX_BEND = 0.002  # metres a screen may be out of flat before the site refuses it
MIN_FACING = 0.995  # cosine, about 6 degrees
UV_SLACK = 0.01
TRIANGLE_BUDGET = 100_000
HEAVIEST = 10

CLEAN = 1e-5
MOVED = 1e-4  # metres
RENDERABLE = {"MESH", "CURVE", "SURFACE", "FONT", "META"}
SCALE_SENSITIVE = {"ARRAY", "BEVEL", "DISPLACE", "REMESH", "SCREW", "SKIN", "SOLIDIFY", "WELD", "WIREFRAME", "NODES"}


class Report:
    def __init__(self):
        self.notes = []
        self.counts = Counter()

    def title(self, text):
        print(f"\n{text}\n{'-' * len(text)}")

    def line(self, level, text):
        self.counts[level] += 1
        if level in ("FAIL", "WARN"):
            self.notes.append((level, text))
        print(f"  {level:<4}  {text}")

    def info(self, text):
        print(f"        {text}")

    def listed(self, level, text, names):
        """One line for many objects, so a big kitbash does not flood the console."""
        shown = ", ".join(names[:6])
        more = f" and {len(names) - 6} more" if len(names) > 6 else ""
        self.line(level, f"{text}: {shown}{more}")


# Collections and names


def exportable_objects():
    """Every object in the export collections, nested ones included, with its collection."""
    found = {}
    for name in EXPORTABLE:
        collection = bpy.data.collections.get(name)
        for obj in collection.all_objects if collection else ():
            found.setdefault(obj, name)
    return found


def reference_objects():
    collection = bpy.data.collections.get(REFERENCE)
    return set(collection.all_objects) if collection else set()


@contextmanager
def switched_on(objects):
    """
    Turns on everything disabled with the monitor icon, then puts it back. For a disabled
    object Blender ignores modifiers and reports an out-of-date position.
    """
    collections = [bpy.data.collections.get(name) for name in (REFERENCE, *EXPORTABLE)]
    tree = {c for top in collections if top for c in (top, *top.children_recursive)}
    disabled = [item for item in (*tree, *objects) if item.hide_viewport and not item.library]
    for item in disabled:
        item.hide_viewport = False
    bpy.context.view_layer.update()
    try:
        yield
    finally:
        for item in disabled:
            item.hide_viewport = True
        bpy.context.view_layer.update()


def copies_of(name, objects):
    """Objects called MONITOR_SCREEN.001 and so on: the right part under the wrong name."""
    return sorted(o.name for o in objects if o.name.startswith(f"{name}.") and o.name[len(name) + 1:].isdigit())


def check_collections(report, exported, reference):
    report.title("Collections")
    for name in (REFERENCE, *EXPORTABLE):
        collection = bpy.data.collections.get(name)
        if collection:
            report.line("PASS", f"{name} ({len(collection.all_objects)} objects)")
        else:
            report.line("FAIL", f"{name} does not exist")
    both = sorted(obj.name for obj in exported if obj in reference)
    if both:
        report.listed("WARN", f"In {REFERENCE} and an export collection, so left untouched", both)


def check_names(report, exported):
    report.title("1. Mesh names")
    by_name = {obj.name: obj for obj in exported}

    def check(name, mesh_only):
        obj = by_name.get(name)
        if obj is None:
            hint = ""
            copies = copies_of(name, exported)
            if copies:
                holder = bpy.data.objects.get(name)
                hint = f", but {copies[0]} is there. Rename it"
                if holder:
                    hint += f" after renaming the {name} that holds the name outside the export collections"
            report.line("FAIL", f"{name} is missing{hint}")
        elif mesh_only and obj.type != "MESH":
            report.line("FAIL", f"{name} is a {obj.type.lower()}, it must be a mesh")
        elif mesh_only and len({p.material_index for p in obj.data.polygons}) > 1:
            report.line("FAIL", f"{name} must use one material")
        else:
            report.line("PASS", f"{name} in {exported[obj]}")

    for name in REQUIRED:
        check(name, mesh_only=name in FACING)

    leds = sorted(obj.name for obj in exported if obj.name.startswith(LED_PREFIX) and obj.type == "MESH")
    if leds:
        report.line("PASS", f"{LED_PREFIX}* ({len(leds)} found, first is {leds[0]})")
    else:
        report.line("FAIL", f"{LED_PREFIX}* is missing, at least one mesh such as {LED_PREFIX}01 is needed")

    if WINDOW in by_name or WINDOW_ZONE in by_name:
        check(WINDOW, mesh_only=True)
    else:
        report.line("WARN", f"{WINDOW} is not here. Fine unless you replace {WINDOW_ZONE}: the site keeps its own")


# Geometry in world space


def world_matrix(obj, evaluated):
    if evaluated.is_evaluated:
        return evaluated.matrix_world
    # In an excluded collection Blender never works this out, so follow the parents by hand.
    matrix = obj.matrix_basis.copy()
    while obj.parent:
        matrix = obj.parent.matrix_basis @ obj.matrix_parent_inverse @ matrix
        obj = obj.parent
    return matrix


def world_triangles(obj, depsgraph):
    """Corner positions (n, 3, 3) and the normal of the side that gets drawn, modifiers included."""
    evaluated = obj.evaluated_get(depsgraph)
    mesh = evaluated.to_mesh()
    try:
        mesh.calc_loop_triangles()
        points = np.empty(len(mesh.vertices) * 3)
        mesh.vertices.foreach_get("co", points)
        index = np.empty(len(mesh.loop_triangles) * 3, dtype=np.int64)
        mesh.loop_triangles.foreach_get("vertices", index)
    finally:
        evaluated.to_mesh_clear()
    matrix = np.array(world_matrix(obj, evaluated))
    points = points.reshape(-1, 3) @ matrix[:3, :3].T + matrix[:3, 3]
    corners = points[index].reshape(-1, 3, 3)
    normals = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
    # A mirrored object is drawn with its winding reversed.
    if np.linalg.det(matrix[:3, :3]) < 0:
        normals = -normals
    return corners, normals


def world_box(corners):
    points = corners.reshape(-1, 3)
    low, high = points.min(axis=0), points.max(axis=0)
    return (low + high) / 2, high - low


def width_height(size):
    """A screen stands upright, so its width is the box's footprint, whichever way it is turned."""
    return math.hypot(size[0], size[1]), size[2]


def front(normals):
    """Average direction of the drawn side, and how much of the surface agrees with it."""
    total = normals.sum(axis=0)
    length = np.linalg.norm(total)
    areas = np.linalg.norm(normals, axis=1)
    if length < 1e-12 or areas.sum() < 1e-12:
        return None, 0.0
    direction = total / length
    return Vector(direction), float(areas[normals @ direction > 0].sum() / areas.sum())


def metres(vector):
    return "(" + ", ".join(f"{value:.3f}" for value in vector) + ")"


def reference_for(name, reference):
    """The object in REFERENCE that stands for `name`: the same name, a copy, or a tagged one."""
    names = {obj.name: obj for obj in reference if obj.type == "MESH"}
    if name in names:
        return names[name]
    matches = [n for n in names if name in n.upper()]
    return names[min(matches, key=lambda n: (len(n), n))] if matches else None


def audit_alignment(report, screens, reference, depsgraph):
    report.title(f"2. Screens against {REFERENCE}")
    for name, obj in screens.items():
        if obj is None:
            report.line("FAIL", f"{name} is not there to measure")
            continue
        corners, normals = world_triangles(obj, depsgraph)
        if len(corners) == 0:
            report.line("FAIL", f"{name} has no faces")
            continue
        center, size = world_box(corners)
        width, height = width_height(size)
        ratio = width / height if height > 0 else math.inf
        report.info(f"{name}: {width * 100:.2f} x {height * 100:.2f} cm, ratio {ratio:.3f}, centre {metres(center)}")

        guide = reference_for(name, reference)
        if guide is None:
            report.line("WARN", f"{name} has no matching mesh in {REFERENCE}, so it was not compared")
            continue
        guide_corners, guide_normals = world_triangles(guide, depsgraph)
        if len(guide_corners) == 0:
            report.line("WARN", f"{guide.name} in {REFERENCE} has no faces, so {name} was not compared")
            continue
        guide_center, guide_size = world_box(guide_corners)
        guide_width, guide_height = width_height(guide_size)
        report.info(
            f"{guide.name} ({REFERENCE}): {guide_width * 100:.2f} x {guide_height * 100:.2f} cm, "
            f"ratio {guide_width / max(guide_height, 1e-9):.3f}, centre {metres(guide_center)}"
        )

        problems = []
        drift = float(np.linalg.norm(center - guide_center))
        if drift > MAX_DRIFT:
            problems.append(f"centre is {drift * 100:.1f} cm off")
        guide_ratio = guide_width / max(guide_height, 1e-9)
        if abs(ratio / guide_ratio - 1) > MAX_RATIO:
            problems.append(f"aspect ratio differs by {abs(ratio / guide_ratio - 1) * 100:.1f}%")
        # An even resize keeps the ratio, and the site still refuses it.
        for side, found, wanted in (("width", width, guide_width), ("height", height, guide_height)):
            if abs(found / max(wanted, 1e-9) - 1) > MAX_RATIO:
                problems.append(f"{side} differs by {abs(found / max(wanted, 1e-9) - 1) * 100:.1f}%")
        if problems:
            report.line("WARN", f"{name}: {', '.join(problems)}")
        else:
            report.line("PASS", f"{name} matches, centre within {drift * 1000:.1f} mm")


# Applying rotation and scale


def is_clean(matrix):
    """No rotation, scale or shear left, only a position."""
    identity = Matrix.Identity(3)
    return all(abs(matrix[i][j] - identity[i][j]) < CLEAN for i in range(3) for j in range(3))


def without_shear(matrix):
    return Matrix.LocRotScale(*matrix.decompose())


def is_sheared(matrix):
    plain = without_shear(matrix)
    size = max(1e-9, max(abs(matrix[i][j]) for i in range(3) for j in range(3)))
    return any(abs(plain[i][j] - matrix[i][j]) > CLEAN * size for i in range(3) for j in range(3))


def depth(obj):
    count = 0
    while obj.parent:
        obj, count = obj.parent, count + 1
    return count


def can_edit(obj, view_layer):
    """Why this object has to be skipped, or None."""
    data = obj.data
    if obj.library or data.library:
        return "linked from another file"
    if getattr(obj, "override_library", None) or getattr(data, "override_library", None):
        return "a library override"
    if obj.name not in view_layer.objects:
        return "its collection is unticked in the Outliner"
    if abs(obj.matrix_world.to_3x3().determinant()) < 1e-18:
        return "scaled to zero on some axis"
    return None


def own_mesh(obj):
    """Gives `obj` a mesh nobody else uses. Returns how many shared it, or 0."""
    data = obj.data
    others = data.users - int(data.use_fake_user)
    if others <= 1:
        return 0
    obj.data = data.copy()
    return others


def largest_face(mesh):
    return max(mesh.polygons, key=lambda p: p.area).index if len(mesh.polygons) else None


def drawn_normal(obj, face):
    """World normal of one face as it is drawn."""
    linear = obj.matrix_world.to_3x3()
    return (linear.inverted().transposed() @ obj.data.polygons[face].normal).normalized()


def apply_to(obj, view_layer):
    override = {
        "object": obj, "active_object": obj,
        "selected_objects": [obj], "selected_editable_objects": [obj],
    }
    with bpy.context.temp_override(**override):
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    view_layer.update()


def absorb_shear(child, parent):
    """
    Applying a parent makes Blender rewrite its children as plain location, rotation and
    scale, which cannot hold shear. This moves the shear into the mesh first, and keeps the
    child's own children where they are.
    """
    world = child.matrix_world.copy()
    plain = without_shear(world)
    child.data.transform(plain.inverted() @ world, shape_keys=True)
    child.matrix_parent_inverse = parent.matrix_world.inverted()
    child.matrix_basis = plain
    for grandchild in child.children:
        grandchild.matrix_parent_inverse = plain.inverted() @ world @ grandchild.matrix_parent_inverse


def undo_step(message):
    if bpy.ops.ed.undo_push.poll():
        bpy.ops.ed.undo_push(message=message)


def snapshot(objects, depsgraph):
    """World box and triangle count of each mesh, to prove afterwards that nothing moved."""
    shapes = {}
    for obj in objects:
        corners, _ = world_triangles(obj, depsgraph)
        shapes[obj] = (*world_box(corners), len(corners)) if len(corners) else None
    return shapes


def apply_transforms(report, exported, reference):
    report.title("3. Apply rotation and scale")
    view_layer = bpy.context.view_layer
    meshes = sorted((o for o in exported if o.type == "MESH"), key=lambda o: (depth(o), o.name))
    waiting = [o.name for o in meshes if not is_clean(o.matrix_basis)]
    if not APPLY_TRANSFORMS:
        if waiting:
            report.listed("WARN", f"{len(waiting)} still have rotation or scale (APPLY_TRANSFORMS is off)", waiting)
        else:
            report.line("PASS", "Every mesh is already clean")
        return False

    if bpy.context.mode != "OBJECT":
        active = view_layer.objects.active
        with bpy.context.temp_override(object=active, active_object=active):
            bpy.ops.object.mode_set(mode="OBJECT")

    if waiting:
        undo_step("Before model audit")
    depsgraph = bpy.context.evaluated_depsgraph_get()
    before = snapshot(meshes, depsgraph)
    reference_before = {o: (o.matrix_world.copy(), o.matrix_basis.copy(), o.data) for o in reference}
    skipped = defaultdict(list)
    applied, unshared, flipped, resized = [], [], [], []

    # Parents first: applying one hands its rotation and scale down to its children.
    for obj in meshes:
        if is_clean(obj.matrix_basis):
            continue
        reason = "also in REFERENCE" if obj in reference else can_edit(obj, view_layer)
        children = obj.children
        sheared = [child for child in children if is_sheared(child.matrix_world)]
        affected = [*children, *(grandchild for child in sheared for grandchild in child.children)]
        if reason is None and any(child in reference for child in affected):
            reason = "parent of a REFERENCE object"
        if reason is None:
            for child in sheared:
                if child.type != "MESH" or child not in exported or can_edit(child, view_layer):
                    reason = f"its child {child.name} is skewed and cannot be corrected"
        if reason:
            skipped[reason].append(obj.name)
            continue

        for child in sheared:
            sharing = own_mesh(child)
            if sharing:
                unshared.append(child.name)
            absorb_shear(child, obj)
        if own_mesh(obj):
            unshared.append(obj.name)
        view_layer.update()

        face = largest_face(obj.data)
        normal = drawn_normal(obj, face) if face is not None else None
        scaled = any(abs(value - 1) > 1e-3 for value in obj.matrix_basis.to_scale())
        try:
            apply_to(obj, view_layer)
        except RuntimeError as error:
            skipped[f"Blender refused: {str(error).strip().splitlines()[-1]}"].append(obj.name)
            continue
        if not is_clean(obj.matrix_basis):
            skipped["Blender left some rotation or scale"].append(obj.name)
            continue
        applied.append(obj.name)
        # Applying a mirrored scale can leave the mesh inside out, which the site would not draw.
        if normal is not None and drawn_normal(obj, face).dot(normal) < 0:
            obj.data.flip_normals()
            flipped.append(obj.name)
        if scaled and any(m.type in SCALE_SENSITIVE and m.show_viewport for m in obj.modifiers):
            resized.append(obj.name)

    view_layer.update()
    if applied:
        report.line("PASS", f"Applied to {len(applied)} of {len(meshes)} meshes, the rest needed nothing or are listed below")
    elif not skipped:
        report.line("PASS", f"All {len(meshes)} meshes were already clean, nothing changed")
    if unshared:
        report.info(f"Given their own mesh first ({len(unshared)}): {', '.join(unshared[:6])}{' ...' if len(unshared) > 6 else ''}")
    if flipped:
        report.info(f"Mirrored, normals turned back outwards ({len(flipped)}): {', '.join(flipped[:6])}{' ...' if len(flipped) > 6 else ''}")
    for reason, names in skipped.items():
        report.listed("WARN", f"Skipped, {reason}", names)
    if resized:
        report.listed("WARN", "Scale changed under a size-based modifier, check how these look", resized)

    # What the file will export, once every parent is counted.
    leftovers = [o.name for o in meshes if o.parent and is_clean(o.matrix_basis) and not is_clean(o.matrix_world)]
    if leftovers:
        report.listed("WARN", "Clean themselves, but an empty or skipped parent still scales or turns them", leftovers)
    skewed = [o.name for o in meshes if o.parent and is_sheared(o.parent.matrix_world.inverted_safe() @ o.matrix_world)]
    if skewed:
        report.listed("WARN", "Skewed by an unevenly scaled parent, glTF cannot store that", skewed)

    depsgraph = bpy.context.evaluated_depsgraph_get()
    after = snapshot(meshes, depsgraph)
    moved = []
    for obj, shape in before.items():
        now = after[obj]
        if (shape is None) != (now is None):
            moved.append(obj.name)
        elif shape is not None:
            slack = max(MOVED, float(shape[1].max()) * 1e-4)
            if np.abs(shape[0] - now[0]).max() > slack or np.abs(shape[1] - now[1]).max() > slack:
                moved.append(obj.name)
    if moved:
        report.listed("FAIL", "Changed size or place, press Ctrl+Z and look at these", moved)
    elif applied:
        report.line("PASS", "Nothing moved or changed size")

    touched = [
        o.name for o, (world, basis, data) in reference_before.items()
        if o.data is not data or o.matrix_basis != basis
        or any(abs(o.matrix_world[i][j] - world[i][j]) > CLEAN for i in range(4) for j in range(4))
    ]
    if touched:
        report.listed("FAIL", f"{REFERENCE} objects changed, press Ctrl+Z", touched)
    else:
        report.line("PASS", f"{REFERENCE} is untouched")
    return bool(applied)


# Triangles


def count_triangles(obj):
    try:
        mesh = obj.to_mesh()
    except RuntimeError:
        return 0
    if mesh is None:
        return 0
    try:
        mesh.calc_loop_triangles()
        return len(mesh.loop_triangles)
    finally:
        obj.to_mesh_clear()


def audit_triangles(report, exported, depsgraph):
    report.title("4. Triangles, modifiers included")
    totals = Counter()
    uncounted = []
    for obj in exported:
        if obj.type in RENDERABLE:
            evaluated = obj.evaluated_get(depsgraph)
            totals[obj] += count_triangles(evaluated)
            if not evaluated.is_evaluated and len(obj.modifiers):
                uncounted.append(obj.name)
    # Copies made by collection instances, geometry nodes and particles.
    cache = {}
    for instance in depsgraph.object_instances:
        if not instance.is_instance or instance.object.type not in RENDERABLE:
            continue
        owner = instance.parent.original if instance.parent else None
        if owner not in exported:
            continue
        key = (instance.object.original, instance.object.data.name if instance.object.data else "")
        if key not in cache:
            cache[key] = count_triangles(instance.object)
        totals[owner] += cache[key]

    by_collection = Counter()
    for obj, count in totals.items():
        by_collection[exported[obj]] += count
    total = sum(totals.values())
    for name in EXPORTABLE:
        report.info(f"{name:<14} {by_collection[name]:>10,}")
    text = f"Total {total:,} of {TRIANGLE_BUDGET:,}"
    if total > TRIANGLE_BUDGET:
        report.line("WARN", f"{text}, {total - TRIANGLE_BUDGET:,} too many")
    else:
        report.line("PASS", text)
    if uncounted:
        report.listed("WARN", "Collection unticked in the Outliner, so counted without modifiers", uncounted)

    heaviest = [(obj, count) for obj, count in totals.most_common(HEAVIEST) if count]
    if heaviest:
        report.info(f"Heaviest {len(heaviest)}:")
        width = min(40, max(len(obj.name) for obj, _ in heaviest))
        for rank, (obj, count) in enumerate(heaviest, 1):
            reduced = ", has Decimate" if any(m.type == "DECIMATE" for m in obj.modifiers) else ""
            report.info(f"{rank:>3}. {obj.name:<{width}} {count:>10,}  {count / total * 100:4.1f}%  {exported[obj]}{reduced}")


# Screen UVs and normals


def axis_name(direction):
    """Nearest axis in Blender and on the site, where Y is up."""
    index = max(range(3), key=lambda i: abs(direction[i]))
    sign = "+" if direction[index] > 0 else "-"
    site = {"X": sign + "X", "Y": ("-" if sign == "+" else "+") + "Z", "Z": sign + "Y"}["XYZ"[index]]
    angle = math.degrees(math.acos(min(1.0, abs(direction[index]))))
    tilt = f", {angle:.1f} degrees off that axis" if angle > 0.5 else ""
    return f"{sign}{'XYZ'[index]} in Blender, {site} on the site{tilt}"


def read_uv(obj, depsgraph):
    """World position and UV of every corner, or None without a UV map."""
    evaluated = obj.evaluated_get(depsgraph)
    mesh = evaluated.to_mesh()
    try:
        layer = next((uv for uv in mesh.uv_layers if uv.active_render), None) or mesh.uv_layers.active
        if layer is None or len(mesh.loops) == 0:
            return None
        uv = np.empty(len(mesh.loops) * 2)
        layer.uv.foreach_get("vector", uv)
        points = np.empty(len(mesh.vertices) * 3)
        mesh.vertices.foreach_get("co", points)
        index = np.empty(len(mesh.loops), dtype=np.int64)
        mesh.loops.foreach_get("vertex_index", index)
        name = layer.name
    finally:
        evaluated.to_mesh_clear()
    matrix = np.array(world_matrix(obj, evaluated))
    points = points.reshape(-1, 3) @ matrix[:3, :3].T + matrix[:3, 3]
    return points[index], uv.reshape(-1, 2), name


def uv_problems(points, uv, normal, size):
    """What is wrong with the picture for someone standing in front of the screen."""
    problems = []
    low, high = uv.min(axis=0), uv.max(axis=0)
    if np.abs(low).max() > UV_SLACK or np.abs(high - 1).max() > UV_SLACK:
        problems.append(f"covers U {low[0]:.2f} to {high[0]:.2f}, V {low[1]:.2f} to {high[1]:.2f} instead of 0 to 1")

    up = Vector((0, 0, 1)) - normal * normal.z
    if up.length < 0.1:
        return [*problems, "lies flat, so it has no upright direction to check"]
    up.normalize()
    right = up.cross(normal)
    seen = np.stack([points @ np.array(right), points @ np.array(up)], axis=1)
    # Position as a linear function of UV: the columns are where U and V point.
    table = np.column_stack([uv, np.ones(len(uv))])
    fit, _, rank, _ = np.linalg.lstsq(table, seen, rcond=None)
    if rank < 3:
        return [*problems, "is collapsed to a line or a point"]
    along_u, along_v = fit[0], fit[1]
    if np.abs(table @ fit - seen).max() > max(size) * 0.02:
        problems.append("is stretched or cut into pieces")

    mirrored = along_u[0] * along_v[1] - along_u[1] * along_v[0] < 0
    if mirrored:
        along_u = -along_u
    # For a mirrored map this is the turn left after mirroring it back left to right.
    turned = round(math.degrees(math.atan2(along_u[1], along_u[0])) / 90) % 4 * 90
    if mirrored and turned == 180:
        problems.append("is flipped upside down (mirrored top to bottom)")
    elif mirrored:
        problems.append("is mirrored left to right" + (f" and turned {turned} degrees" if turned else ""))
    elif turned == 180:
        problems.append("is upside down (turned 180 degrees)")
    elif turned:
        problems.append(f"is turned 90 degrees {'counterclockwise' if turned == 90 else 'clockwise'}")
    return problems


def audit_screens(report, screens, depsgraph):
    report.title("5. Screen UVs and normals")
    for name, obj in screens.items():
        if obj is None:
            report.line("FAIL", f"{name} is not there to check")
            continue
        corners, normals = world_triangles(obj, depsgraph)
        normal, agreement = front(normals) if len(normals) else (None, 0.0)
        if normal is None:
            report.line("FAIL", f"{name}: its faces cancel out, so it has no front. It should be a single flat plane")
            continue

        report.info(f"{name} faces {axis_name(normal)}")
        if agreement < 0.999:
            report.line("FAIL", f"{name}: {(1 - agreement) * 100:.0f}% of the surface faces backwards. Recalculate its normals")
        elif normal.dot(FACING[name]) < -MIN_FACING:
            report.line("FAIL", f"{name} faces away from the camera and would be invisible. Flip its normals")
        elif normal.dot(FACING[name]) < MIN_FACING:
            report.line("FAIL", f"{name} should face {axis_name(FACING[name])}")
        else:
            report.line("PASS", f"{name} normals face the camera")

        bend = np.abs((corners.reshape(-1, 3) - corners.reshape(-1, 3).mean(axis=0)) @ np.array(normal)).max()
        if bend > MAX_BEND:
            report.line("FAIL", f"{name} is not flat, {bend * 1000:.1f} mm out. The site refuses it")

        mapped = read_uv(obj, depsgraph)
        if mapped is None:
            report.line("FAIL", f"{name} has no UV map")
            continue
        points, uv, layer = mapped
        problems = uv_problems(points, uv, normal, world_box(corners)[1])
        if problems:
            report.line("FAIL", f"{name} UV map \"{layer}\" {'; '.join(problems)}")
        else:
            report.line("PASS", f"{name} UV map \"{layer}\" fills 0 to 1, upright and not mirrored")


def summary(report):
    failures, warnings = report.counts["FAIL"], report.counts["WARN"]
    verdict = "NOT READY" if failures else "READY, WITH WARNINGS" if warnings else "READY TO EXPORT"
    bar = "=" * 72
    print(f"\n{bar}\n  {verdict}: {report.counts['PASS']} passed, {warnings} warnings, {failures} failed")
    for level in ("FAIL", "WARN"):
        for noted, text in report.notes:
            if noted == level:
                print(f"  {level}  {text}")
    if APPLY_TRANSFORMS:
        print("  The file has not been saved.")
    print(f"{bar}\n", flush=True)


def main():
    bar = "=" * 72
    print(f"\n{bar}\n  MODEL AUDIT  {bpy.data.filepath or 'unsaved file'}  Blender {bpy.app.version_string}\n{bar}")
    if bpy.app.version < (5, 3, 0):
        print("  Written for Blender 5.3, this version is older and may behave differently.")
    report = Report()
    exported, reference = exportable_objects(), reference_objects()
    check_collections(report, exported, reference)
    if not exported:
        report.line("FAIL", "There is nothing to export, so the other checks were skipped")
        summary(report)
        return report

    screens = {
        name: next((o for o in exported if o.name == name and o.type == "MESH"), None) for name in FACING
    }
    check_names(report, exported)
    with switched_on({*exported, *reference}):
        audit_alignment(report, screens, reference, bpy.context.evaluated_depsgraph_get())
        applied = apply_transforms(report, exported, reference)
        depsgraph = bpy.context.evaluated_depsgraph_get()
        audit_triangles(report, exported, depsgraph)
        audit_screens(report, screens, depsgraph)
    if applied:
        undo_step("Model audit")
    summary(report)
    return report


if __name__ == "__main__":
    main()
