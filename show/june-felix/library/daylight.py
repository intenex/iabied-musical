"""Materials for the send-off. Work at street scale, in metres.

Only printed paperwork uses an image. The mortar, overpaint on the gable,
veins on the leaves and windows on the far bank are Cycles node graphs.
"""

import math

import bpy
import numpy as np

from fields import Graph
import set_design

# A family determines both the Outliner collection and the type of
# surface. The same DISPLAY channel means a lit screen inside the flat,
# a furnished window on the street, and a whole facade on a distant tower.
HOME='Apartment'
FURNITURE='Breakfast and furniture'
CASING='Windows and fittings'
STREET='The block'
GREEN='Plane trees and leaves'
PORT='Harbour'
ROAD='Traffic'
BOATS='Boats and birds'
COSTUME='Costume additions'
GROUPS=(HOME,FURNITURE,CASING,STREET,GREEN,PORT,ROAD,BOATS,COSTUME)


def family(name,moving):
    if name in ('Felix nape','Ada facing'):return COSTUME
    if name.startswith(('Sash ','Glass ')):return CASING
    if name.startswith(('Plane trees','Plane leaf')):return GREEN
    if name.startswith(('Coupe ','Estate ','Van ','Bus ')):return ROAD
    if name.startswith(('Ferry','Lighter','River swift')):return BOATS
    if name in ('City and quays','Wharves','Bollards','Exchange','Embankment','Suspension bridge','Hills') or name.endswith(' hand'):
        return PORT
    if (name.startswith('Bay ') and name!='Bay window and plants') or name in (
            'Oriel','Downstairs','Fire escape','Pavement','Bakery','Walk-ups','Parked cars','Bicycle'):
        return STREET
    return FURNITURE if moving else HOME


class Surface(Graph):
    def __init__(self,label):
        self.m=bpy.data.materials.new('Morning · '+label)
        self.m.use_nodes=True
        super().__init__(self.m.node_tree)
        self.end=self.tree.nodes['Material Output']
        self.shader=self.tree.nodes['Principled BSDF']
        self.pins=self.shader.inputs
        self.pins['Specular IOR Level'].default_value=.34
        self.pins['Roughness'].default_value=.56
        self._pigment=self._object=self._pattern=None

    @property
    def dye(self):
        if self._pigment is None:
            self._pigment=self.node('ShaderNodeVertexColor',layer_name='Pigment').outputs['Color']
        return self._pigment

    @property
    def p(self):
        if self._object is None:
            self._object=self.node('ShaderNodeTexCoord').outputs['Object']
        return self._object

    @property
    def pattern(self):
        if self._pattern is None:
            self._pattern=self.node('ShaderNodeAttribute',attribute_name='Pattern').outputs['Vector']
        return self._pattern

    def variance(self,coord,scale,detail=3.):
        return self.noise(coord,scale,detail)-.5

    def set(self,name,value):
        self.link(value,self.pins[name])

    def bump(self,height,depth,strength=.51):
        n=self.node('ShaderNodeBump',title='Surface relief')
        n.inputs['Distance'].default_value=depth
        n.inputs['Strength'].default_value=strength
        self.link(height,n.inputs['Height'])
        self.set('Normal',n.outputs['Normal'])

    def projected(self):
        # Tri-planar direction selected per face. Y in Blender points
        # toward the harbour. Any return drawn round a corner continues
        # the horizontal bed joints at their original elevation.
        x,y,z=self.split(self.p)
        nx,ny,nz=self.split(self.node('ShaderNodeNewGeometry').outputs['True Normal'])
        front=self.math('GREATER_THAN',abs(ny),abs(nx))
        top=self.math('GREATER_THAN',abs(nz),abs(nx).max(abs(ny)))
        east=front.max(top)
        return east*x-(1.-east)*y, z*(1.-top)-y*top

    def finish(self,shade=None):
        if shade is not None:
            self.link(shade,self.end.inputs['Surface'])
        self.arrange(self.end)
        return self.m


