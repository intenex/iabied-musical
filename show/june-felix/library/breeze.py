"""Outdoor deformation in ordinary Blender geometry modifiers.

Match street.metal and harbour.metal in metres. Right in the source is
+X here, up is +Z, and the harbour is in the positive Y direction.
"""

import bpy
import numpy as np

from fields import Motion
from rigging import up


def planes(obj,v):
    g=Motion(obj,'Plane trees · Gust and flutter')
    x,z,y=g.split(g.point,'Street coordinates')
    z=-z
    t=g.seconds
    front=1.317*t-.923*x+.437*z
    wake=2.163*t-.781*y+1.416*z
    gust=(front.sin()+.421*(.412*front+2.751).sin()).named('Gust')
    load=y.ramp(-8.3,.9)
    flex=y.ramp(-7.,-2.)
    dx=load*(31*gust+8*wake.sin())+flex*5.1*(front+3*y).cos()
    dy=load*1.61*wake.sin()+flex*4.1*(wake+x).sin()
    dz=load*11*(.947*front-2.).sin()+flex*5.72*(1.9*front+y).sin()
    blade=(v[:,11]==-11)*np.maximum(0.,v[:,13])
    flutter=g.attribute('Reach from stem',blade)
    normal=g.attribute('Face of leaf',up(v[:,4:7],1.))
    ripple=(5.947*t-4.77*x+3.03*z).sin()+.37*(8.14*t+7.97*y).sin()
    shake=g.scale(normal,flex*flutter*ripple*9.47)
    g.finish(g.scale(g.vec('ADD',g.xyz(dx,-dz,dy),shake),.001),g.attribute('In the wind',v[:,11]<=-10.9))


def promenade(obj,v):
    g=Motion(obj,'Embankment · Wind off the river')
    x,z,y=g.split(g.point)
    z=-z
    t=g.seconds
    h=g.attribute('Flexibility',np.where(v[:,11]==-23,v[:,15],0.))
    gust=(.427*x+.113*z-2.14*t).sin()
    wind=(.53*x-.052*z-2.693*t).sin()
    flutter=(4.5*y+2.814*x-4.14*t).sin()
    arc=g.xyz(46*gust+23*wind+14*flutter,-17*wind-11*flutter,8*gust+6*flutter)
    g.finish(g.scale(arc,h*.001))


def mooring(obj,v,anchor):
    # An eye at each end of the hawser. Let one end follow the rail as
    # the lighter heaves. The other eye stays around the landward post,
    # even if an animator changes the motion of the hull or moves the cleat.
    g=Motion(obj,'Lighter · Spring lines')
    ref=g.reference(anchor)
    pts=up(v[:,12:15])-np.array(anchor.location)
    target=g.attribute('To bollards',pts)
    turn=g.node('FunctionNodeRotateVector',target,ref['Rotation'])
    shore=g.vec('ADD',turn.outputs[0],ref['Location'])
    weight=g.attribute('Shore weight',np.where(v[:,11]==-27,v[:,15],0.))
    g.finish(g.scale(g.vec('SUBTRACT',shore,g.point),weight),weight)


def ferry(obj,v,tide):
    g=Motion(obj,'Ferry · Passengers, pennant and bow wave')
    t=g.seconds
    u,b,c=g.split(g.attribute('Pattern',v[:,12:15]))
    seed=g.attribute('Phase',v[:,15])
    kind=g.attribute('Fitting',v[:,11])
    def mask(tag):
        return g.math('COMPARE',kind,float(tag),.125)
    # The passengers turn from their necks. The angle varies by seat.
    phase=t*(.617+.042*seed)+5.34*seed
    yaw=.271*phase.sin()+.061*(phase*3.628).cos()
    dx=yaw.cos()*u+yaw.sin()*c-u
    dz=yaw.sin()*u-yaw.cos()*c+c
    people=g.scale(g.xyz(dx,dz,0.),.001*mask(-33))
    # The seam on the hoist stays at the staff.
    a=u*7.63-.179*b-9.23*t
    d=u*13.25+1.38*b-13.91*t
    flag=g.xyz(0.,-.143*a.sin()-.066*d.sin(),.013*a.sin()+.045*d.cos())
    flag=g.scale(flag,u*u*mask(-31))
    # Droplets follow ballistic paths. Keep the mean waterline level
    # in world space while the packet rolls and pitches through the swell.
    spray,surge=mask(-37),mask(-36)
    age=(t/b+u).fract()*b
    k=(41.6*u+9.28*b-14.71*t).sin()
    j=(24.8*u-6.19*b-9.36*t).sin()
    dy=surge*c*(.102*k+.064*j)+spray*(4.905*age*(b-age)-.116)
    water=g.xyz(-seed*age*spray,-surge*seed*c*(.117*k+.091*j)-spray*c*age,dy)
    level=g.reference(tide)
    up_axis=g.node('FunctionNodeRotateVector',(0,0,1),level['Rotation']).outputs[0]
    p=g.vec('ADD',g.point,water)
    height=g.vec('DOT_PRODUCT',up_axis,g.vec('SUBTRACT',p,level['Location']))
    original=g.split(p)[2]
    water=g.vec('ADD',water,g.scale(up_axis,(original-height)*(spray+surge)))
    g.finish(g.vec('ADD',g.vec('ADD',flag,people),water),g.math('LESS_THAN',kind,-30.5))


def pivot(group,name,where):
    marker=bpy.data.objects.new(name,None)
    marker.empty_display_type='CIRCLE'
    marker.empty_display_size=.7
    group.objects.link(marker)
    marker.location=where
    return marker


def fit(folder,group):
    from make_cast import part
    for name,fn in (('Plane trees',planes),('Embankment',promenade),('Lighter',mooring),('Ferry',ferry)):
        obj=bpy.data.objects[name]
        v,_,_=part(folder/'objects'/(name+'.jfm'))
        options=[]
        if name=='Lighter':
            options.append(pivot(group,'Moorings',(-287.,330.46,-11.82)))
        if name=='Ferry':
            options.append(pivot(group,'Waterline',(0.,228.,-11.82)))
        fn(obj,v,*options)
