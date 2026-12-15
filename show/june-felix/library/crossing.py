"""Extend the street for lenses that look past the original camera marks.

The apartment stays at its film coordinates. Cut the distant tenements
at the same masonry joints as WalkUps.block, including their roofs and
chimney pots. All copies of a facade can be dressed on one master mesh.
"""
from math import cos, pi, sin

import bpy
import numpy as np
from mathutils import Euler, Vector

from props import points

# Starting and ending x at the face, depth of the face in the block.
# Keep the same order as WalkUps.build in curtain/neighbourhood.hpp.
BAYS=((-20.202,-8.280,2.988),(6.784,19.504,2.411),
      (-33.015,-20.211,2.684),(19.514,31.101,2.813),
      (-2.043,9.620,16.603),(9.702,24.600,16.819),
      (-23.960,-10.467,17.010),(-36.239,-24.036,16.375))
LEVEL=-9.600


def read(values,key,shape,dtype=np.float32):
    arr=np.empty((len(values),*shape),dtype)
    values.foreach_get(key,arr.ravel())
    return arr


def turn_materials(source):
    """Keep the stone and brick projections in the local plane of each wall.

    The shooting set is built at the world origin. Positions there are
    object coordinates, but the surface normal comes from world space.
    On a rotated terrace, both inputs must follow the same transform.
    """
    materials=[]
    for item in source.materials:
        if not item.node_tree or not any(node.type=='NEW_GEOMETRY' and
                node.outputs['True Normal'].is_linked for node in item.node_tree.nodes):
            materials.append(item)
            continue
        copy=item.copy()
        copy.name=item.name+' · Corner'
        tree=copy.node_tree
        for geom in [n for n in tree.nodes if n.type=='NEW_GEOMETRY']:
            normal=geom.outputs['True Normal']
            if normal.is_linked:
                ends=[link.to_socket for link in normal.links]
                local=tree.nodes.new('ShaderNodeVectorTransform')
                local.vector_type='NORMAL'
                local.convert_from='WORLD'
                local.convert_to='OBJECT'
                local.name=local.label='Normal in wall coordinates'
                local.location=geom.location+Vector((208.,-260.))
                tree.links.new(normal,local.inputs[0])
                for pin in ends:
                    tree.links.new(local.outputs[0],pin)
        materials.append(copy)
    return materials


def facades():
    source=bpy.data.objects['Walk-ups'].data
    p=points(source)
    # Every house starts with its four walls, one box. Find the two
    # pavement corners and verify that no polygon straddles the cut.
    bounds=[]
    for x0,x1,y in BAYS:
        edge=(np.minimum(abs(p[:,0]-x0),abs(p[:,0]-x1))<1e-5)
        corners=np.flatnonzero(edge&(abs(p[:,1]-y)<1e-5)&(abs(p[:,2]-LEVEL)<1e-5))
        if len(corners)!=6:
            raise ValueError('Check the footprint at '+str(x0))
        bounds.append(int(corners[0])-1)
    bounds.append(len(p))
    faces=read(source.loops,'vertex_index',(),np.int32).reshape(-1,4)
    material=read(source.polygons,'material_index',(),np.int32)
    if len(faces)!=len(source.polygons) or min(np.diff(bounds))<1:
        raise ValueError('Unexpected topology along the pavement')
    slots=turn_materials(source)
    candle=read(source.attributes['Curtain light'].data,'value',())
    attrs=read(source.attributes['Pattern'].data,'vector',(3,))
    tints=read(source.color_attributes['Pigment'].data,'color',(4,))
    normals=read(source.corner_normals,'vector',(3,)).reshape(-1,4,3)
    def extract(i,label,colour):
        a,b=bounds[i:i+2]
        inside=(faces>=a)&(faces<b)
        if not (inside.all(axis=1)==inside.any(axis=1)).all():
            raise ValueError('Unfinished corner at '+label)
        sel=inside[:,0]
        q=faces[sel]-a
        m=bpy.data.meshes.new(label)
        m.vertices.add(b-a)
        m.vertices.foreach_set('co',p[a:b].ravel())
        m.loops.add(q.size)
        m.loops.foreach_set('vertex_index',q.ravel())
        m.polygons.add(len(q))
        m.polygons.foreach_set('loop_start',np.arange(0,q.size,4,dtype=np.int32))
        m.polygons.foreach_set('use_smooth',np.ones(len(q),bool))
        m.update(calc_edges=True)
        if m.validate() or len(m.polygons)!=len(q):
            raise ValueError('Invalid house at '+label)
        m.normals_split_custom_set(normals[sel].reshape(-1,3).tolist())
        shades=tints[a:b].copy()
        shades[:,:3]*=colour
        m.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT').data.foreach_set('color',shades.ravel())
        m.color_attributes.active_color_index=m.color_attributes.render_color_index=0
        m.attributes.new('Pattern','FLOAT_VECTOR','POINT').data.foreach_set('vector',attrs[a:b].ravel())
        m.uv_layers.new(name='Artwork').data.foreach_set('uv',attrs[a:b][q,:2].ravel())
        m.attributes.new('Curtain light','FLOAT','POINT').data.foreach_set('value',candle[a:b].copy())
        for slot in slots:
            m.materials.append(slot)
        m.polygons.foreach_set('material_index',material[sel].ravel())
        m.update()
        return m
    return {i:extract(i,label,colour) for i,label,colour in [
        (2,'Claret',(.97,.79,.72)),(3,'Blue slate',(.87,1.07,1.18)),
        (5,'Mews',(1.18,1.,.89)),(7,'Pottery',(.94,.93,1.04))]}