def radius(x,y):
    return (x*x+y*y).sqrt()


def swift(x,y):
    u=abs(x)
    ridge=.119+.147*u.ramp(0.,.4)-.547*u.min(1.)**2.43
    depth=.071+.087*u.ramp(0.,.436)-.159*u.ramp(.469,1.)
    wing=(abs(y-ridge)-depth).ramp(.017,-.01)*u.ramp(1.02,.956)
    breast=radius(x/.113,(y-.026)/.367).ramp(1.1,.94)
    fork=abs(u+.309*(y+.17)).ramp(.082,.052)*y.ramp(-.52,-.449)*y.ramp(-.093,-.226)
    return wing.max(breast).max(fork)


def gable(g,clay,grout):
    # Match the painted swift sign in street.metal. Address it in the
    # actual wall, so that moving the building also moves the design.
    px,py,pz=g.split(g.p)
    x=(py+2.593)/3.665
    y=(pz-10.883)/3.665
    coord=g.xyz(x,y,0.)
    weather=g.variance(coord,3.13)
    dust=g.variance(coord,49.4)
    wash=g.variance(g.xyz(x*16.82,y*.934,0.),1.)
    x=x+.011*(wash+.271*dust)
    y=y+.011*(weather+.448*dust)
    rim=radius(x,y)
    jade=(.061,.236,.192,1.)
    cream=(1.074,.841,.511,1.)
    deep=(.021,.067,.068,1.)
    a,b=x+.197,y+.218
    disc=radius(a,b)
    spokes=abs((5.74*g.math('ARCTAN2',a,b)).fract()-.5).ramp(.134,.069)
    sun=g.mix(.079+.356*y.ramp(.66,-.061),jade,cream)
    sun=g.mix(spokes*disc.ramp(.329,.39)*.614*disc.ramp(.309,.47),sun,cream)
    sun=g.mix(disc.ramp(.394,.386),sun,cream)
    sun=g.mix(disc.ramp(.354,.348),sun,(.876,.398,.081,1.),'Saffron disc')
    sea=y+.246-.028*(8.474*x).sin()
    detail=abs((7.61*sea).fract()-.5).ramp(.081,.041)
    sun=g.mix(sea.ramp(.009,-.002),sun,g.mix(.691*detail,jade,cream))
    for i,(cx,cy,k,roll) in enumerate(((.163,.364,.291,-.267),(-.334,.489,.179,.391),(.492,.093,.151,.116))):
        dx,dy=(x-cx)/k,(y-cy)/k
        cs,sn=math.cos(roll),math.sin(roll)
        sun=g.mix(swift(dx*cs+dy*sn,-dx*sn+dy*cs),sun,deep,'Swift '+str(i+1))
    sun=g.mix(rim.ramp(.852,.86),sun,cream)
    sun=g.mix(rim.ramp(.882,.889),sun,deep)
    sun=g.mix(rim.ramp(.941,.949),sun,cream)
    wear=(.424*weather+.471*wash+.434*dust).ramp(-.238,.074)
    mask=(rim-.114*weather).ramp(.992,.934)*abs(px+20.211).ramp(.005,.001)
    return g.mix(wear*mask*(.78-.54*grout),clay,g.scale(sun,.884+.189*dust),'Worn distemper')


def clay(g,mural):
    x,y=g.projected()
    xy=g.xyz(x,y,0.)
    dust=g.variance(xy,113.)
    body=g.variance(xy,7.8)
    row=(y+.0021*body+.0018*dust)/.074
    # Every sixth course is a header course with half-length units.
    size=.229-.1145*(row.floor()/6.).fract().ramp(.08,.0)
    u=(x+.003*body+.0017*dust)/size+.5*(row.floor()+1.)
    sx=(.5-abs(u.fract()-.5))*size
    sy=(.5-abs(row.fract()-.5))*.074
    gap=sx.min(sy)-.4*(.005-sx.max(sy)).max(0.)
    bed=(gap+.002*dust+.001*body).ramp(.0039,.0071).named('Fired face')
    coord=g.xyz(u.floor(),row.floor(),0.)
    hue=g.signal(g.node('ShaderNodeTexWhiteNoise',coord).outputs['Value'])
    brick=g.scale(g.dye,.68+.71*hue+.21*body+.23*dust)
    ash=g.scale((.28,.187,.131),.8+.48*dust)
    base=g.mix(bed,ash,brick)
    g.set('Base Color',gable(g,base,1.-bed) if mural else base)
    g.set('Roughness',.872-.1*hue)
    g.bump(bed*(.72+.286*hue)+.18*body+.078*dust,.0053,.81)


