"""Portable PBR materials. All tiling maps are procedural and packed locally."""

from pathlib import Path
import struct
import zlib
import bpy
import numpy as np

# These indices match geometry.hpp. Distinct slots keep the ribbed border
# and body of June's cardigan editable, despite sharing a material in Metal.
PROPERTIES = {
    0: ('Trim',.54), 1: ('Skin',.49), 2: ('Mouth',.44),
    3: ('Eyes',.147), 4: ('Hair',.505), 5: ('Enamel',.33),
    6: ('Cardigan',.81), 7: ('Denim',.76), 8: ('Cotton',.78),
    9: ('Wood',.54), 10: ('Brass',.33), 11: ('Glaze',.29),
    14: ('Paper',.69), 16: ('Flannel',.84), 17: ('Stubble',.76),
    22: ('Steel',.37), 29: ('Canvas',.82), 30: ('Waterline',.20),
    32: ('Rib',.79), 33: ('Complexion',.508), 34: ('Brows',.74),
}
WEAVE = {6,7,8,16,29,32}
SCALE = {1:(48,48),3:(6,6),4:(1,1),6:(52.8,43.74),7:(82,82),8:(57,57),
         16:(151,151),29:(68,68),32:(45,37.04),33:(492,246),34:(2.83,1.09)}
TAU = np.pi*2


def smooth(a,b,t):
    s = np.clip((t-a)/(b-a),0,1)
    return s*s*(3-2*s)


def bell(x):
    return np.exp(-x*x)


def grain(rng,shape,nx,ny):
    """Seamless signed noise, adjustable warp and weft frequencies."""
    random = rng.uniform(-1,1,(ny,nx)).astype(np.float32)
    y,x = np.indices(shape,dtype=np.float32)
    x *= nx/shape[1]
    y *= ny/shape[0]
    i,j = x.astype(np.int32),y.astype(np.int32)
    u,v = smooth(0,1,x-i),smooth(0,1,y-j)
    i1,j1 = (i+1)%nx,(j+1)%ny
    return ((1-v)*((1-u)*random[j,i]+u*random[j,i1])+
            v*((1-u)*random[j1,i]+u*random[j1,i1]))


def color(linear):
    t = np.clip(linear,0,1)
    return np.where(t<.0031308,t*12.92,1.055*np.power(t,1/2.4)-.055)


def chunk(kind, content):
    return struct.pack('!I',len(content))+kind+content+struct.pack('!I',zlib.crc32(kind+content))


def texture(folder,label,pixels,linear=False):
    """Write a generated RGB tile. Bottom row maps to UV y=0."""
    if pixels.ndim==2:
        pixels = np.repeat(pixels[:,:,None],3,axis=2)
    if not linear:
        pixels = color(pixels)
    h,w,ch = pixels.shape
    if ch!=3 or not np.isfinite(pixels).all():
        raise ValueError('Bad texture '+label)
    samples = np.clip(np.rint(pixels[::-1]*255),0,255).astype(np.uint8).reshape(h,w*3)
    scan = np.concatenate((np.zeros((h,1),dtype=np.uint8),samples),axis=1).tobytes()
    png = (b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!2I5B',w,h,8,2,0,0,0))+
           chunk(b'IDAT',zlib.compress(scan,5))+chunk(b'IEND',b''))
    path = Path(folder)/(label+'.png')
    path.write_bytes(png)
    image = bpy.data.images.load(str(path),check_existing=False)
    image.name = label
    if linear:
        image.colorspace_settings.name='Non-Color'
    image.pack()
    return image


def normal_map(height, gain):
    dx = np.roll(height,1,axis=1)-np.roll(height,-1,axis=1)
    dy = np.roll(height,1,axis=0)-np.roll(height,-1,axis=0)
    initial = np.stack((dx*gain,dy*gain,np.ones_like(height)),axis=2)
    return .5+.5*initial/np.linalg.norm(initial,axis=2,keepdims=True)


