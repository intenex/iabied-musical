#pragma once
#include "cast.hpp"

namespace jf::curtain {
// Return the previous blocking to a relaxed arm, carrying the hand in
// chest space. Pose individual digits relative to their own wrist.
inline void arm(Pose& p,const Pose& rest,int hand){
    const Frame& f=rest.bone[CHEST];
    Frame now=p.bone[CHEST];
    auto turn=[&](V v){return now.dir({dot(f.x,v),dot(f.y,v),dot(f.z,v)});};
    int base=hand?UPPER_R:UPPER_L;
    auto& shoulder=p.bone[base];
    auto pivot=[&](V v){return shoulder.o+turn(v-rest.bone[base].o);};
    for(int j=base+1;j<base+3;j++){
        auto b=rest.bone[j];
        p.bone[j]={pivot(b.o),turn(b.x),turn(b.y),turn(b.z)};
    }
    for(int j=0;j<5;j++)for(int k=0;k<4;k++){
        auto q=rest.finger[hand][j][k];
        p.finger[hand][j][k]=four(pivot(q.xyz),q.w);
    }
}

// A wave has three nested arcs. The hand goes out before it comes up,
// the fingers lag behind the wrist and the thumb opens last. Keep the
// pole of the elbow in a consistent plane as the palm turns over.
inline void greeting(Pose& p,int hand,float weight,float cycles,V centre,V out,V towards,float lift,float swing){
    if(weight<=0)return;
    float side=hand?-1.f:1.f,angle=cycles*tau;
    float sway=sinf(angle-.71f)+.13f*sinf(angle*2-.85f);
    V arc=out*43+towards*84;
    V target=centre+out*(swing*sway)+Y*(lift+9*sinf(2*angle-.17f))
            +towards*(13*cosf(angle))+arc*(4*(1-weight));
    Frame palm=Frame::look(target,Y,-towards)
        .turn(Y,side*(.318f*sinf(angle-1.25f)+.047f*sinf(2*angle)))
        .turn(X,-.208f+.047f*sinf(2*angle+.35f))
        .turn(Z,side*(.103f+.079f*cosf(angle-.43f)));
    Gesture g(p,hand);
    arcSolve(g,palm,weight,out*.64f-Y*.85f+towards*.15f,towards);
    for(int j=0;j<4;j++){
        float trail=angle-1.64f-.127f*j;
        studio::open(g,j,ss(.04f,.955f,weight),{side*((j-1.43f)*.112f+.026f*sinf(trail)),
            -.104f+.061f*sinf(trail),1});
    }
    studio::open(g,4,ss(.142f,1,weight),{-.693f*side,-.183f,.816f});
}

// An inside pull, then a loose hold of the hall-side handle. The door
// closer takes over when Felix lets go. Solve shoulder reach first so
// the fingertips do not slide while the door is swinging.
inline void lever(Action& a,bool hall){
    float t=a.time;
    float weight=hall?bump(4.81f,5.244f,7.893f,8.522f,t):bump(1.763f,2.269f,2.534f,3.013f,t);
    if(weight<=0)return;
    Pose& p=a.actor[FELIX];
    // Let the arm decelerate along the arc after it loses contact.
    float follow=hall?std::max(a.door,.95f):std::min(a.door,.229f);
    Frame local=hall?outsideLever(follow):entranceHinge(follow).offset({737,917,81}).turn(Y,pi);
    float free=1-(hall?bump(5.06f,5.39f,7.744f,8.039f,t):bump(2.147f,2.328f,2.497f,2.699f,t));
    float rise=24*free;
    float draw=19*free+(hall?38*ss(7.86f,8.23f,t):38*ss(2.52f,2.765f,t));
    V wrist={1,44+rise,-68-draw};
    Frame goal=local*Frame::look(wrist,Z-.295f*Y,Y);
    auto& shoulder=p.bone[UPPER_L];
    auto& elbow=p.bone[ELBOW_L];
    float reach=len(elbow.o-shoulder.o)+len(p.bone[WRIST_L].o-elbow.o)-8;
    V pivot=p.bone[HIPS].o;
    for(int k=0;k<5;k++){
        V ray=goal.o-shoulder.o;
        if(len(ray)<=reach)break;
        V dir=unit(ray),lever=shoulder.o-pivot;
        V axis=unit(cross(lever,dir));
        float turn=std::min(.076f,(len(ray)-reach)/std::max(1.f,dot(cross(axis,lever),dir)));
        studio::carry(p,studio::about(pivot,Frame{}.turn(axis,turn*weight)),SPINE,WRIST_R);
    }
    Gesture g(p,0);
    V pole=hall?V{-.79f,-.77f,-.46f}:V{.12f,-.96f,-.82f};
    g.solve(goal,weight,pole);
    auto bend=[&](int j,V a,V b,V c,V d){
        auto point=[&](V v){return goal.local(local.at(v));};
        g.shape(j,weight,point(a),point(b),point(c),point(d));
    };
    for(int j=0;j<4;j++){
        float x=-26.1f+j*17.3f,z=j==3?6:0;
        bend(j,V{x,28+rise,-3-z-draw},V{x,10+rise+13*free,22-z*.43f-draw},
             V{x,-12+rise+31*free,20+24*free-z*.42f-draw},
             V{x,-22+rise+39*free,5+53*free-draw});
    }
    bend(4,V{-20,25+rise,-53-draw},V{-28,12+rise,-34-draw},
         V{-31,-5+rise,-25-draw-7*free},V{-27,-18+rise,-14-draw-15*free});
}

inline Frame orient(Frame from,Frame aim,float w){
    auto q=[](Frame b){return simd_quaternion(simd_matrix(b.x,b.y,b.z));};
    auto r=simd_slerp(q(from),q(aim),w);
    return {from.o,simd_act(r,X),simd_act(r,Y),simd_act(r,Z)};
}

struct Blocking {
    const Action table,window;
    explicit Blocking(const Take& take):table(take.sec(3.49f)),window(take.sec(31.46f)){}

