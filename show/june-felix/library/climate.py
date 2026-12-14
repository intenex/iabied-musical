"""Self-contained three-dimensional cloud and wind fields for Cycles.

The film's water vapour, optical depth and fine turbulence are packed in
two data images. Each image holds 96 separate height slices. The shader
samples them at the scattering point in space, independently of the lens.
"""
import bpy
import numpy as np
from fields import Graph
import river


def pack(folder,finite):
    n=512 if finite else 96
    name='Density and optical depth' if finite else 'Cloud turbulence'
    if folder.suffix=='.blend' and folder.is_file():
        # Both cameras reuse the actual packed atlas from the harbour.
        with bpy.data.libraries.load(str(folder),link=False) as (src,dst):
            dst.images=[name]
        image,=dst.images
        if (not image or not image.packed_file or image.get('Slices')!=96
                or image.get('Period')!=n or image.alpha_mode!='CHANNEL_PACKED'
                or tuple(image.size)!=((n+2)*12,(n+2)*8)):
            raise ValueError('Missing cloud field '+name)
        return image
    if finite:
        raw=np.memmap(folder/'cloud.rgba16','<f2','r',shape=(96,n,n,4))
    else:
        raw=np.memmap(folder/'cells.rgba','u1','r',shape=(96,n,n,4))
    s=n+2
    width,height=s*12,s*8
    # The one-texel periodic halo on each plane keeps bilinear samples
    # on the correct height at all four horizontal tile edges.
    pixels=np.empty((8,s,12,s,4),'f4')
    for z in range(96):
        tile=raw[z].astype('f4')
        if finite:
            if not np.isfinite(tile).all():raise ValueError('Non-finite cloud data')
            tile[:,:,1]*=.8
            tile[:,:,2:]*=1.5
        else:tile*=1./255.
        pixels[z//12,:,z%12,:,:]=np.pad(tile,((1,1),(1,1),(0,0)),mode='wrap')
    if pixels.min()<-.001 or pixels.max()>1.001 or pixels.max()<.5:
        raise ValueError('Check cloud packing range')
    texture=bpy.data.images.new(name,width,height,alpha=True,is_data=True)
    texture.alpha_mode='CHANNEL_PACKED'
    texture.pixels.foreach_set(pixels.ravel())
    texture.update()
    texture.pack()
    texture['Slices']=96
    texture['Period']=n
    return texture


def volume_field(folder,finite):
    image=pack(folder,finite)
    n=image['Period']
    tree=bpy.data.node_groups.new('Air · '+image.name,'ShaderNodeTree')
    tree.interface.new_socket(name='Position',in_out='INPUT',socket_type='NodeSocketVector')
    labels=('Density','To sun','Above','Below') if finite else ('Eddy X','Eddy Y','Eddy Z','Droplet')
    for label in labels:
        tree.interface.new_socket(name=label,in_out='OUTPUT',socket_type='NodeSocketFloat')
    g=Graph(tree)
    p=g.node('NodeGroupInput').outputs[0]
    x,y,z=g.split(p)
    x=(x.fract()*n+1.)/(n+2.)
    y=(y.fract()*n+1.)/(n+2.)
    z=z*96.-.5
    if finite:z=z.min(95.).max(0.)
    def plane(i):
        i=i.min(95.) if finite else (i/96.).fract()*96.
        uv=g.xyz((i-(i/12.).floor()*12.+x)/12.,((i/12.).floor()+y)/8.,0.)
        tex=g.node('ShaderNodeTexImage',uv,image=image,interpolation='Linear',extension='EXTEND')
        return (*g.split(tex.outputs['Color']),g.signal(tex.outputs['Alpha']))
    a=plane(z.floor())
    b=plane(z.floor()+1.)
    scale=(1.,1.25,1./1.5,1./1.5) if finite else (1.,)*4
    weight=z.fract()
    out=g.node('NodeGroupOutput',*[(u+weight*(v-u))*f for u,v,f in zip(a,b,scale)])
    g.arrange(out)
    return tree


def clouds(folder,t,group):
    m=bpy.data.materials.new('Morning · Volumetric clouds')
    m.use_nodes=True
    # About 160 m per sample for a box of this size. Cycles staggers
    # the integrations along each path. Use a coarser viewport rate.
    m.cycles.volume_step_rate=.071
    m.cycles.emission_sampling='NONE'
    g=Graph(m.node_tree)
    g.tree.nodes.clear()
    climate=volume_field(folder,True)
    turbulence=volume_field(folder,False)
    sec=river.clock(g,t)
    clock=sec-70.
    geometry=g.node('ShaderNodeNewGeometry')
    point=geometry.outputs['Position']
    ray=g.scale(geometry.outputs['Incoming'],-1.)
    h=g.split(ray)[2]
    mu=g.vec('DOT_PRODUCT',ray,river.SUN).max(0.).min(1.)
    angle=g.vec('DISTANCE',ray,river.SUN)
    # World space in metres to the native atmosphere in kilometres.
    px,py,pz=g.split(point)
    altitude=(pz-632.)/1682.
    wind=clock*(.83+.414*altitude)
    x=(px*.001-.00569*wind).named('Easting')
    y=pz*.001
    z=(-py*.001+.00192*wind).named('Southing')
    def lookup(tree,coord,label):
        node=g.node('ShaderNodeGroup',coord,title=label,node_tree=tree)
        return tuple(g.signal(v) for v in node.outputs)
    def noise(k,c1,c2,c3,label):
        return lookup(turbulence,g.xyz(x*k+c1*clock,y*k+c2*clock,z*k+c3*clock),label)
    a,b,c,r=noise(.153,.00035,-.00068,.00016,'Large eddies')
    d,e,f,_=noise(.327,-.00028,-.00034,.00042,'Small eddies')
    i,j,k,_=noise(.633,-.00012,-.00072,.00063,'Fraying edges')
    dx=.0068*(a-.5)+.00342*(d-.5)+.00159*(i-.5)
    dz=.0068*(b-.5)+.00342*(f-.5)+.00159*(k-.5)
    dy=.0443*(c-.5)+.025*(e-.5)+.011*(j-.5)
    q=g.xyz(.5+x/12.+dx,.5+z/12.+dz,altitude+dy)
    density,to_sun,above,below=lookup(climate,q,'Saturation and optical depth')
    micro=g.xyz(x*.416+.00034*clock,y*.416-.00091*clock,z*.416+.00013*clock)
    leaf=.68*lookup(turbulence,micro,'Condensation')[3]+.32*r
    streak=lookup(turbulence,g.scale(micro,1.524),'Streaks')
    dust=.263*streak[1]+.716*streak[3]
    humidity=(density-(.732*leaf+.521*dust-.093)*(1.-density)*.837).min(1.).max(0.)
    humidity=humidity*density.ramp(.00001,.00032)
    depth=to_sun*14.937*(.77+.45*streak[1])
    def exp(v):return g.math('EXPONENT',v)
    fringe=1.-.456*exp(-6.33*humidity)
    phase=.473+.904*mu**9.+3.69*mu**83.
    direct=g.node('ShaderNodeRGB',title='First light')
    direct.outputs[0].default_value=(4.91,2.063,.661,1.)
    fill=g.scale((.127,.191,.436),.219+.91*exp(-6.83*above))
    fill=g.vec('ADD',fill,g.scale((.281,.096,.054),.241+.476*exp(-6.31*below)))
    attenuation=(phase*exp(-depth)+.324*exp(-.294*depth)+.019*exp(-.04*depth))*fringe
    attenuation=attenuation+(dust+.41)*.328*humidity.ramp(.19,0.)*exp(-.272*depth)
    cloud=g.vec('ADD',fill,g.scale(direct.outputs[0],attenuation))
    distance=g.vec('LENGTH',point)
    haze=g.mix(h.ramp(.002,.491),(1.327,.52,.347,1.),(.091,.291,.729,1.))
    haze=g.vec('ADD',haze,g.scale((1.443,.516,.069),exp(-(angle/.297)**2.)))
    colour=g.mix(.612*(1.-exp(-.000047*distance)),cloud,haze,'Aerial perspective')
    # Use the native scattering integral as the source function of a
    # participating medium. The absorption and emission share extinction.
    opacity=(humidity*h.ramp(.041,.123)*distance.ramp(16300.,15800.)*.02191).named('Extinction per metre')
    absorb=g.node('ShaderNodeVolumeAbsorption',(0.,0.,0.,1.),opacity)
    colour=river.grade(g,colour,angle,exp(-.48*depth))
    scatter=g.node('ShaderNodeEmission',colour,opacity*.88)
    light=g.node('ShaderNodeAddShader',absorb.outputs[0],scatter.outputs[0])
    out=g.node('ShaderNodeOutputMaterial',None,light.outputs[0])
    g.arrange(out)
    mesh=bpy.data.meshes.new('Cumulus')
    vertices=[(x,y,z) for z in (632,2314) for x,y in ((-16500,-16500),(16500,-16500),(16500,16500),(-16500,16500))]
    faces=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    mesh.from_pydata(vertices,[],faces)
    mesh.materials.append(m)
    mesh.update()
    obj=bpy.data.objects.new(mesh.name,mesh)
    obj.display_type='WIRE'
    obj.hide_select=True
    obj.visible_shadow=False
    obj.visible_diffuse=False
    obj.visible_volume_scatter=False
    obj.visible_transmission=False
    group.objects.link(obj)
    return obj