def iris(x,y,rng,actor):
    # Limbal ring, amber streaks and crypts. Highlights come from the
    # light sources and the clear coat, so they travel as the head turns.
    r = np.hypot(x,y)
    a = np.arctan2(y,x)
    fibres = (np.sin(77*a+.9*np.sin(21*r+4*a))+.71*np.sin(139*a+6*r)+
              .46*np.sin(294*a+np.cos(16*r))+.21*np.sin(531*a+3*r))*.119
    dust = grain(rng,r.shape,217,217)*.12
    amber = .43+fibres+.27*np.sin(a*17-1.3*r)*np.sin(4*a+3*r)+dust
    shade = (.584-.368*y)*(.49+.51*smooth(1,.78,r))
    c = np.array([.021,.006,.003]) + amber[:,:,None]*np.array([.131,.049,.022])
    c *= ((.94+.51*bell((r-.631)/.067))*shade)[:,:,None]
    # Use the same pupil-to-iris ratio as the calibrated head study.
    radius = {'june':.528,'felix':.605}.get(actor,.551)
    if actor in ('june','felix'):
        c *= np.array([1.186,1.043,.973] if actor=='june' else [1.036,.942,.836])
        crescent = bell((r-.789)/.119)*smooth(.122,-.682,y)
        c += crescent[:,:,None]*np.array([.013,.007,.003])
        c *= np.array([.496,.523,.582])
        c += np.array([.011,.002,.001]) * bell((r-.801)/.203)[:,:,None]
    pupil = smooth(radius-.066,radius+.066,r)
    c = c*pupil[:,:,None]+np.array([.0016,.00095,.0018])*(1-pupil[:,:,None])
    white = smooth(.952,1.039,r) if actor in ('june','felix') else smooth(.976,1.10,r)
    corner = smooth(.979,1.78,np.abs(x))
    sclera = np.array([.587,.486,.428]) - np.array([.325,.348,.315])*corner[:,:,None]
    sclera *= (1-.177*smooth(.63,1.26,np.abs(y))+.034*dust)[:,:,None]
    if actor in ('june','felix'):
        rim = bell((r-1.068)/.071)*smooth(.79,.206,y)
        sclera += (.063 if actor=='june' else .097)*rim[:,:,None]*np.array([1,.946,.881])
    occlusion = (1-.71*smooth(.25,1.06,y))*(1-.27*smooth(-.51,-1.14,y))
    return (c*(1-white[:,:,None])+sclera*white[:,:,None])*occlusion[:,:,None]


def complexion(x,y,rng,actor):
    # Coordinates here are millimetres on the undeformed facial meridians.
    # Keep the albedo variations still when the lips and lids move.
    a = np.abs(x)
    relief = grain(rng,x.shape,184,114)
    fine = grain(rng,x.shape,770,450)
    tissue = grain(rng,x.shape,37,29)
    mask = bell((a-39)/32)*bell((y+24)/12)
    raw = .895+.028*relief+.029*fine+.031*tissue
    tint = np.repeat(raw[:,:,None],3,axis=2)
    tint += mask[:,:,None]*np.array([.023,-.039,-.031])
    pore = smooth(.48,.98,fine)
    tint -= .053*pore[:,:,None]
    sites = rng.random((88,154,3))
    i,j = np.floor(x/3.5).astype(int),np.floor(y/3.5).astype(int)
    g = sites[j,i]
    d = np.hypot(x/3.5-i-(.17+.66*g[:,:,0]),y/3.5-j-(.17+.66*g[:,:,1]))
    spot = mask*bell(d/(.046+.118*g[:,:,2]))*smooth(.56,.94,g[:,:,2])
    tint *= 1-spot[:,:,None]*np.array([.348,.48,.52])
    # Permanent marks follow the same meridians as the deformed film
    # surface. Integrate the footprint of a texel into each freckle.
    marks = {
        'june': ((-53.94,-22.16,.77,.71),(-22.2,-20.33,.663,.879),
                 (-17.07,-20.96,.64,.413),(-11.46,-19.57,.61,.539),
                 (15.25,-16.35,.58,.26),(26.93,-39.94,.813,.821)),
        'felix': ((-44.4,-19.27,.96,.375),(44.32,-20.62,1.026,.431),
                  (42.1,-19.82,.46,.24))
    }
    for u,v,r,amount in marks.get(actor,()):
        near = (abs(x-u)<5*r)&(abs(y-v)<5*r)
        dx,dy = x[near]-u,y[near]-v
        spread = r*r+.21*(SCALE[33][0]/x.shape[1])**2
        intensity = amount*r*r/spread*np.exp(-(dx*dx+(dy+.18*dx)**2)/spread)
        tint[near] *= 1-intensity[:,None]*np.array([.79,.94,.88])
    if actor=='felix':
        # Interpolate the jaw widths in the neutral head. Reusing the
        # temple radius would pull the beard too high near the chin.
        width = np.interp(y,[-113,-111.5,-109,-104,-98,-88,-78,-65,-41,-25,-7],
                          [0,12.92,21.33,30.12,37.92,48.24,56.01,62.05,68.32,72.38,74.03])
        z = np.abs(width.astype(np.float32)*np.sin(x/78))
        varied = y+3.7*tissue+1.86*relief
        line = varied-.49*z-.437*(z-29)*smooth(34,63,z)
        beard = np.maximum(smooth(-85,-103,line),smooth(61.8,71,z)*smooth(-19,-46,varied))
        chin = bell(z/8.49)*smooth(-76,-84,y)
        patch = bell((x-.66)/12.34)*bell((y+76.31)/2.583)
        moustache = smooth(32.68,21.14,z)*bell((y+51.99+7.19*(z/29.5)**2.61)/4.71)
        moustache *= 1-.712*bell(z/1.79)
        bed = np.maximum(np.maximum(.937*beard,.86*chin),np.maximum(patch,moustache))
        bed *= smooth(144,105,a)
        density = np.clip(.348+.225*fine+.189*tissue+.172*relief+.043*moustache,.07,.79)
        tint *= 1-(bed*density)[:,:,None]*np.array([.96,.86,.67])
    return tint,normal_map(.49*fine+.22*relief-.3*pore,.092)