def garden(seed):
    """Three colourways of pelargoniums with ivy spilling over the box."""
    verts,faces,dye,uv=[],[],[],[]
    rng=np.random.default_rng(672+seed)
    up=Vector((0,0,1))
    def across(angle):
        return Vector((cos(angle),sin(angle),0.))
    def add(at,paint,u,v):
        verts.append(tuple(at))
        dye.extend((*paint,1.))
        uv.extend((u,v,0.))
    def blade(at,direction,wing,bend,colour):
        start=len(verts)
        add(at,colour,0.,0.)
        for t,rad in ((.37,.82),(.71,1.)):
            centre=at+direction*t+bend*(4.*t*(1.-t))
            for u in (-1.,0.,1.):
                add(centre+rad*u*wing-bend*(.19*abs(u)),colour,u,t)
        add(at+direction,colour,0.,1.)
        for face in ((0,1,2),(0,2,3),(1,4,5,2),(2,5,6,3),(4,7,5),(5,7,6)):
            faces.append(tuple(start+j for j in face))
    def stem(at,tip):
        start=len(verts)
        for z,end in enumerate((at,tip)):
            for k in range(3):
                add(end+.006*across(k*2.*pi/3.),(.02,.077,.018),.5,z)
        for i in range(3):
            j=(i+1)%3
            faces.append((start+i,start+j,start+j+3,start+i+3))
    for i in range(29):
        angle=2*pi*rng.random()
        root=Vector((rng.uniform(-.095,.121),(i-14.)*.053,0.))
        rise=rng.uniform(.11,.254)
        limb=root+across(angle)*.094+up*rise
        if i%6==0:
            # Extend over the lip before turning down.
            knee=root+Vector((.233-root.x,.022,.08))
            stem(root,knee)
            root=knee
            limb=knee+Vector((.027,rng.uniform(-.119,.119),rng.uniform(-.381,-.186)))
        stem(root,limb)
        for k in range(9):
            a=angle+2.4*k
            tip=across(a)*rng.uniform(.077,.176)+up*rng.uniform(-.074,.06)
            green=rng.choice([[.017,.081,.016],[.041,.152,.038],[.143,.236,.041],[.056,.128,.026]])
            blade(root.lerp(limb,(k+1)/10.),tip,across(a+pi*.5)*.059,up*.046,green)
        if i%6 and i%3!=1:
            end=limb+up*rng.uniform(.024,.127)
            stem(limb,end)
            tone=np.array([(.94,.136,.039),(.926,.468,.071),(.902,.713,.59)][(seed+i%2)%3])
            for k in range(13):
                a=angle+2.4*k
                petal=across(a)*(.09-.004*k)+up*(.006*k-.027)
                blade(end,petal,across(a+pi*.5)*.033,up*.014,tone*rng.uniform(.52,1.03))
    mesh=bpy.data.meshes.new('Geraniums '+str(seed+1))
    mesh.from_pydata(verts,[],faces)
    shade=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    shade.data.foreach_set('color',np.asarray(dye,np.float32))
    pattern=mesh.attributes.new('Pattern','FLOAT_VECTOR','POINT')
    pattern.data.foreach_set('vector',np.asarray(uv,np.float32))
    mesh.materials.append(bpy.data.materials['Morning · Leaf veins'])
    mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),bool))
    mesh.update()
    if mesh.validate():
        raise ValueError('Malformed window box')
    return mesh


