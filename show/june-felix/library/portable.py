"""Portable provenance and browser state for the two small asset libraries."""

import bpy


def portable(name):
    """The local copy is the source of its own reusable data.

    An append can leave a weak reference to the old apartment on a mesh,
    even after its pivot, rest shape or drivers change. Rebase those IDs
    before sharing to avoid reusing a different copy of the same part.
    """
    def set_path(owner,field,path):
        # Blender writes fixed-length fields to disk. Overwrite the tail
        # when shortening an absolute path to avoid stale folder names.
        old=getattr(owner,field)
        padding=b' ' if isinstance(old,bytes) else ' '
        n=len(old if isinstance(old,bytes) else old.encode())
        setattr(owner,field,padding*n)
        setattr(owner,field,path)

    # Blender retains an empty source Library during the append session.
    # Remove only the empty shell. Linked dependencies must fail the check.
    for library in list(bpy.data.libraries):
        if not library.users_id:
            bpy.data.libraries.remove(library)
    for block in bpy.data.user_map():
        weak=block.library_weak_reference
        if weak:
            set_path(weak,'filepath','//'+name)
            weak.id_name=weak.id_name[:2]+block.name
    for im in bpy.data.images:
        if im.packed_file:
            artwork='//artwork/'+im.name+'.png'
            set_path(im,'filepath_raw',artwork)
            for packed in im.packed_files:
                set_path(packed,'filepath',artwork)
    for screen in bpy.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type=='FILE_BROWSER' and space.params:
                    set_path(space.params,'directory',b'//')
    for scene in bpy.data.scenes:
        if not scene.render.filepath.startswith('//'):
            raise ValueError('Expected a relative output path')
    check_paths()


def check_paths():
    unexpected=[p for p in bpy.utils.blend_paths(absolute=False,packed=True) if p and not p.startswith('//')]
    if unexpected:
        raise ValueError('External paths remain in the asset library')


def restore_output(scene,value):
    """Clear the longer filename of the temporary render."""
    scene.render.filepath=' '*len(scene.render.filepath.encode())
    scene.render.filepath=value