def limestone(g,quay):
    x,y=g.projected()
    grain=g.variance(g.p,145.)
    vein=g.variance(g.xyz(x*6.,y*33.,0.),1.)
    pore=g.noise(g.p,276.).ramp(.27,.11)
    base=g.scale(g.dye,.98+.24*vein+.32*grain-.277*pore)
    if quay:
        wash=g.noise(g.xyz(x*9.,y*.84,0.),1.)
        tide=(g.split(g.p)[2]+.34*wash).ramp(-10.42,-11.59)
        base=g.mix(tide,base,g.vec('MULTIPLY',base,(.263,.429,.312)),'Watermark')
    g.set('Base Color',base)
    g.set('Roughness',.711+.105*vein)
    g.bump(.614*vein+.65*grain-.496*pore,.00127)


def flags(g):
    x,y=g.projected()
    p=g.xyz(x,y,0.)
    rake=g.variance(g.xyz(x*3.4,y*41.,0.),1.)
    sand=g.variance(p,189.,1.6)
    dust=g.variance(p,56.,2.6)
    stain=g.variance(g.xyz(x*4.,y*1.83,0.),1.)
    shell=(sand+.184*dust).ramp(.229,.313)
    matrix=.973+.395*stain+.81*sand+.276*rake+.421*dust+.392*shell
    g.set('Base Color',g.scale(g.dye,matrix))
    g.set('Specular IOR Level',.176)
    g.set('Roughness',.853+.073*rake)
    g.bump(.471*rake+1.73*sand+.226*dust+.392*shell,.00144,.63)


def granite(g):
    x,y=g.projected()
    p=g.xyz(x,y,0.)
    grain=g.variance(p,181.,1.39)
    mottling=g.variance(p,38.)
    wear=g.variance(g.xyz(3.*x,40.*y,0.),1.)
    cell=g.node('ShaderNodeTexVoronoi',p,title='Granite chips')
    cell.inputs['Scale'].default_value=28.
    chip=g.signal(cell.outputs['Distance']).ramp(.37,.16)
    grit=(grain+.18*mottling).ramp(.191,.34)
    g.set('Base Color',g.scale(g.dye,.748+.98*grain+.263*chip+.39*wear+.41*grit+.51*mottling))
    g.set('Roughness',.823-.073*chip)
    g.bump(.406*chip+2.11*grain+.68*mottling,.00169,.68)