def dress_front(group,box):
    """Cast iron balconies with planters on the building behind the car."""
    ink=(.027,.038,.045)
    pewter=(.065,.081,.084)
    patina=(.031,.074,.056)
    copper=(.505,.221,.078)
    grey=(.207,.213,.182)
    bay=13.617/4.
    # Origin at the west wall. The first row of lights is 1543 mm up.
    def rail(y,z,depth,length,height,thick,paint=ink,kind=3):
        box((-49.4+depth,y,z),(thick,length,height),paint,kind)
    for j in (-1,1):
        y=10.15+j*bay
        rail(y,LEVEL+12.9,.13,.128,25.111,.124,patina)
        for i in range(8):
            h=LEVEL+3.2*i+.519
            rail(y,h,.111,.251,.102,.238,ink)
            rail(y,h+.094,.127,.142,.033,.141,copper)
    blooms=[garden(i) for i in range(3)]
    for i in range(1,8):
        y=10.15+bay*.5
        z=LEVEL+3.2*i+.433
        # Rubbed tread edges and a pair of corbels below each landing.
        rail(y,z,.493,2.596,.142,1.012,pewter)
        rail(y,z+.052,.989,2.629,.034,.049,grey)
        for sign in (-1.,1.):
            end=y+sign*1.203
            for k in range(6):
                d=.16+.121*k
                rail(end,z-.416+.058*k,d,.125,.11,.202,pewter)
            for d in (.184,.983):
                rail(end,z+.548,d,.051,1.11,.052)
                rail(end,z+1.123,d,.094,.093,.094,copper)
            rail(end,z+1.02,.552,.068,.059,.94)
            for k in range(6):
                rail(end,z+.55,.262+k*.12,.025,.957,.028)
        for j in range(-9,10):
            at=y+j*.12
            rail(at,z+.55,.978,.026,.963,.034)
            for h in (.416,.786):
                rail(at,z+h,.98,.057,.063,.055,pewter)
        for h in (.22,.88,1.034):
            rail(y,z+h,.981,2.465,.055,.065)
        # Alternate closed shutters and small courtyard gardens. The
        # angle of the morning light makes these cast across the brick.
        for j in (0,1,3):
            c=10.15+(j-1.5)*bay
            if (j+i)%3:
                for sign in (-1.,1.):
                    end=c+sign*1.143
                    rail(end,z+1.118,.119,.41,1.617,.087,patina,4)
                    for k in range(10):
                        rail(end,z+.455+k*.141,.171,.354,.064,.049,ink,4)
            if (j*7+i)%4==2:
                continue
            d=.364
            rail(c,z+.379,d,1.702,.254,.296,copper,4)
            rail(c,z+.478,d,1.764,.071,.341,grey,4)
            patch=blooms[(2*j+i)%3]
            ob=bpy.data.objects.new(patch.name,patch)
            group.objects.link(ob)
            ob.location=(-49.4+d,c,z+.502)
            ob.scale=(1.,1.,.86+.098*((i+j)%4))


