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

// Blend back into the walk in the moving chest frame. The fingers
// follow their wrist through the turn instead of cutting across it.
inline void toRest(Pose& p,const Pose& rest,int hand,float ease){
    if(ease<=0)return;
    if(ease>=1){arm(p,rest,hand);return;}
    Pose still=p;
    arm(still,rest,hand);
    Gesture src(p,hand),dst(still,hand);
    src.move(shortTurn(src.wrist,dst.wrist,ease),0);
    src.elbow.o=mix(src.elbow.o,dst.elbow.o,ease);
    for(int d=0;d<5;d++)for(int j=0;j<4;j++){
        auto& q=src.finger[d][j];
        auto v=dst.wrist.local(dst.finger[d][j].xyz);
        q.xyz=mix(q.xyz,src.wrist.at(v),ease);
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

// Preserve a single bend plane through the sweep. At the closest
// approach the hand crosses the axis of the upper arm, where blending
// two independently solved elbows would change sides.
inline void doorReach(Gesture& g,Frame goal,float weight,V pole,Frame via,float guide){
    Frame start=g.wrist;
    V upper=g.p.bone[UPPER_L].o;
    V old=g.elbow.o-upper;
    float a=len(old),b=len(start.o-g.elbow.o);
    V ray=mix(start.o,goal.o,weight)-upper;
    V axis=unit(ray);
    float d=std::clamp(len(ray),fabsf(a-b)+1,a+b-.64f);
    float along=(a*a-b*b+d*d)/(2*d);
    V elbow=mix(unit(old),unit(pole),guide);
    V dir=unit(elbow-axis*dot(axis,elbow),g.p.bone[CHEST].x);
    g.elbow.o=upper+axis*along+dir*root(a*a-sq(along));
    Frame wrist=shortTurn(shortTurn(start,via,weight),shortTurn(via,goal,weight),weight);
    wrist.o=upper+axis*d;
    g.move(wrist,0);
}

// Integrate the angular speed. The door accelerates under the hand,
// coasts after release, then runs into the stop without a bounce.
inline float opening(float frame){
    auto ramp=[](float x,float a,float b){
        float t=sat((x-a)/(b-a));
        return (b-a)*t*t*t*(1-.5f*t)+fmaxf(0,x-b);
    };
    return sat((ramp(frame,68,76)-ramp(frame,93,103))/26);
}

// Felix pulls the lever on the room side. As the door swings, the
// fingertips first uncurl above the bar. The hand then rolls over
// the rose and clears the near corner of the door.
inline void pullDoor(Action& a){
    float i=30*a.time;
    if(i<104)a.door=opening(i);
    float weight=bump(48,63.5f,74.75f,89.46f,i);
    if(!weight)return;
    auto& p=a.actor[FELIX];
    // Ease out of the rotating frame before returning to the stride.
    float followThrough=a.door;
    if(followThrough>.17f){
        float u=sat((followThrough-.17f)/.17f);
        followThrough=.17f*(1+u-.5f*u*u);
    }
    auto leaf=entranceHinge(followThrough);
    Frame fixture=leaf.offset({737,917,81});
    float lift=1-bump(60.8f,66.75f,72.22f,76.87f,i);
    float away=ss(73.64f,80.42f,i);
    float entering=ss(63.7f,59.2f,i);
    V slide={227*away,37*lift+44*away+42*entering,
             84*entering+8*lift+42*away+12*bell((i-74.39f)/1.96f)*ss(72,74,i)};
    V at=V{-1,44,68}+slide;
    Frame goal=fixture*Frame::look(at,-Z-.295f*Y);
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
    float follow=ss(72,78,i);
    V pole=mix(V{.12f,-.96f,-.82f},V{-1,-.57f,-.18f},follow);
    Frame via=Frame::look({},V{.52f,-.75f,-.3f},V{.59f,.42f,-.6f});
    doorReach(g,goal,weight,pole,via,ss(0,.86f,weight));
    HandShape before;
    before.read(g.finger,g.wrist);
    for(int j=0;j<4;j++){
        float offset=(j-1.4f)*.236f;
        float open=1-bump(61.6f+offset,67.65f,71.91f+.3f*offset,77.28f+offset,i);
        V knuckle={26.1f-j*17.3f,25.09f,3};
        V b=knuckle+rot(V{0,j==3?-15.7f:-15,j==3?-22.6f:j==1?-25.4f:-23.6f},X,.536f*open);
        V c=b+rot(V{0,j==3?-19.3f:j==1?-21.5f:-21.14f,j==3?.83f:2.34f},X,1.398f*open);
        V d=c+rot(V{0,j==3?-10.45f:-11.13f,j==3?11.3f:14.18f},X,2.21f*open);
        auto pt=[&](V v){return goal.local(fixture.at(v+slide));};
        // Reach from the curved back of the hand onto the top of
        // the lever while leaving the little finger lower on the bar.
        if(j!=3){
            knuckle.z+=j==1?4.73f:3.9f;
            V pad=Y*(j==0?.858f:j==1?1.01f:.731f);
            knuckle+=pad;b+=pad;c+=pad;d+=pad;
        }
        g.shape(j,1,pt(knuckle),pt(b),pt(c),pt(d));
    }
    auto base=[&](V v){return goal.local(fixture.at(v+slide));};
    V swing=V{0,-.17f,.247f}+V{4,5,17}*(1-bump(63,68,72,77.03f,i));
    g.shape(4,1,base(V{20,35,66}+swing),base(V{28,17,41}+swing),
            base(V{31,-5,26.03f}+swing),base(V{27,-21,11.3f}+swing));
    HandShape closed;
    closed.read(g.finger,g.wrist);
    HandShape::between(before,closed,weight,weight).write(g.finger,g.wrist);
}

// Catch the door by its free edge while Ada crosses the landing.
// The thumb carries the near corner. The four finger pads settle
// against the panel on the room side, clear of the brass rosette.
inline void holdDoor(Action& a){
    float i=a.time*30;
    float weight=bump(148,165,235,251,i);
    if(!weight)return;
    auto leaf=entranceHinge(fmaxf(a.door,.969f));
    float free=1-bump(159,166,230,237,i);
    V offset=V{42,13,39}*free;
    Frame palm=Frame::look(V{978,1053,42}+offset,-X-.12f*Y-.23f*Z,Z);
    auto& p=a.actor[FELIX];
    auto chest=p.bone[CHEST];
    Gesture g(p,0);
    Frame via=Frame::look({},chest.z-Y*.912f,chest.x);
    doorReach(g,leaf*palm,weight,chest.dir({.617f,-.83f,-1}),via,ss(.01f,.9f,weight));
    HandShape before;
    before.read(g.finger,g.wrist);
    auto finger=[&](int d,V a,V b,V c,V e){
        auto pos=[&](V v){return palm.local(v+offset);};
        g.shape(d,1,pos(a),pos(b),pos(c),pos(e));
    };
    for(int j=0;j<4;j++){
        float y=1076-18*j,x=j==3?9.f:j==1?-2.f:0.f;
        if(j==3)
            finger(j,V{923,y,25},V{897.3f,y-4,16+3*free},V{882,y-7,8.9f+11*free},
                   V{868.1f,y-10,4.94f+17*free});
        else
            finger(j,V{914+x,y,25},V{885+x,y-4,16+3*free},V{864+x,y-7,8.9f+11*free},
                   V{849+1.53f*x,y-10-j,5.56f+(j==1?.38f:0)+17*free});
    }
    // Oppose from the web of the thumb. Follow the rounded edge on
    // the far side, then open the whole thumb before the hand lifts.
    finger(4,V{951,1076,18},V{932,1086,-3},V{918,1091,-24-2*free},V{908.97f,1092,-43.75f-3*free});
    HandShape support;
    support.read(g.finger,g.wrist);
    HandShape::between(before,support,weight,weight).write(g.finger,g.wrist);
}

inline Frame orient(Frame from,Frame aim,float w){
    auto q=[](Frame b){return simd_quaternion(simd_matrix(b.x,b.y,b.z));};
    auto r=simd_slerp(q(from),q(aim),w);
    return {from.o,simd_act(r,X),simd_act(r,Y),simd_act(r,Z)};
}

// Use the original bend plane to keep the knee tracking the toe when
// a stride changes length. The animated shin and thigh keep their sizes.
inline void plant(Pose& p,int thigh,V pelvis,V mark,float lift=0){
    Frame& upper=p.bone[thigh];
    Frame& knee=p.bone[thigh+1];
    Frame& foot=p.bone[thigh+2];
    float a=len(upper.o-knee.o),b=len(knee.o-foot.o);
    V old=unit(foot.o-upper.o);
    V shin=knee.o-upper.o;
    V pole=unit(shin-old*dot(old,shin),foot.z);
    upper.o+=pelvis;
    foot.o+=mark+Y*(37*lift);
    foot=foot.turn(X,.109f*lift);
    V line=unit(foot.o-upper.o);
    float distance=len(foot.o-upper.o);
    float y=(sq(a)-sq(b)+sq(distance))/(2*distance);
    knee.o=upper.o+line*y+unit(pole-line*dot(pole,line))*root(sq(a)-sq(y));
}

// Spread the offset to the inside mark over the existing swing phases.
// These are the last toe contact and first heel contact frames in 20.
// Each sole is stationary while loaded, even when the body passes it.
inline void walkIn(Pose& p,bool june,V shift,float arriving,float t){
    float i=t*30;
    float left=june ? .288f*ss(518,526,i)+.299f*ss(531,537,i)+.413f*ss(543,554,i)
                    : .072f*ss(288,297,i)+.928f*ss(305,319,i);
    float right=june ? .144f*ss(508,519,i)+.271f*ss(525,531,i)
                       +.381f*ss(536,544,i)+.204f*ss(553,566,i)
                     : .464f*ss(297,306,i)+.536f*ss(318,334,i);
    if(arriving==1&&i>567){
        studio::carry(p,Frame{shift},HIPS,FOOT_R);
        return;
    }
    studio::carry(p,Frame{shift*arriving},HIPS,WRIST_R);
    plant(p,THIGH_L,shift*arriving,shift*left);
    plant(p,THIGH_R,shift*arriving,shift*right);
}

// Four steps into the bay. While one foot is airborne the other is
// under load. Keep the hips between the active heel and the next toe,
// including the slight sideways sway before the second foot comes up.
inline void toSill(Pose& p,bool june,float t){
    if(t<19.281f)return;
    float side=june?1:-1;
    V path={-side*143,0,-83-oriel-131};
    float phase=std::clamp((t-19.43f)/.528f,0.f,4.f);
    float walk=phase*.25f;
    float settle=ss(0,1,phase);
    float turning=pi*phase;
    float step=sq(sinf(turning));
    float start=ss(-.27f,.491f,phase)*ss(4.24f,3.27f,phase);
    V delta=path*(walk-.112f*sinf(walk*tau))+
        V{side*26*cosf(turning)*start,-7*settle-24*start+6*step,0};
    studio::carry(p,Frame{delta},HIPS,WRIST_R);
    for(int i=0;i<2;i++){
        bool first=i==!june;
        float u=sat(first?phase:phase-1);
        float v=sat(first?phase-2:phase-3);
        float lift=sq(sinf(u*pi))+sq(sinf(v*pi));
        float k=first?.27f*smooth(u)+.73f*smooth(v):.731f*smooth(u)+.269f*smooth(v);
        plant(p,i?THIGH_R:THIGH_L,delta,path*k,lift*1.47f);
    }
}

// The hand comes off the sash in a single arc. Joint targets live in
// the palm space so the fingers can unfurl before the wrist rolls.
inline void fromSill(Pose& p,int hand,float t,float greet,float cycles,V centre,V out,float down){
    float here=ss(20.87f,21.944f,t);
    if(here<=0)return;
    Gesture arm(p,hand);
    float s=hand?-1:1;
    // The coarse pads carry a little more volume at the distal joint.
    float level=(hand?980.119f:980.072f)+(highDetail?0:.438f);
    Frame rest=Frame::look({-750+s*186,level,-2150-oriel},V{s*.021f,0,-1});
    // Press forward from the hips as the head turns, maintaining a
    // small bend at the elbow. Fit the reach before pinning the hand.
    auto& shoulder=p.bone[hand?UPPER_R:UPPER_L];
    float reach=len(shoulder.o-arm.elbow.o)+len(arm.elbow.o-arm.wrist.o);
    V pivot=p.bone[HIPS].o;
    V link=shoulder.o-pivot;
    float slack=32+7*cosf(2.199f*t+hand);
    float press=0;
    for(int i=0;i<4;i++){
        V offset=rot(link,X,-press);
        V err=pivot+offset-rest.o;
        float flex=dot(unit(err),cross(X,offset));
        float diff=len(err)-(reach-slack);
        press+=std::clamp(diff/std::max(183.f,flex),-.126f,.126f);
    }
    float tilt=.5f*(press+sqrtf(press*press+.0016f))+.343f*down;
    Frame lean=studio::about(pivot,Frame{}.turn(X,-tilt*here));
    studio::carry(p,lean,SPINE,WRIST_R);
    p.bone[HEAD]=p.bone[HEAD].turn(X,-tilt*here*.76f);
    Pose lifted=p;
    centre.z-=oriel+162+182*down;
    greeting(lifted,hand,1,cycles,centre,out,unit(-Z+.159f*X),26,49);
    Gesture high(lifted,hand);
    // A greeting down to the pavement has the fingers over the street
    // and the palm pitched down. The second one faces the audience.
    high.move(high.wrist.turn(X,.193f+.689f*down),0);
    Frame goal=orient(rest,high.wrist,.56f*greet+.44f*ss(.02f,.986f,greet));
    goal.o=mix(rest.o,high.wrist.o,greet)+V{s*3,40,25}*sinf(pi*greet);
    goal.o+=V{0,66,46}*sq(sinf(pi*here))+Y*(649*sq(here)*(1-here));
    // Let the elbow ease through the last part of a reach.
    // Keep the planted hand exactly on the sill.
    if(here==1&&greet>0){
        V delta=goal.o-shoulder.o;
        float beyond=len(delta)-(reach-20);
        if(beyond>0)goal.o-=unit(delta)*(beyond-18*(1-expf(-beyond/18)));
    }
    V pole=unit(out*.67f-Y*.81f+Z*.42f);
    arm.solve(goal,here,pole);
    arm.rest(arm.wrist,here);
    if(!highDetail)arm.finger[3][3].xyz-=arm.wrist.y*(.143f*here);
    for(int j=0;j<5;j++){
        float ready=ss(.017f+j*.034f,.659f+.034f*j,greet);
        for(int k=0;k<4;k++){
            Q& v=arm.finger[j][k];
            V q=high.wrist.local(high.finger[j][k].xyz);
            v.xyz=mix(v.xyz,arm.wrist.at(q),ready);
        }
    }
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
            float hand=bump(3.667f,4.331f,4.956f,5.666f,t);
            // The near hand reads in profile. The far hand stays by
            // the mug rather than crossing the silhouette of her bun.
            float hands=bump(2.627f,3.52f,5.674f,7.075f,t);
            for(int side=0;side<2;side++)if(hands>0){
                Pose still=j;
                arm(still,table.actor[JUNE],side);
                Gesture original(j,side),target(still,side);
                Frame goal=target.wrist;
                goal.o.y+=58*4*(1-hands)*hands;
                // The pole describes the elbow's offset from the reach
                // axis. A vector from the shoulder also has a large
                // axial component and can flip during the high return.
                V shoulder=still.bone[side?UPPER_R:UPPER_L].o;
                V pole=target.elbow.o-mix(shoulder,target.wrist.o,.5f);
                original.solve(goal,hands,pole);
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
        toRest(f,window.actor[FELIX],0,ss(3.41f,2.94f,t)+bump(4.15f,4.64f,8.49f,8.94f,t));
        pullDoor(a);
        holdDoor(a);
        auto& e=f.e;
        float watching=bump(2.693f,3.807f,5.831f,7.353f,t);
        float wave=bump(5.27f,6.081f,6.411f,7.261f,t);
        float smile=bump(3.07f,4.181f,6.4f,8.514f,t);
        float nod=bell((t-6.842f)/.284f);
        float shared=bump(8.811f,9.504f,9.955f,10.638f,t);
        toRest(f,window.actor[FELIX],1,bump(4.74f,5.27f,7.28f,7.84f,t));
        if(wave>0){
            greeting(f,1,wave,(t-5.916f)*1.096f,V{1254,1356,-765},Z,X,45,51);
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
        if(t<(j?16.92f:9.59f))return;
        float s=j?1.f:-1.f;
        float delay=j?.279f:0;
        float offset=t-delay;
        float breathe=sinf(t*(j?2.057f:1.818f)+s);
        float first=bump(32.291f,33.04f,34.69f,35.564f,offset);
        float again=bump(edit.groove+.74f,edit.groove+1.57f,edit.groove+2.934f,edit.groove+3.706f,offset);
        float last=bump(edit.company()+.275f,edit.company()+1.091f,edit.company()+2.324f,edit.company()+3.036f,offset);
        float see=bump(20.817f,22.055f,35.041f,35.836f,offset);
        float share=bump(35.317f,36.046f,36.713f,37.62f,offset);
        float greet=first+again+last;
        float release=bump(edit.groove+4.229f,edit.groove+5.048f,edit.groove+5.107f,edit.groove+6.173f,offset);
        float close=bump(edit.company()+2.836f,edit.company()+3.721f,edit.lift+.471f,edit.lift+1.7f,offset);
        float lookDown=.309f+see*.551f-.277f*share+.316f*last-.276f*close;
        // Leave a line of sight past both vertical stiles in the side
        // panes. The very last step continues into the new standing mark.
        V shift=j?V{212,0,273}:V{-209,0,154};
        walkIn(p,j,shift,arriving,t);
        if(arriving<=0)return;
        toSill(p,j,offset);
        for(int hand:{0,1})toRest(p,window.actor[who],hand,ss(20.02f,20.66f,t));
        Frame forward=Frame{}.turn(Y,pi+s*.054f);
        Frame bend=Frame{}.turn(Y,s*(.061f*share+.116f*close))
                     .turn(X,-(.016f+.008f*breathe+.109f*lookDown+.302f*release+.074f*see))
                     .turn(Z,s*(.057f*greet+.088f*close+.009f*breathe));
        studio::carry(p,studio::about(p.bone[HIPS].o,orient(Frame{},bend,settled)),SPINE,WRIST_R);
        auto& h=p.bone[HEAD];
        float tilt=s*(-.071f-.074f*greet+.143f*share)+.021f*breathe;
        float nod=bell((offset-32.847f)/.23f)+.741f*bell((offset-edit.company()-3.282f)/.327f);
        float pitch=.073f+.328f*lookDown+.071f*nod+.45f*release;
        float yaw=-(j?.142f:.244f)*lookDown+s*(.836f*share+.542f*close)+.036f*cosf(t*2.544f);
        h=orient(h,forward.turn(Y,yaw).turn(X,pitch).turn(Z,tilt),settled);
        if(offset>20.846f){
            float cycles=offset*(j?1.141f:1.022f)+.087f*breathe;
            V centre=j?V{-603,1274,-2048}:V{-891,1329,-2036};
            // In the audience close-up keep both thumbs off their
            // temples. The greeting over the street stays wider.
            centre.x+=(j?-14.f:43.f)*again+(j?-12.f:6.f)*last;
            // On the window side, the two hands frame the opening.
            fromSill(p,j?0:1,offset,greet,cycles,centre,-s*X,see);
        }
        auto& e=p.e;
        const float his=j?0.f:1.f;    // under his beard and flat brows the same smile reads as half of hers
        float smile=.40f+.20f*his+.15f*see+.27f*greet+.26f*share+.30f*close+.037f*breathe;
        e.smile=mix(e.smile,smile,settled);
        e.jaw=mix(e.jaw,.032f+.173f*greet+.121f*share+.072f*close+.019f*breathe,settled);
        e.cheek=mix(e.cheek,.66f*smile+.076f*share,settled);
        // Glad brows lift evenly all the way along. Lifted inside only they worry, outside only they smirk.
        e.inner=mix(e.inner,.30f+.11f*his+.20f*greet+.09f*nod+.08f*close,settled);
        e.outer=mix(e.outer,.24f+.20f*greet+.06f*share+.08f*close,settled);
        e.knit=mix(e.knit,0.f,settled);
        e.arch=mix(e.arch,.20f*his+.118f*share+.087f*greet+.063f*breathe,settled);
        e.droop=mix(e.droop,.16f*his,settled);
        e.squint=mix(e.squint,.24f+.12f*greet+.15f*release+.06f*share,settled); // the lower lids come up with the cheeks: without that a smile stares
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