def asphalt(g):
    x,y,_=g.split(g.p)
    p=g.xyz(x*.69,y*1.57,0.)
    verge=abs(y-13.741).min(abs(y-6.495)).ramp(.93,.032)
    grain=g.variance(g.p,182.)
    weather=g.noise(p,1.)+.34*g.variance(p,3.68)+.074*grain
    wet=(weather+.21*verge).ramp(.652,.722).named('Puddles at the kerb')
    seam=g.node('ShaderNodeTexVoronoi',g.p,feature='DISTANCE_TO_EDGE')
    seam.inputs['Scale'].default_value=2.42
    cracks=g.signal(seam.outputs['Distance']).ramp(.001,.014)
    wear=g.variance(g.p,71.)
    center=(4.115*abs(((x+.891)/4.115).fract()-.5)-1.042).max(abs(y-10.12)-.066)
    cross=(.946*abs((x/.946).fract()-.5)-.246).max(abs(y-10.12)-3.387).max(abs(x+12.711)-2.76)
    parking=(abs(y-8.44)-.041).max(5.178*abs(((x-1.501)/5.178).fract()-.5)-.449)
    paint=(center.min(cross).min(parking)+.019*wear).ramp(.006,-.006)*wear.ramp(-.363,-.016)
    # The low sun grazes the aggregate. Loose grit and irregular
    # quartz chips give way to the polished wheel tracks.
    wide=g.variance(g.p,14.7)
    stones=g.noise(g.p,439.,1.)
    grit=g.variance(g.xyz(x*179.,y*223.,0.),1.,1.3)
    flint=(grit+.239*wear).ramp(.118,.319).named('Quartz chips')
    wheel=abs(abs(y-10.34)-.832).ramp(.154,.032)
    tyre=wheel*g.noise(g.xyz(2.1*x,37.*y,0.),1.)
    pigment=(.458+.54*wide+.924*grit+.64*grain+.135*cracks+.436*wear).max(.076)
    chips=g.scale((.149,.133,.117),flint*(.19+.812*stones))
    matrix=g.vec('ADD',g.scale(g.dye,pigment),chips)
    dry=g.scale(matrix,(1.-.433*wet)*(1.-.219*tyre))
    line=g.scale((.502,.443,.354),.81+.25*stones+.26*grain)
    g.set('Base Color',g.mix(paint,dry,line))
    g.set('Specular IOR Level',.116+.123*wet)
    g.set('Roughness',.821-wet*.592-.057*tyre)
    g.set('Coat Weight',wet)
    g.set('Coat IOR',1.333)
    g.set('Coat Roughness',.062)
    rough=2.6*grit+.617*stones+1.6*wide+1.379*cracks+1.1*paint
    g.bump(rough*(1.-.941*wet)+wet*(.563*wide+.068*grain),.00146,.77)


def leaf(g):
    x,y,_=g.split(g.pattern)
    u=abs(x)
    midrib=u.ramp(.036,.003)*y.ramp(1.11,.316)
    fork=abs(y-.092-u*1.31)
    minor=abs((6.1*(y-.49*u)+.13).fract()-.5)
    veins=(midrib+.728*fork.ramp(.023,.005)+.66*minor.ramp(.095,.02)).min(1.)
    pulp=g.variance(g.xyz(x,y,0.),11.32)
    tone=g.scale(g.dye,.993+.286*veins+.417*pulp)
    g.set('Base Color',tone)
    # A small amount of light transmitted from the outer canopy. The
    # emission slot is excluded from the light tree to avoid mutual glow.
    g.set('Emission Color',tone)
    g.set('Emission Strength',.156)
    g.set('Roughness',.66)
    g.bump(.74*veins+.8*pulp,.00097,.54)
    scatter=g.node('ShaderNodeBsdfTranslucent',g.scale(tone,1.68))
    return g.node('ShaderNodeMixShader',.307,g.shader.outputs[0],scatter.outputs[0]).outputs[0]


def crust(g):
    x,y,incision=g.split(g.pattern)
    p=g.xyz(x,y,0.)
    flour=g.variance(p,.091)
    coarse=g.variance(p,.391)
    bubbles=g.noise(p,1.019).ramp(.241,.103)
    score=(incision+.43*coarse).ramp(.12,.749)
    dust=(flour+.53*coarse).ramp(.086,.314)
    hue=g.scale(g.dye,1.+.42*coarse+.312*flour-.47*bubbles)
    hue=g.mix(score,hue,(.98,.672,.278,1.))
    g.set('Base Color',g.mix(.727*dust,hue,(.813,.655,.479,1.)))
    g.set('Roughness',.538+.31*dust)
    g.bump(.85*coarse+1.48*flour-.821*bubbles-2.*score,.00143)