def textile(key,x,y,rng):
    fleck = grain(rng,x.shape,41,37)
    noise = rng.uniform(-.5,.5,x.shape).astype(np.float32)
    if key==34:
        # A common chart runs from the bridge to the temple. Short
        # upright hairs at the head lean into the sweep of the arch.
        t = y+.5
        head = smooth(.31,.022,t)
        growth = (1.29+4.17*head)*t + .131*np.sin(8*t)
        drift = .081*grain(rng,x.shape,13,31)
        path = x-growth+.1*x*t+drift
        tufts = np.sin(28*path+1.91*np.sin(8*path+19*t))
        fibres = np.sin(79*path + np.sin(21*path+22*t))
        streaks = .438*tufts+.31*fibres+.26*noise+.195*fleck
        l = .733+.28*streaks+.176*bell((x-.21)/.57)
        return l,normal_map(streaks,.25)
    if key==4:
        strand = grain(rng,x.shape,103,4)+.723*grain(rng,x.shape,189,7)
        return .806+.134*strand,normal_map(strand,.142)
    if key==6:
        u,v = x/5.28,y/4.86
        u += .043*grain(rng,x.shape,6,5)
        v += .035*grain(rng,x.shape,5,4)
        a = np.abs(u%1-.5)
        z = v+.082*np.cos(TAU*u)
        b = (z-.97*a)%1
        course = a-.224-.086*np.sin(TAU*(z-.153))
        stitch = bell(course/.138)
        crown = smooth(.25,.12,a)*bell((b-.186)/.171)
        trench = bell((a-.484)/.102)*bell((b-.72)/.29)
        yarn = stitch+.74*crown-.32*trench
        twist = np.sin(TAU*(35*x/SCALE[6][0]+42*y/SCALE[6][1]))
        l = .519+.39*yarn+.042*twist+.105*noise+.045*fleck
        l += .061*grain(rng,x.shape,13,4)+.068*grain(rng,x.shape,8,6)
        return l,normal_map(yarn+.033*twist+.045*noise,.968)
    if key==32:
        rib = np.cos(TAU*y/4.63)+.486*np.cos(TAU*x/2.5)
        return .762+.136*rib+.112*noise,normal_map(rib+.17*noise,.312)
    warp = np.sin(TAU*(1.8*x+.55*y))
    twill = np.sin(TAU*(.72*x-.49*y))
    l = .851+.061*fleck+.059*twill+.029*warp+.15*noise
    if key==7:
        l += .107*grain(rng,x.shape,5,3)+.083*grain(rng,x.shape,59,11)+.082*grain(rng,x.shape,9,31)
        l += .081*grain(rng,x.shape,13,7)+.05*grain(rng,x.shape,24,13)
    if key==16:
        r = .5+.5*np.sin(TAU*x/37.75)
        line = .5+.5*np.sin(TAU*y/37.75)
        l *= .85+.152*(r>.74)+.12*(line>.72)+.09*(r<.02)+.079*(line<.02)
    return l,normal_map(twill+.44*warp+1.6*noise,.062)