def junctions(group):
    """Crosswalks on the actual crowned road, and the opposite kerbs."""
    mesh=bpy.data.meshes.new('Crossings and kerbs')
    vertices=[]
    polys=[]
    tags=[]
    colors=[]
    def box(p,size,colour,material):
        index=len(vertices)
        x,y,z=p
        u,v,w=(length*.5 for length in size)
        vertices.extend((x+dx,y+dy,z+dz) for dz in (-w,w)
                        for dx,dy in ((-u,-v),(u,-v),(u,v),(-u,v)))
        colors.extend([(*colour,1.)]*8)
        for face in ((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
            polys.append([index+j for j in face])
            tags.append(material)

    for side in (-1,1):
        for i in range(-22,23):
            box((side*47.88,10.1+i*1.271,-9.564),(3.01,1.261,.218),(.333,.299,.268),0)
            box((side*46.28,10.1+i*1.271,-9.538),(.201,1.259,.174),(.425,.417,.365),1)
        for i in range(-3,4):
            y=10.12+i*.963
            u=(y-6.42)/7.4
            z=LEVEL-.024+.201*u*(1-u)
            box((side*37.833,y,z-.002),(3.221,.458,.016),(.515,.462,.391),2)
        for i in range(-4,5):
            x=side*46.54
            y=9.79+i*1.923
            dark=(.02,.031,.047)
            box((x,y,-9.403),(.243,.243,.102),dark,3)
            box((x,y,-9.116),(.111,.107,.663),dark,3)
            box((x,y,-8.858),(.136,.124,.041),(.581,.324,.108),3)
            box((x,y,-8.772),(.146,.144,.058),dark,3)
    dress_front(group,box)
    mesh.from_pydata(vertices,[],polys)
    attr=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    attr.data.foreach_set('color',np.array(colors,'f4').ravel())
    for name in ('Flagstones','Paving','Paint','Ironwork','Enamel'):
        mesh.materials.append(bpy.data.materials['Morning · '+name])
    mesh.polygons.foreach_set('material_index',np.array(tags,np.int32))
    mesh.update()
    ob=bpy.data.objects.new(mesh.name,mesh)
    group.objects.link(ob)
    bevel=ob.modifiers.new('Eased edges','BEVEL')
    bevel.width=.005
    bevel.segments=2
    bevel.affect='EDGES'
    bevel.use_clamp_overlap=False


def plane_bark():
    """Keep peeling plates and fine fissures attached to the swaying limbs."""
    from daylight import Surface
    wood={m for m in bpy.data.objects['Plane trees'].data.materials
          if m.name.startswith('Morning · Plane bark')}
    if not wood:
        raise ValueError('Missing bark on the plane trees')
    g=Surface('London plane')
    arc,span,r=g.split(g.pattern,'Arc, length and radius in millimetres')
    turn=arc/r.max(.01)
    # Map the cut around the stem back onto a cylinder so neither the
    # flakes nor their relief have a seam at the end of a ring.
    x=r*turn.cos()
    y=r*turn.sin()
    stem=g.xyz(x,y,.73*span)
    upright=g.xyz(x,y,.185*span)
    flake=g.noise(stem,.0051,4.1,.583,.452,'Larger plates')
    chips=g.noise(stem,.0171,2.9,.582,.236,'Lichen')
    patina=flake+.263*(chips-.51)
    shed=patina.ramp(.539,.564).named('Shed bark')
    cream=patina.ramp(.63,.648)
    shadow=abs(patina-.547).ramp(.021,.002).named('Lifting edges')
    scale=g.noise(upright,.0268,3.8,.497,.84,'Growth')
    lines=scale.ramp(.578,.671)
    height=g.split(g.p)[2]-LEVEL
    base=height.ramp(1.08,.035)
    foot=height.ramp(.425,.034)
    mature=g.scale(g.dye,(1.103-.49*lines-.225*base)*(1.-.41*shadow))
    fresh=g.mix(cream,(.292,.251,.153,1.),(.468,.409,.312,1.))
    color=g.mix(shed*(1.-.82*base)*r.ramp(8.,38.),mature,fresh,'Peeling plates')
    dusty=g.mix((chips-.479).ramp(.047,.184)*.281,color,(.217,.243,.126,1.))
    dry=g.noise(upright,.078,2.7,.483,.417,'Fine splinters')-.5
    coarse=1.-.49*shed+.28*base
    patinated=g.mix(.55*foot*chips,dusty,(.047,.056,.018,1.))
    g.set('Base Color',g.scale(patinated,(.714+.572*scale+.432*dry)*(1.-.54*foot)))
    g.set('Roughness',.858-.069*shed)
    g.set('Specular IOR Level',.246)
    g.bump(2.*scale-1.13*lines-.421*shadow-.846*shed+.287*chips+1.714*coarse*dry,.00219,.772)
    g.finish()
    for old in wood:
        old.user_remap(g.m)
        bpy.data.materials.remove(old)
    g.m.name='Morning · Plane bark'


def crossroads(group):
    plane_bark()
    houses=facades()
    junctions(group)
    def place(index,spot,facing,width,height=1.):
        mesh=houses[index]
        ob=bpy.data.objects.new(mesh.name,mesh)
        group.objects.link(ob)
        x0,x1,y=BAYS[index]
        angle=facing+(0. if y<10. else pi)
        ob.rotation_euler=Euler((0.,0.,angle))
        ob.scale=(width/(x1-x0),1.,height)
        # Keep the ground line fixed through all changes in scale.
        origin=Vector(((x0+x1)*.5,y,LEVEL))
        offset=ob.rotation_euler.to_matrix()@(origin*Vector(ob.scale))
        ob.location=Vector((*spot,LEVEL))-offset

    # Complete the two rows, then turn the far terraces towards the
    # bakery. A lower row opposite the junction leaves a way for light.
    place(7,(-36.535,2.749),0.,7.024,1.07)
    place(5,(35.335,2.553),0.,8.451)
    place(3,(-38.351,16.817),pi,4.216,.891)
    place(2,(31.842,16.615),pi,14.47,.872)
    for side,order in ((-1,(3,7,2,5,3)),(1,(7,2,3,7,5))):
        for i,house in enumerate(order):
            place(house,(side*(49.4+.13*(i%2)),10.15+13.62*(i-2)),side*pi*.5,
                  13.617,(.981,.89,1.,1.07,.882)[i])
    # The long view reaches the cross street before rising to the sky.
    # The road crown in the hero shot continues between the flagstones.
    for side in (-1,1):
        floor=bpy.data.meshes.new('Cross street')
        end=side*49.8
        block=side*39.55
        floor.from_pydata([(block,-24,-9.638),(end,-24,-9.638),
                            (end,45,-9.638),(block,45,-9.638)],[],
                           [(0,1,2,3) if side>0 else (3,2,1,0)])
        floor.materials.append(bpy.data.materials['Morning · Wet asphalt'])
        tint=floor.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
        tint.data.foreach_set('color',np.tile(np.array([.061,.064,.086,1.],dtype='f4'),4))
        floor.update()
        group.objects.link(bpy.data.objects.new(floor.name,floor))
    # The parked pair has different silhouettes at either end. Keep
    # their tyres on the crown by turning the pair about the centre line.
    pair=bpy.data.objects['Parked cars']
    for x in (-23.3,23.91):
        ob=bpy.data.objects.new('At the crossing',pair.data)
        group.objects.link(ob)
        ob.location=(x,20.24,0)
        ob.rotation_euler[2]=pi
    # The repeated groves share the bending and flutter controls on
    # either side. The trunks, tree grates and roots stay at pavement level.
    trees=bpy.data.objects['Plane trees']
    for side,offset,scale in ((-1,31.05,.822),(1,30.18,.929)):
        ob=trees.copy()
        ob.name='Avenue · West' if side<0 else 'Avenue · East'
        ob.scale.z=scale
        ob.location=(side*offset,0.,-9.45*(1.-scale))
        group.objects.link(ob)
    # A broad return from the opposite row falls on the ends of the
    # street. Keep it out of the apartment, including its reflections.
    receivers=bpy.data.collections.new('Beyond the crossing')
    for ob in group.objects:
        receivers.objects.link(ob)
    for side in (-1,1):
        glow=bpy.data.lights.new('Reflected day','AREA')
        glow.energy=8451 if side<0 else 5831
        glow.size=13.7
        glow.color=(1.,.744,.442) if side<0 else (.617,.708,1.)
        ob=bpy.data.objects.new('Towards the river' if side<0 else 'From the river',glow)
        group.objects.link(ob)
        ob.location=(side*32.3,14.96,2.53)
        ob.rotation_euler=(Vector((side*48,7.,-5.4))-ob.location).to_track_quat('-Z','Y').to_euler()
        ob.light_linking.receiver_collection=receivers
        ob.visible_glossy=False
    return houses