def highrise(g,curtain):
    # A continuous grid around the four faces of each office block. Floor
    # and suite coordinates are in the exported mesh. The white-noise
    # address makes every bank of blinds reproducible across frames.
    x,y,key=g.split(g.pattern,'Floor and suite')
    u,v=x.fract(),y.fract()
    address=g.xyz(x.floor(),y.floor(),key)
    office=g.signal(g.node('ShaderNodeTexWhiteNoise',address).outputs['Value'])
    sill=abs(u-.5)
    edge=(.5-sill-(.046 if curtain else .195)).min(.5-abs(v-.5)-(.094 if curtain else .157))
    pane=edge.ramp(-.024,.024)
    surround=edge.ramp(-.087,-.071)
    wall=g.scale(g.dye,.926+.32*office)
    masonry=g.mix(surround,wall,g.scale(wall,.37))
    blinds=(v-office).ramp(.024,-.018)
    bars=abs(u-.5).ramp(.013,.036)
    room=g.mix(blinds,(.019,.031,.044,1.),(.133,.146,.163,1.))
    room=g.scale(room,.67+.34*bars)
    g.set('Base Color',g.mix(pane,masonry,room))
    g.set('Metallic',pane*(.51 if curtain else .21))
    g.set('Roughness',.772-.55*pane)
    g.set('Coat Weight',pane)
    g.set('Coat Roughness',.141)
    g.set('Emission Color',(1.,.54,.212,1.))
    g.set('Emission Strength',pane*office.ramp(.889,.935)*.301)
    g.bump(surround-.7*pane,.017,.21)


def tenement(g):
    x,y,style=g.split(g.pattern)
    height=y+.09*(style-.5)*(x-.5)
    slats=style.ramp(.21,.74)
    opening=(height+slats).ramp(1.237,.467)
    sash=abs(abs(x-.5)-.193).ramp(.023,.004).max(abs(y-.706).ramp(.028,.008))
    light=g.signal(g.node('ShaderNodeAttribute',attribute_name='Curtain light').outputs['Fac'])
    thin=.688+.312*(18.*y).fract().ramp(.23,.58)
    bed=g.mix(opening,g.scale(g.dye,thin),g.scale(g.dye,.624+.238*y))
    g.set('Base Color',g.mix(sash,bed,(.017,.024,.027,1.)))
    # Colour from the blinds comes through the glass separately
    # from the reflection of the apartment opposite.
    glow=g.scale((1.,.556,.184),light*(.414*thin-.102*opening))
    inner=g.vec('ADD',g.scale(bed,.219),(.029,.024,.038))
    g.set('Emission Color',g.vec('ADD',glow,inner))
    g.set('Emission Strength',1.-.961*sash)
    g.set('Coat Weight',1.-sash)
    g.set('Coat Roughness',.151)
    g.set('Roughness',.276)


def glazing(g):
    # One sheet has no second interface. A thin reflective layer over a
    # clear transmission avoids sending a ray through a solid house of glass.
    var=g.variance(g.p,37.)
    g.set('Roughness',.063+.04*var)
    g.set('Base Color',(.148,.221,.309,1.))
    g.set('Metallic',.93)
    g.bump(var,.000234,.25)
    fresnel=g.node('ShaderNodeFresnel')
    fresnel.inputs['IOR'].default_value=1.46
    amount=.017+.891*g.signal(fresnel.outputs[0])
    path=g.node('ShaderNodeLightPath')
    amount=amount*(1.-g.signal(path.outputs['Is Shadow Ray']))
    clear=g.node('ShaderNodeBsdfTransparent',(.978,.989,.992,1.))
    return g.node('ShaderNodeMixShader',amount,clear.outputs[0],g.shader.outputs[0]).outputs[0]


def backed_glass(g):
    # Unlike the display bays, the entrance lights sit on a brass plate.
    # Keep the dark silver backing between the brass and the street.
    grain=g.variance(g.p,34.)
    g.set('Base Color',g.scale(g.dye,.198+.081*grain))
    g.set('Roughness',.178+.071*grain)
    g.set('Metallic',.48)
    g.set('Coat Weight',.91)
    g.set('Coat Roughness',.187)
    g.bump(g.variance(g.p,7.)+.38*grain,.00043,.31)