def maps(folder,key,actor):
    if key not in SCALE:
        return None,None
    rng = np.random.default_rng(5429+key)
    sx,sy = SCALE[key]
    h,w = (1024,2048) if key==33 else (1024,1024) if key in (3,6) else (512,512)
    y,x = np.indices((h,w),dtype=np.float32)
    x = ((x+.5)/w-.5)*sx
    y = ((y+.5)/h-.5)*sy
    if key==3:
        size = (1,1) if actor in ('june','felix') else (.933,.943)
        albedo,normal = iris(x*size[0],y*size[1],rng,actor),None
    elif key==33:
        albedo,normal = complexion(x,y,rng,actor)
    elif key==1:
        grainy = grain(rng,x.shape,155,155)
        albedo,normal = .944+.046*grainy,normal_map(grainy,.081)
    else:
        albedo,normal = textile(key,x,y,rng)
    label = actor.title()+' '+PROPERTIES[key][0]
    return (texture(folder,label+' Colour',albedo),
            texture(folder,label+' Normal',normal,True) if normal is not None else None)


def attributes(vertex):
    material = np.rint(vertex[:,3]).astype(np.int32)
    fabric = (material==6)&(vertex[:,14]>.5)
    material[fabric] = 32
    complexion = (material==1)&(vertex[:,14]>.5)
    material[complexion] = 33
    # Film swatches are in display gamma. Vertex color attributes carry
    # linear values. Do not apply the pupil radius or hair tangent as alpha.
    tint = np.ones((len(vertex),4),dtype=np.float32)
    tint[:,:3] = np.power(np.maximum(vertex[:,8:11],0),2.2)
    uv = vertex[:,12:14].copy()
    for key,scale in SCALE.items():
        if key==34:  # Brows use a signed chart, handled below.
            continue
        keep = material==key
        uv[keep] = uv[keep]/scale+.5
        tint[keep,:3] *= 1.22 if key in WEAVE else 1.093
    tint[material==3,:3] = 1
    # Occlusion inside the mouth changes as the jaw moves.
    # In a portable asset, leave the moving shadow to the scene lights.
    teeth = (material==5) & (np.abs(vertex[:,14])>.5)
    if teeth.any():
        u,t,arch,side = vertex[teeth,12:16].T
        bevel = smooth(.126,.006,np.minimum(u,1-u))
        depth = smooth(.62,.968,t)
        color = np.array([.88,.792,.711])+np.array([.046,.071,.104])*bell((t[:,None]-.097)/.114)
        color *= (1-.162*bevel-.14*side-.083*(arch<0))[:,None]
        gum = np.array([.327,.086,.055])
        tint[teeth,:3] = color+(gum-color)*depth[:,None]
    brow = (material==4)&(vertex[:,7]>.6)&(vertex[:,12]<-2.41)
    material[brow] = 34
    axis = np.where(uv[brow,0]<-6,-8.,-4.)
    uv[brow,0] = .5+(uv[brow,0]-axis)/SCALE[34][0]
    uv[brow,1] = .5+(uv[brow,1]-.5)/SCALE[34][1]
    tint[brow,:3] *= np.array([1.46,1.72,1.86])
    hair = material==4
    # Fitted guide families are encoded as whole texture repeats in
    # the stage shader. Strip the index before exporting the chart and
    # carry the matching pigment in the colour attribute.
    # Ada's puff and fringe share a separate chart origin and a single
    # warm dye. The 25-repeat offset selects her shader, not a lock ID.
    # Remove it before looking up the adult guide families.
    fibre = vertex[hair,12]
    puff = fibre >= 64*24
    section = np.maximum(0,np.floor((fibre+4)/64)).astype(int)
    uv[hair,0] -= 64*np.where(puff,25,section)
    section[puff] = 0
    # The first nine families are the base combs. Additional guides cover
    # the nape, temple hooks, two knot loops, lifted part and Felix's crest.
    # Keep indices in the same order as Groom::lock and film.metal.
    dye = np.asarray([
        [1,1,1], [1.214,1.157,1.132], [.92,.881,.92],
        [1.056,1.113,1.082], [1.096,1.094,1.104], [1.043,1.026,1.049],
        [.839,.671,.662], [.841,.741,.702], [.844,.827,.84],
        [.914,.88,.906], [.73,.659,.647], [1.147,.983,.752], [.578,.76,.961],
        [.924,.905,.894], [.889,.876,.844], [.671,.816,.994], [1.05,.951,.884],
        [1.036,.892,.821], [.749,.709,.687], [.819,.767,.692],
        # Raised ridges of the rolling curl and the parting.
        [1.093,.966,.913], [1.134,1.081,1.013],
    ],dtype=np.float32)
    if np.any(section>=len(dye)):
        raise ValueError('Missing a hair guide pigment')
    # The length of a combed tangent stores a fitted exposure adjustment.
    # Free strands keep unit length. The portable PBR lobe supplies
    # its own reflection, so transfer only the diffuse correction.
    hair_rows = vertex[hair]
    delta = np.linalg.norm(hair_rows[:,[14,15,11]],axis=1)-1
    profiled = hair_rows[:,7] < .6
    density = np.exp2(3.16*np.clip(delta,-.359,.359)*profiled)
    # The Metal renderer packs the untinted core in the integer part
    # of the negative roughness channel. Keep the fitted colour across
    # a lock while leaving highlights to the lighting in the new scene.
    fitted = hair_rows[:,7] < 0
    pigment = tint[hair,:3]
    if fitted.any():
        family = section[fitted]
        felix = np.isin(family,(5,6,7,8,9,10,17,18,20))
        base = (np.floor(-hair_rows[fitted,7])-1)[:,None]/2048
        core = base*np.where(felix[:,None],np.array([47,34,28])/47,np.array([39,29,27])/39)
        offset = (hair_rows[fitted,8:11]/np.maximum(core,.0001)-1)/.207
        pigment[fitted] = core**2.2*np.exp(1.753*np.tanh(offset/1.753))
    pigment[puff] *= np.array([.937,.893,.84],dtype=np.float32)
    tint[hair,:3] = pigment*1.86*dye[section]*density[:,None]
    # Light is strongly attenuated between overlapping strands in Cycles.
    # Preserve the dyed core colour in those recesses.
    combed = hair & (vertex[:,7] < .6)
    base = tint[combed,:3]
    tint[combed,:3] = .72*base + np.array([.005,.004,.007])*np.exp(-2.8*base)
    return material,np.clip(tint,0,1),uv


