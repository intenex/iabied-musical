#pragma once
#include "photography.hpp"

namespace jf::curtain {
inline constexpr float ADA_CHIN=.30f;        // radians: how far her chin comes down again as she looks up at the window from the street
// The active target is different for the answer to Ada, their glance
// at each other, and the bows to the house. Drive the last part of the
// turn from the eyes. Use the same angular controls as the studio rig.
inline P directionTo(const Pose& p,Role r,V target){
    Frame f=p.skull(r);
    V ray=unit(target-f.at({0,0,66}));
    return {atan2f(dot(ray,f.x),dot(ray,f.z)),asinf(std::clamp(dot(ray,unit(f.y)),-1.f,1.f))};
}
inline void attend(Action& a,Role who,V target,float neck,float glance){
    if(neck<=0&&glance<=0)return;
    Pose& p=a.actor[who];
    auto& eye=p.e;
    P wanted=directionTo(p,who,target);
    float yaw=std::clamp(wanted.x-.256f*tanhf(wanted.x*3.669f),-.572f,.572f);
    float pitch=std::clamp(wanted.y-.195f*tanhf(wanted.y*4.831f),-.514f,.348f);
    Frame& h=p.bone[HEAD];
    h=h.turn(Y,yaw*neck).turn(X,-pitch*neck);
    P angles=directionTo(p,who,target);
    eye.gazeX=mix(eye.gazeX,std::clamp(gazeYaw*angles.x,-.322f,.322f),glance);
    eye.gazeY=mix(eye.gazeY,std::clamp(gazePitch*angles.y,-.277f,.284f),glance);
}
inline void attention(Action& a,const Camera& camera){
    auto& e=camera.edit;
    float t=a.time;
    if(t>16.81f&&t<21.3f){
        attend(a,OKAFOR,camera.cover(a).eye-Y*794,.79f*bump(16.86f,17.72f,20.791f,21.3f,t),
                                        .914f*bump(16.844f,17.54f,20.96f,21.3f,t));
    }
    if(t>=21.3f&&t<29){
        float shift=.681f*ss(23.4f,23.61f,t)-.509f*ss(24.92f,25.09f,t);
        V interest=mix(a.eyes(JUNE),a.eyes(FELIX),.147f+shift);
        // Her eyes do much of the looking up: with her head any further back the shot is of the underside of her chin.
        auto& head=a.actor[ADA].bone[HEAD];
        head=head.turn(X,ADA_CHIN*bump(21.62f,22.6f,27.9f,29.f,t));
        attend(a,ADA,interest,.42f*bump(21.711f,22.549f,27.94f,28.98f,t),
                          .876f*bump(21.44f,22.058f,27.83f,28.95f,t));
    }
    if(t<20.85f||t>=e.lift+2)return;
    V house=camera.cover(a).eye;
    // Small fixation changes within a face, carried through a long hold.
    float drift=3.5f*sinf(5.21f*t);
    if(t>e.child()&&t<e.toast()){
        float wave=bump(.23f,1.11f,3.61f,4.327f,t-e.child());
        attend(a,ADA,house+V{drift,31,0},.721f*wave,.912f*wave);
    }
    if(t>e.toast()&&t<e.company()){
        float toast=bump(.51f,1.471f,3.78f,4.948f,t-e.toast());
        attend(a,OKAFOR,house+V{drift,14,0},.446f*toast,.728f*toast);
    }
    V eyes[]={a.eyes(JUNE),a.eyes(FELIX)};
    for(Role who:{JUNE,FELIX}){
        float time=t-(who==JUNE?.23f:0);
        float down=bump(20.86f,22.166f,34.419f,35.424f,time);
        V pupil=t<21.3f?school+Y*1037:a.eyes(ADA);
        attend(a,who,pupil,.987f*down,.992f*down);
        float share=bump(35.341f,36.137f,36.973f,37.517f,time);
        float lead=bump(35.327f,35.813f,36.989f,37.38f,time);
        float again=bump(2.888f,3.906f,5.6f,6.581f,time-e.company());
        V other=eyes[who==JUNE?1:0]+V{drift,3,11};
        attend(a,who,other,.976f*share+.918f*again,lead+again);
        auto& actor=a.actor[who];
        actor.convergence=mix(actor.convergence,.185f,down);
        actor.convergence=mix(actor.convergence,.841f,share+again);
        float bow=bump(37.806f,38.682f,41.572f,42.45f,t);
        float wave=bump(e.company(),e.company()+.781f,e.company()+2.714f,e.company()+3.29f,time);
        V mark=house+V{drift,14,0};
        attend(a,who,mark,.714f*bow+.671f*wave,.922f*bow+.92f*wave);
    }
}
} // namespace jf::curtain