def neighbouring_windows():
    # Six panes per window. Fit the lower lights inside the sliding
    # frames and set the three fixed lights back into their own rebate.
    g=Surface('Neighbouring windows')
    x,y,z=g.split(g.p)
    rough=g.variance(g.p,124.,1.77)
    wave=g.variance(g.xyz(2.7*x,.01*y,4.46*z),1.)
    wash=(g.variance(g.xyz(39.*x,.07*y,2.5*z),1.)+.36*rough).ramp(.108,.264)
    g.set('Base Color',(.834,.926,1.,1.))
    g.set('Metallic',1.)
    g.set('Roughness',.035+.089*wash+.042*rough)
    g.bump(.68*wave+.051*wash+.012*rough,.0048,.73)
    edge=g.node('ShaderNodeFresnel')
    edge.inputs['IOR'].default_value=1.521
    weight=.091+.904*g.signal(edge.outputs[0])+.027*wash
    ray=g.node('ShaderNodeLightPath')
    weight=weight*(1.-g.signal(ray.outputs['Is Shadow Ray']))
    through=g.node('ShaderNodeBsdfTransparent',g.mix(wash,(.971,.981,.991,1.),(.932,.925,.894,1.)))
    shade=g.node('ShaderNodeMixShader',weight,through.outputs[0],g.shader.outputs[0])
    window=g.finish(shade.outputs[0])
    for storey in range(-2,4):
        for col in range(-2,3):
            if col==0 and storey in (-1,0):
                continue
            tag=str(storey+3)+chr(67+col)
            bay=bpy.data.objects['Bay '+tag]
            points=[]
            faces=[]
            for i in (-1,0,1):
                for is_upper in (False,True):
                    x=-.75+3*col+(.5795 if is_upper else .581)*i
                    w=.2625 if is_upper and i else .269 if is_upper else .257
                    y,lo,hi=(2.606,1.831,2.251) if is_upper else (2.581,.975,1.755)
                    k=len(points)
                    points.extend((x+u,y,3.2*storey+v) for u,v in (
                        (-w,lo),(-w,hi),(w,hi),(w,lo)))
                    faces.append((k,k+1,k+2,k+3))
            mesh=bpy.data.meshes.new('Glass in '+tag)
            mesh.from_pydata(points,[],faces)
            mesh.update()
            mesh.materials.append(window)
            obj=bpy.data.objects.new(mesh.name,mesh)
            bay.users_collection[0].objects.link(obj)
            obj.parent=bay
            obj.display_type='WIRE'
    return window


def showcases():
    shop=bpy.data.objects['Bakery']
    g=Surface('Shop window')
    grain=g.variance(g.vec('MULTIPLY',g.p,(1.,1.,.217)),142.)
    bow=g.variance(g.p,3.27)
    film=(grain+.57*bow).ramp(.047,.307).named('Dust at the glass')
    g.set('Base Color',(.847,.916,1.,1.))
    g.set('Metallic',1.)
    g.set('Roughness',.052+.133*film)
    g.bump(bow+.031*grain,.0027,.38)
    fresnel=g.node('ShaderNodeFresnel')
    fresnel.inputs['IOR'].default_value=1.502
    mix=.019+.813*g.signal(fresnel.outputs[0])+.027*film
    path=g.node('ShaderNodeLightPath')
    light=mix*(1.-g.signal(path.outputs['Is Shadow Ray']))
    thin=g.node('ShaderNodeBsdfTransparent',g.mix(film,(.983,.989,.996,1.),(.954,.938,.912,1.)))
    shade=g.node('ShaderNodeMixShader',light,thin.outputs[0],g.shader.outputs[0])
    window=g.finish(shade.outputs[0])
    # Match arcade.hpp's reveal, transom and moulding. Leave the uprights
    # clear of the reflective surface. The +Y normal faces the pavement.
    points=[]
    faces=[]
    for j in range(-2,3):
        k=len(points)
        x=-3.931+1.571*j
        points.extend((x+u,2.612,-9.45+z) for u,z in (
            (-.741,.729),(-.741,2.087),(.741,2.087),(.741,.729)))
        faces.append((k,k+1,k+2,k+3))
    mesh=bpy.data.meshes.new('Shop glazing')
    mesh.from_pydata(points,[],faces)
    mesh.update()
    mesh.materials.append(window)
    obj=bpy.data.objects.new('Shop glazing',mesh)
    shop.users_collection[0].objects.link(obj)
    obj.parent=shop
    obj.display_type='WIRE'
    return window