def make_material(folder,key):
    name,rough = PROPERTIES[key]
    m = bpy.data.materials.new(folder.name.title()+' · '+name)
    m.use_nodes = True
    m.use_backface_culling = False
    tree = m.node_tree
    nodes,links = tree.nodes,tree.links
    shader = nodes.get('Principled BSDF')
    shader.location = (215,280)
    nodes.get('Material Output').location = (584,270)
    params = shader.inputs
    params['Roughness'].default_value = rough
    params['Specular IOR Level'].default_value = .36
    if key in (10,22):
        params['Metallic'].default_value = .86
    if key in WEAVE:
        params['Sheen Weight'].default_value = .151 if key in (6,32,16) else .056
        params['Sheen Roughness'].default_value = .72
    if key in (1,2,33):
        params['Subsurface Weight'].default_value = .205 if key==33 else .082
        params['Subsurface Scale'].default_value = .0036
        params['Subsurface Radius'].default_value = (1,.488,.294)
        params['Specular IOR Level'].default_value = .28
    if key in (3,30):
        params['IOR'].default_value = 1.39
        params['Coat Weight'].default_value = .657
        params['Coat Roughness'].default_value = .054
        params['Specular IOR Level'].default_value = .34
    if key==34:
        params['Specular IOR Level'].default_value = .178
    if key==5:
        params['Specular IOR Level'].default_value = .285
        params['Subsurface Weight'].default_value = .079
        params['Subsurface Scale'].default_value = .0014
    if key==4:
        params['Specular IOR Level'].default_value = .285
        params['Anisotropic'].default_value = .41
    tint = nodes.new('ShaderNodeVertexColor')
    tint.layer_name = 'Pigment'
    tint.location = (-692,350)
    tint.label = 'Sculpted colour'
    result = tint.outputs['Color']
    diffuse,normal = maps(folder,key,folder.name)
    if diffuse is not None:
        tile = nodes.new('ShaderNodeTexImage')
        tile.image = diffuse
        tile.location = (-705,135)
        multiply = nodes.new('ShaderNodeMixRGB')
        multiply.blend_type = 'MULTIPLY'
        multiply.location = (-264,227)
        multiply.inputs[0].default_value = 1
        links.new(result,multiply.inputs[1])
        links.new(tile.outputs['Color'],multiply.inputs[2])
        result = multiply.outputs[0]
    links.new(result,params['Base Color'])
    if normal is not None:
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = normal
        tex.location = (-705,-208)
        vector = nodes.new('ShaderNodeNormalMap')
        vector.location = (-255,-215)
        links.new(tex.outputs['Color'],vector.inputs['Color'])
        links.new(vector.outputs[0],params['Normal'])
    return m