    void goodbye(Action& a)const{
        float t=a.time;
        Pose& j=a.actor[JUNE];
        Pose& f=a.actor[FELIX];
        Pose& child=a.actor[ADA];
        float hello=bump(2.59f,3.9f,6.32f,8.54f,t);
        if(hello>0){
            float watch=bump(3.14f,4.21f,4.54f,5.58f,t);
            float hand=bump(3.773f,4.316f,4.956f,5.601f,t);
            // The near hand reads in profile. The far hand stays by
            // the mug rather than crossing the silhouette of her bun.
            float hands=bump(2.627f,3.52f,5.674f,7.075f,t);
            for(int side=0;side<2;side++)if(hands>0){
                Pose still=j;
                arm(still,table.actor[JUNE],side);
                Gesture original(j,side),target(still,side);
                Frame goal=target.wrist;
                goal.o.y+=58*4*(1-hands)*hands;
                original.solve(goal,hands,target.elbow.o-still.bone[side?UPPER_R:UPPER_L].o);
                for(int d=0;d<5;d++)for(int k=0;k<4;k++){
                    auto& pt=original.finger[d][k];
                    V local=target.wrist.local(target.finger[d][k].xyz);
                    pt.xyz=mix(pt.xyz,original.wrist.at(local),hands);
                }
            }
            float nod=bell((t-4.73f)/.197f);
            float yaw=1.501f+1.186f*watch+.034f*cosf(t*4.8f);
            auto& head=j.bone[HEAD];
            Frame pose=Frame{}.turn(Y,yaw).turn(X,.109f+.069f*watch+.094f*nod).turn(Z,.088f*hand);
            head=orient(head,pose,hello);
            greeting(j,0,hand,(t-4.128f)*1.491f,V{-583,974,-299},-Z,unit(V{.309f,0,-1}),22,43);
            auto& e=j.e;
            e.gazeX=mix(e.gazeX,.133f*watch-.179f*ss(4.271f,4.783f,t),hello);
            e.gazeY=mix(e.gazeY,-.071f+.058f*nod,hello);
            e.smile=.36f*hello+.409f*hand;
            e.jaw+=.041f*hello+.153f*hand;
            e.cheek=.43f*e.smile;
            e.squint=.096f*hand+.167f*nod;
            e.inner=.148f*hello+.209f*bell((t-4.055f)/.333f);
            e.arch=.143f*hand;
            blink(e,t,{3.274f,6.012f});
        }
        if(child.visible){
            float back=bump(3.684f,4.261f,4.591f,5.222f,t);
            float bob=bell((t-4.584f)/.139f);
            auto& h=child.bone[HEAD];
            h=h.turn(Y,-1.174f*back).turn(X,-.165f*back+.136f*bob).turn(Z,-.088f*back);
            child.e.gazeX-=.122f*back;
            child.e.smile+=.27f+.383f*back;
            child.e.jaw+=.114f*back;
            child.e.cheek+=.178f*back;
            blink(child.e,t,{4.833f});
        }
        if(t<3.16f || (t>4.4f&&t<8.73f)){
            arm(f,window.actor[FELIX],0);
        }
        lever(a,false);
        lever(a,true);
        auto& e=f.e;
        float watching=bump(2.693f,3.807f,5.831f,7.353f,t);
        float wave=bump(5.39f,5.94f,6.421f,7.091f,t);
        float smile=bump(3.07f,4.181f,6.4f,8.514f,t);
        float nod=bell((t-6.842f)/.284f);
        float shared=bump(8.811f,9.504f,9.955f,10.638f,t);
        if(t>4.99f&&t<7.6f)arm(f,window.actor[FELIX],1);
        if(wave>0){
            greeting(f,1,wave,(t-5.916f)*1.096f,V{1354,1356,-765},Z,X,45,51);
        }
        e.smile=.176f+.371f*smile+.21f*wave+.132f*shared;
        e.cheek=.33f*e.smile;
        e.jaw+=.031f+.124f*wave+.052f*shared;
        e.inner=.13f*smile+.16f*shared;
        e.squint=.17f*wave+.15f*nod;
        e.wry=.135f*shared;
        f.bone[HEAD]=f.bone[HEAD].turn(X,.112f*watching+.084f*nod)
            .turn(Z,-.068f*wave+.031f*shared);
        e.gazeY-=.125f*watching;
        blink(e,t,{.945f,2.674f,4.122f,5.637f,7.401f,9.342f});
    }
    void pair(Action& a,const Edit& edit,Role who)const{
        float t=a.time;
        bool j=who==JUNE;
        Pose& p=a.actor[who];
        float arriving=j?ss(16.95f,18.83f,t):ss(9.84f,11.016f,t);
        float settled=j?ss(18.718f,19.452f,t):ss(10.905f,11.725f,t);
        if(arriving<=0)return;
        float s=j?1.f:-1.f;
        float delay=j?.279f:0;
        float offset=t-delay;
        float breathe=sinf(t*(j?2.057f:1.818f)+s);
        float first=bump(32.291f,33.04f,34.69f,35.564f,offset);
        float again=bump(edit.groove+.74f,edit.groove+1.57f,edit.groove+2.934f,edit.groove+3.706f,offset);
        float last=bump(edit.company()+.275f,edit.company()+1.091f,edit.company()+2.324f,edit.company()+3.036f,offset);
        float see=bump(29.491f,31.872f,35.632f,36.735f,offset);
        float share=bump(35.317f,36.046f,36.713f,37.62f,offset);
        float greet=first+again+last;
        float release=bump(edit.groove+4.229f,edit.groove+5.048f,edit.groove+5.107f,edit.groove+6.173f,offset);
        float close=bump(edit.company()+2.836f,edit.company()+3.721f,edit.lift+.471f,edit.lift+1.7f,offset);
        float lookDown=.309f+see*.551f-.277f*share+.316f*last-.276f*close;
        // Leave a line of sight past both vertical stiles in the side
        // panes. The very last step continues into the new standing mark.
        V shift=j?V{212,0,273}:V{-209,0,154};
        studio::carry(p,Frame{shift*arriving},HIPS,FOOT_R);
        if(t>27){
            arm(p,window.actor[who],0);
            arm(p,window.actor[who],1);
        }
        Frame forward=Frame{}.turn(Y,pi+s*.054f);
        Frame bend=Frame{}.turn(Y,s*(.061f*share+.116f*close))
                     .turn(X,-(.016f+.008f*breathe+.109f*lookDown+.302f*release))
                     .turn(Z,s*(.057f*greet+.088f*close+.009f*breathe));
        studio::carry(p,studio::about(p.bone[HIPS].o,orient(Frame{},bend,settled)),SPINE,WRIST_R);
        auto& h=p.bone[HEAD];
        float tilt=s*(-.071f-.074f*greet+.143f*share)+.021f*breathe;
        float nod=bell((offset-32.847f)/.23f)+.741f*bell((offset-edit.company()-3.282f)/.327f);
        float pitch=.073f+.328f*lookDown+.071f*nod+.45f*release;
        float yaw=-(j?.142f:.244f)*lookDown+s*(.836f*share+.542f*close)+.036f*cosf(t*2.544f);
        h=orient(h,forward.turn(Y,yaw).turn(X,pitch).turn(Z,tilt),settled);
        if(greet>0){
            float cycles=offset*(j?1.141f:1.022f)+.087f*breathe;
            V centre=j?V{-542,1267,-1935}:V{-935,1329,-1910};
            // On the window side, the two hands frame the opening.
            greeting(p,j?0:1,greet,cycles,centre,-s*X,unit(-Z+.159f*X),26,49);
        }
        auto& e=p.e;
        float smile=.286f+.192f*see+.306f*greet+.314f*share+.356f*close+.037f*breathe;
        e.smile=mix(e.smile,smile,settled);
        e.jaw=mix(e.jaw,.032f+.173f*greet+.121f*share+.072f*close+.019f*breathe,settled);
        e.cheek=mix(e.cheek,.47f*smile+.076f*share,settled);
        e.inner=mix(e.inner,.091f+.233f*greet+.173f*nod+.168f*close,settled);
        e.arch=mix(e.arch,.118f*share+.087f*greet+.063f*breathe,settled);
        e.squint=mix(e.squint,.082f+.169f*greet+.209f*release+.051f*share,settled);
        e.wry=mix(e.wry,.137f*share+.093f*greet,settled);
        e.gazeX=mix(e.gazeX,-.109f*lookDown+s*(.191f*share+.134f*close)+.022f*cosf(t*3.8f),settled);
        e.gazeY=mix(e.gazeY,-.216f*lookDown-.042f*release+.023f*breathe,settled);
        e.blink=std::max(e.blink,.892f*ss(.49f,.975f,release));
        blink(e,offset,{12.429f,15.841f,28.51f,32.34f,35.717f,37.265f,39.061f,
                        edit.groove+5.4f,edit.company()+.543f,edit.company()+3.117f});
        p.pupil=mix(p.pupil,.438f+.016f*breathe,settled);
        p.fringe+=V{s*.887f*greet,.273f*breathe,.841f*release};
        p.knot+=V{s*.624f*release,.441f*greet,.31f*share};
    }
};
} // namespace jf::curtain