def enamelled(g):
    grain=g.variance(g.p,4.63)
    g.set('Base Color',g.vec('MULTIPLY',g.dye,(1.32,1.29,1.31)))
    g.set('Metallic',.228)
    g.set('Roughness',.413+.13*grain)
    g.set('Coat Weight',.282)
    g.set('Coat Roughness',.338)
    g.bump(grain,.0005,.24)


def metal(g,brass):
    stain=(g.noise(g.p,7.41)+.44*g.variance(g.p,49.)).ramp(.523,.721)
    rust=(.045,.19,.16,1.) if brass else (.207,.063,.028,1.)
    g.set('Base Color',g.mix(.383*stain,g.dye,rust))
    g.set('Metallic',.921-.413*stain)
    g.set('Roughness',.308+.413*stain)
    g.bump(.74*stain+.29*g.variance(g.p,136.),.00044,.38)


def bark(g):
    u,v,_=g.split(g.pattern)
    p=g.xyz(.0187*u,.00786*v,0.)
    speck=g.noise(p,3.17,distortion=1.7)
    flake=speck.ramp(.516,.594)
    groove=g.variance(g.vec('MULTIPLY',p,(6.5,2.3,0.)),1.)
    base=g.scale(g.dye,.762+.473*groove+.26*speck)
    g.set('Base Color',g.mix(.431*flake,base,(.425,.398,.284,1.)))
    g.set('Roughness',.847)
    g.bump(1.66*flake-2.61*groove+5.76*g.variance(p,.537),.0017,.61)


def other(g,kind):
    g.set('Base Color',g.dye)
    if kind==4:
        g.set('Anisotropic',.41)
        g.set('Roughness',.321)
    elif kind in (6,8,16,29,31):
        g.set('Roughness',.767)
        g.set('Sheen Weight',.183)
        g.bump(g.variance(g.p,481.),.00038)
    elif kind==9:
        p=g.vec('MULTIPLY',g.p,(1.,1.,.138))
        grain=g.variance(p,89.)
        g.set('Base Color',g.scale(g.dye,.986+grain*.291))
        g.set('Roughness',.469)
        g.bump(grain,.00073)
    elif kind==11:
        g.set('Coat Weight',.41)
        g.set('Coat Roughness',.18)
        g.set('Roughness',.311)
    elif kind==12:
        g.set('Emission Color',g.dye)
        g.set('Emission Strength',3.1)
    elif kind==13:
        g.set('Roughness',.101)
        g.set('Metallic',.372)
        g.set('Coat Weight',.82)
        g.set('Coat Roughness',.091)
    elif kind==24:
        g.set('Roughness',.62)
        translucent=g.node('ShaderNodeBsdfTranslucent',g.dye)
        return g.node('ShaderNodeMixShader',.246,g.shader.outputs[0],translucent.outputs[0]).outputs[0]
    return None


SLAB,DOOR,BRIDGE,OUTSIDE,QUAY,LEAF,POLE,SHEET,SKYLINE,PAINTED,HILLS=range(-21,-10)
NAMES={
    0:'Paint',4:'Dark curls',6:'Knitting',8:'Jersey',9:'Joinery',10:'Brass',11:'Enamel',
    12:'Window light',13:'Tinted glass',14:'Paper',16:'Velvet',19:'Blinds',20:'Limestone',
    21:'Paving',22:'Ironwork',23:'Crust',24:'Leaves',25:'Fired clay',26:'Wet asphalt',
    29:'Canvas',31:'Flight feathers'
}


def prepare(name,v):
    # Preserve the lamp colour in the rooms with the blinds drawn. The
    # native renderer carries a room flag in bit five of the material.
    interior=(v[:,3].astype('i4')&32)!=0
    v[interior,8:11]*=(.789,.823,.87)
    v[:,3]%=32


def surfaces(name,mesh,v,q,surface):
    where=family(name,False)
    if where in (HOME,FURNITURE):return
    select=surface[:,0]!=18
    surface[select,1]=OUTSIDE
    surface[select,2]=0.
    kind=surface[:,0]
    if name=='Walk-ups':
        block=(kind==25)&(np.abs(v[q[:,0],0]+20211)<1.51)
        surface[block,1]=PAINTED
        mesh.attributes.new('Curtain light','FLOAT','POINT').data.foreach_set('value',v[:,15].copy())
    if name=='City and quays':
        surface[(kind==19)|(kind==26),1]=SKYLINE
    if where==PORT:
        surface[(kind==20)|(kind==21),1]=QUAY
    if name=='Suspension bridge':surface[kind==22,1]=BRIDGE
    if name=='Hills':surface[:,1]=HILLS
    if name.startswith('Glass '):surface[kind==13,1]=SHEET
    if name=='Bakery':surface[kind==13,1]=DOOR
    if name=='Pavement':surface[kind==20,1]=SLAB
    if where==GREEN:
        surface[kind==24,1]=LEAF
        surface[v[q[:,0],11]==-12,1]=POLE
    if where==GREEN or name in ('Walk-ups','City and quays','Bakery','Hills'):
        layer=mesh.attributes.new('Pattern','FLOAT_VECTOR','POINT')
        layer.data.foreach_set('vector',v[:,12:15].copy().ravel())


def material(folder,key):
    kind,variant,_=key
    if variant>HILLS:
        return set_design.material(folder,key)
    title={LEAF:'Leaf veins',POLE:'Plane bark',QUAY:'Tideline',PAINTED:'Three swifts',
           HILLS:'Headlands',SHEET:'Thin glazing',DOOR:'Painted doorway glass',
           SLAB:'Flagstones',BRIDGE:'Green paint over steel'}.get(variant,NAMES[kind])
    if variant==SKYLINE:
        title='Office windows' if kind==19 else 'Warehouse windows'
    g=Surface(title)
    shade=None
    if variant==LEAF:shade=leaf(g)
    elif variant==POLE:bark(g)
    elif variant==BRIDGE:enamelled(g)
    elif variant==SHEET:shade=glazing(g)
    elif variant==DOOR:backed_glass(g)
    elif variant==SKYLINE:highrise(g,kind==19)
    elif variant==HILLS:
        level=g.split(g.pattern)[2]
        g.set('Base Color',g.mix(.5*level,(.133,.119,.178,1.),(.315,.244,.38,1.)))
    elif kind==25:clay(g,variant==PAINTED)
    elif kind==26:asphalt(g)
    elif variant==SLAB:flags(g)
    elif kind==21 and variant==OUTSIDE:granite(g)
    elif kind in (20,21):limestone(g,variant==QUAY)
    elif kind in (10,22):metal(g,kind==10)
    elif kind==19:tenement(g)
    elif kind==23:crust(g)
    else:shade=other(g,kind)
    # Pigments read through the film transform before export. In AgX,
    # keep a warm mortar line and the enamel distinct from the timber.
    tint={'Fired clay':(.989,1.098,1.174),'Limestone':(1.189,1.17,1.098),
          'Joinery':(1.13,1.14,1.17),'Brass':(1.47,1.34,1.13),
          'Blinds':(1.317,1.318,1.318),'Enamel':(.943,1.174,1.218),
          'Leaf veins':(1.243,1.263,1.11)}
    if title in tint:
        base=g.pins['Base Color']
        colour=g.vec('MULTIPLY',base.links[0].from_socket,tint[title])
        colour.node.label='Morning pigment'
        g.link(colour,base)
    return g.finish(shade)
