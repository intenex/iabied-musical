#pragma once
#include "gesture.hpp"
#include "grip.hpp"
#include "hands.hpp"

namespace jf {
// Convert the original curled-hand listening pose to contact on the
// underside of the jaw. Its original wrist target was fitted to a puppet
// with a longer muzzle. Read curl in hand space before any projection.
inline float listen(Action& a){
    auto& f=a.actor[FELIX];
    if(!f.visible||f.bone[HIPS].o.y>549)return 0;
    Gesture hand(f,1);
    if(hand.wrist.z.y<.07f)return 0;
    float curl=0;
    for(int k=0;k<4;k++){
        auto& d=hand.finger[k];
        curl+=.25f*dot(d[3].xyz-d[0].xyz,hand.wrist.z);
    }
    float raise=hand.wrist.o.y-f.bone[UPPER_R].o.y;
    float w=ss(52,-25.86f,curl)*ss(-139,-7,raise)*ss(.07f,.76f,hand.wrist.z.y);
    if(w<=.0001f)return 0;
    auto h=f.skull(FELIX);
    Frame head=f.bone[HEAD],body=f.bone[CHEST];
    // The first two knuckles take the weight at slightly different
    // heights as he rolls his head. Let his elbow swing out to the side.
    float drift=sinf(a.time*1.81f)*.65f+.35f*sinf(a.time*3.6f);
    V to=h.at({-16.5f+2.58f*drift,-111.f-10.56f*f.e.jaw,73.9f+1.41f*drift});
    Frame base=Frame::look({},head.dir({.183f,1,-.606f+.071f*drift}),head.z-head.x*.215f);
    base.o=to-base.dir({15,-9,79});
    // The fist flattens as he sets it down and curls as he transfers
    // weight to the knuckles. Follow the actual crest of the bent middle
    // phalanx, including the few frames when the hand starts to open.
    float support=std::clamp((raise-37)*.111f,-4.15f,5.44f);
    base.o+=body.z*(48*sinf(w*pi))+head.y*(support*ss(-52,0,raise));
    hand.solve(base,w,body.dir({-.28f,-1,.85f}));
    hand.shape(4,w,{25,-6,11},{40,-21,36},{41,-43,54},{19,-47,59});
    return w;
}

// Keep the upper and lower arm close to the bind lengths as hands are
// redirected. When a prop is just beyond reach the clavicle follows it,
// then the elbow bends in the plane of the character's original stroke.
inline void elbowArc(Pose& p,int i,float scale){
    auto W=i?WRIST_R:WRIST_L;
    auto& root=p.bone[W-2].o;
    auto& elbow=p.bone[W-1].o;
    auto& w=p.bone[W].o;
    float arm=187*scale;
    float upper=len(root-elbow),lower=len(w-elbow);
    float error=std::max(fabsf(upper-arm),fabsf(lower-arm));
    float weight=ss(.018f,.124f,error/arm);
    if(weight<=0)return;
    float distance=len(w-root);
    V line=unit(w-root);
    float pull=std::max(0.f,distance-arm*2.004f)*.81f;
    root+=line*std::min(22.f*scale,pull*weight);
    distance=len(w-root);
    V center=(w+root)*.5f;
    V swing=(elbow-center)-line*dot(elbow-center,line);
    float radius=sqrtf(fmaxf(sq(arm)-.25f*sq(distance),sq(13.5f*scale)));
    V goal=center+unit(swing,-Y)*radius;
    elbow=mix(elbow,goal,weight);
}

// A curled fist has its high point between bones. During the contact
// portion only, sample the hand surface after the finger solve. Approximate
// the curved underside of Felix's chin locally, in jaw coordinates. Carry
// the hand with the chin, allowing a millimetre of soft contact.
inline void chinSeat(Pose& p,float weight,Mesh& surface){
    if(weight<=.915f)return;
    auto head=p.skull(FELIX);
    Head face(FELIX,p.e);
    float w=len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f;
    surface.reset();
    Hand hand(surface,p,face,w,1);
    hand.sweep();hand.finger(0);hand.finger(1);hand.finger(2);
    float scale=len(head.z);
    float closest=20;
    for(const auto& v:surface.v){
        auto q=head.local(v.p.xyz)/(scale*scale);
        float d=q.z-51+3.5f*p.e.jaw;
        if(fabsf(q.x)>30||d< -19||d>22)continue;
        float x2=sq(q.x);
        float z=d+.0064f*x2;
        float rise=x2*.00774f+z*z*(.00984f+.00039f*fmaxf(0,z-3));
        closest=fminf(closest,scale*(rise-105.59f-face.jawDrop()-q.y));
    }
    float travel=std::clamp(closest+.524f,-4.f,6.f)*ss(.915f,.995f,weight)*ss(14,6,closest);
    if(fabsf(travel)>.001f){
        Gesture(p,1).shift(p.bone[HEAD].y*travel);
        elbowArc(p,1,1.06f);
    }
}

// A projected distance solve after blending hand shapes. Bounds allow
// for pad compression, relaxed fingers and variation among the cast.
inline void projectHand(Pose& p,int i){
    auto& f=p.finger[i];
    Frame w=p.bone[i?WRIST_R:WRIST_L];
    float size=f[1][0].w/8.61f;
    constexpr float bone[][3]={{31,20,16},{33,22,17},{31,20,16},{25,16,14},{27,25,21}};
    auto bound=[](Q& a,Q& b,float lo,float hi,float part,V axis){
        V d=b.xyz-a.xyz;
        float l2=dot(d,d);
        if(l2>=lo*lo&&l2<=hi*hi)return;
        float l=sqrtf(l2);
        V adjust=(l>.01f?d/l:axis)*(std::clamp(l,lo,hi)-l);
        a.xyz-=adjust*part;
        b.xyz+=adjust*(1-part);
    };
    for(int k=0;k<5;k++){
        for(int j=2;j>=0;j--){
            float l=bone[k][j]*size;
            bound(f[k][j],f[k][j+1],.899f*l,1.121f*l,j==0?.079f:j==1?.36f:.57f,w.z);
        }
        for(int j=0;j<3;j++){
            float l=bone[k][j]*size;
            bound(f[k][j],f[k][j+1],.895f*l,1.125f*l,j==0?.091f:.316f,w.z);
        }
        if(k>0&&k<4)for(int j=0;j<4;j++){
            Q& a=f[k-1][j];Q& b=f[k][j];
            float l=(a.w+b.w)*.915f;
            bound(a,b,l,1000,.5f,w.x*(i?-1.f:1.f));
        }
    }
}
inline void wristArc(Pose& p,int i){
    Gesture hand(p,i);
    V middle=(hand.finger[1][0].xyz+hand.finger[2][0].xyz)*.5f;
    V fore=unit(hand.wrist.o-hand.elbow.o);
    V palm=unit(middle-hand.wrist.o);
    float bend=dot(palm,fore);
    if(bend>=.373f)return;
    float angle=acosf(std::clamp(bend,-1.f,1.f));
    float adjust=(angle-1.137f)*ss(.373f,-.133f,bend);
    V axis=unit(cross(palm,fore),hand.wrist.x);
    auto rotate=[&](V v){return rot(v,axis,adjust);};
    // Pivot at the first row of knuckles. Much of the hand remains
    // against the object while the forearm rolls back toward neutral.
    V pivot=mix(hand.wrist.o,middle,.646f);
    auto old=hand.wrist;
    Frame goal{pivot+rotate(old.o-pivot),rotate(old.x),rotate(old.y),rotate(old.z)};
    hand.move(goal,.13f);
}
// A velocity-dependent temporal kernel for the broadest arm swings.
// Look ahead and behind a few frames so an accent has an anticipation
// and a follow-through. In particular, keep the arm swinging while
// someone crosses the room, rather than changing direction on one frame.
struct Swing {
    float mixIn[4][2]{};
};
inline vector<Swing> swingTimes(const vector<Action>& frames){
    int size=int(frames.size());
    vector<Swing> amount(size);
    for(int n=1;n<size;n++){
        auto& left=frames[n-1];auto& right=frames[n];
        for(int j=0;j<4;j++)if(left.actor[j].visible&&right.actor[j].visible)
        for(int i=0;i<2;i++){
            auto& a=left.actor[j];auto& b=right.actor[j];
            auto joint=i?WRIST_R:WRIST_L;
            float speed=len(b.bone[joint].o-a.bone[joint].o);
            for(int k=0;k<5;k++)speed=std::max(speed,len(b.finger[i][k][3].xyz-a.finger[i][k][3].xyz));
            float v=ss(46,122,speed);
            if(v==0)continue;
            for(int k=std::max(0,n-12);k<std::min(size,n+12);k++){
                float f=ss(12,4,fabsf(k-n+.5f));
                float& m=amount[k].mixIn[j][i];
                m=std::max(m,v*f);
            }
        }
    }
    return amount;
}
// The original switch cue starts on the click. Anticipate it with a
// curved reach, leading with the elbow and unrolling the index last.
inline void reachSwitch(Take& take){
    if(take.id!="10"&&take.id!="13")return;
    bool off=take.id=="10";
    float click=off?44.75f:4.12f;
    float up=-.573f,down=off?.454f:.682f;
    auto from=take.sec(click+up).actor[JUNE];
    auto pressing=take.sec(click).actor[JUNE];
    auto retreat=take.sec(click+down).actor[JUNE];
    for(auto& a:take.frames){
        float u=a.time-click;
        if(u<up||u>down)continue;
        const Pose& start=u<0?from:retreat;
        float t=u<0?ss(up,-.06f,u):ss(down,off?.068f:.161f,u);
        float bend=t*(1-t)*4;
        Gesture hand(a.actor[JUNE],1);
        Frame rest=start.bone[WRIST_R],end=pressing.bone[WRIST_R];
        auto qa=simd_quaternion(simd_matrix(rest.x,rest.y,rest.z));
        auto qb=simd_quaternion(simd_matrix(end.x,end.y,end.z));
        auto q=simd_slerp(qa,qb,t);
        V arc=u<0?V{-42,61,-33}:V{-14,38,47};
        hand.wrist=Frame{mix(rest.o,end.o,t)+arc*bend,simd_act(q,X),simd_act(q,Y),simd_act(q,Z)};
        float lead=t+bend*(u<0?.082f:-.032f);
        hand.elbow.o=mix(start.bone[ELBOW_R].o,pressing.bone[ELBOW_R].o,lead);
        for(int k=0;k<5;k++)for(int i=0;i<4;i++){
            V r=rest.local(start.finger[1][k][i].xyz);
            V p=end.local(pressing.finger[1][k][i].xyz);
            hand.finger[k][i].xyz=hand.wrist.at(mix(r,p,k==0?ss(.183f,.957f,t):t));
        }
    }
}
inline void rocker(Action& a,bool off){
    float u=a.time-(off?44.75f:4.12f);
    if(fabsf(u)>.39f)return;
    Gesture hand(a.actor[JUNE],1);
    auto& digit=hand.finger[0];
    float touch=off?bump(-.177f,-.05f,.075f,.171f,u):bump(-.181f,-.045f,.143f,.237f,u);
    float y=off?-14.f:14.f;
    float x=-2072+6.1f+y*.224f*(1-2*a.lamp);
    V p={x+digit[3].w-.64f,1110+y,-119};
    V delta=(p-digit[3].xyz)*touch;
    V move=delta*ss(1,43,len(delta))*.82f;
    hand.shift(move,.4f);
    for(int n=0;n<4;n++)digit[n].xyz+=(delta-move)*(.157f+.843f*n/3.f);
}
// Felix stands on the latch side of the open door. He can only
// reach the lever on the hall face. Hook the pads around it in its
// rotating frame and open his fingers before the door swings clear.
inline void latch(Action& a){
    if(a.time>33.11f)return;
    auto& p=a.actor[FELIX];
    float t=a.time;
    a.door*=.964f+.008f*sinf(t*1.184f)+.004f*sinf(t*2.79f);
    Frame lever=outsideLever(a.door);
    float open=ss(32.51f,32.782f,t);
    float off=ss(32.69f,32.91f,t);
    Grip hold(p,lever,0,V{});
    hold.amount=1-ss(32.759f,33.086f,t);
    float up=21*off;
    float pull=57*off;
    hold.carry({1,44+up,-68-pull},Frame::look({},Z-.295f*Y,Y));
    for(int j=0;j<4;j++){
        float x=-26.1f+j*17.3f,shorten=j==3?6:0;
        hold.bend(j,{x,28+up,-3-shorten-pull},
                  {x,10+up+13*open,22-shorten*.43f-pull},
                  {x,-12+up+31*open,20+24*open-shorten*.42f-pull},
                  {x,-22+up+39*open,5+53*open-shorten-pull});
    }
    hold.bend(4,{-20,25+up,-53-pull},{-28,12+up,-34-pull},
              {-31,-5+up,-25-pull-7*open},{-27,-18+up,-14-pull-15*open});
    auto& elbow=p.bone[ELBOW_L];
    V line=unit(hold.wrist.o-p.bone[UPPER_L].o);
    V out={-.78f,-.91f,-.31f};
    elbow.o=mix(elbow.o,(p.bone[UPPER_L].o+hold.wrist.o)*.5f+unit(out-line*dot(line,out))*98,hold.amount);
}
// The arm solver can rotate the palm after the thumb has been keyed
// around the bottom edge of a page. Resolve the last joint in page
// coordinates, including the rounded path that a pad takes off the edge.
inline void pinchContacts(Action& a){
    auto& f=a.actor[FELIX];
    if(!f.visible)return;
    if(a.verso&&a.prop[LETTER].visible&&a.time>35.55f&&a.time<36.54f){
        auto page=a.prop[LETTER].model;
        auto& thumb=f.finger[1][4];
        for(int k=2;k<4;k++){
            auto& q=thumb[k];
            V v=page.local(q.xyz);
            if(v.z>4.1f||v.y< -q.w||fabsf(v.x)>105+q.w)continue;
            V edge=v-simd_clamp(v,V{-105,0,0},V{105,297,0});
            edge.z=fminf(-.48f,edge.z);
            V n=unit(edge,-Z);
            float d=dot(n,V{edge.x,edge.y,v.z});
            q.xyz+=page.dir(n)*fmaxf(0,q.w+.3f-d)*ss(4.1f,.09f,v.z);
        }
    }
    // Pressure on the rounded edge as Felix rolls the handset.
    if(a.prop[PHONE].visible){
        Frame cell=a.prop[PHONE].model.offset({0,4.5f,0});
        if(len(cell.o-f.bone[WRIST_R].o)<261){
            auto project=[&](Q q)->V{
                V v=cell.local(q.xyz);
                V core={32.58f,.08f,73.08f};
                V d=v-simd_clamp(v,-core,core);
                float l=len(d);
                return l>0&&l<q.w+4.1f?cell.dir(d)*((q.w+4.1f)/l-1):V{};
            };
            for(auto& digit:f.finger[1]){
                for(auto& q:digit)q.xyz+=project(q);
                for(int k=1;k<4;k++){
                    V push=project((digit[k]+digit[k-1])*.5f);
                    digit[k-1].xyz+=push;
                    digit[k].xyz+=push;
                }
            }
        }
    }
}
// Roll the elbow about the shoulder-wrist line. This keeps both
// arm lengths exact while making room for the rim under a rolled cuff.
inline void clearCrate(Pose& p,int i,Frame box){
    Gesture hand(p,i);
    V v=box.local(hand.wrist.o);
    float sign=i?1:-1;
    float near=ss(149,195,sign*v.x)*ss(285,209,sign*v.x)
        *ss(246,191,v.y)*ss(201,127,fabsf(v.z));
    if(near<=0)return;
    V root=p.bone[i?UPPER_R:UPPER_L].o;
    V line=unit(hand.wrist.o-root);
    V pole=box.x*sign;
    V elbow=hand.elbow.o;
    V ctr=root+dot(elbow-root,line)*line;
    V radius=elbow-ctr;
    V goal=unit(pole-line*dot(pole,line));
    float amount=ss(255,183,sign*box.local(elbow).x)*near;
    V swing=unit(mix(unit(radius),goal,amount),goal);
    hand.elbow.o=ctr+len(radius)*swing;
}
// The middle of a phalanx must also round the corner of the carton.
// Split corrections over both endpoints to keep the joint supple.
inline void crateRim(Action& a){
    auto& box=a.prop[BOX];
    if(!box.visible||!a.actor[JUNE].visible)return;
    for(auto& h:a.actor[JUNE].finger){
        auto& d=h[4];
        for(int k=1;k<4;k++){
            Q m=(d[k]+d[k-1])*.5f;
            V v=box.model.local(m.xyz);
            if(fabsf(v.x)<160||fabsf(v.z)>145||v.y<190)continue;
            V edge=v-simd_clamp(v,V{-179,0,-139},V{179,219,139});
            float l=len(edge);
            if(l>0&&l<1+m.w){
                V delta=box.model.dir(edge)*((1+m.w)/l-1);
                d[k-1].xyz+=delta;
                d[k].xyz+=delta;
            }
        }
    }
}
// When Felix turns his palm over on the way in or out, the extended
// fingertips need to go around the outside of the glass. Rotate the
// palm earlier than the reach. Keep the fingertips in that moving frame
// and let the last joints close as the wrist settles against the glass.
inline void aroundGlass(Take& take){
    if(take.id!="01"&&take.id!="13")return;
    auto arc=[&](int rest,int grasp,bool flat){
        if(std::max(rest,grasp)>=int(take.frames.size()))return;
        auto& free=take.at(rest).actor[FELIX];
        auto& close=take.at(grasp).actor[FELIX];
        Frame a=free.bone[WRIST_L],b=close.bone[WRIST_L];
        auto r=simd_quaternion(simd_matrix(a.x,a.y,a.z));
        auto s=simd_quaternion(simd_matrix(b.x,b.y,b.z));
        int step=rest<grasp?1:-1;
        for(int i=rest+step;i!=grasp;i+=step){
            float t=float(i-rest)/(grasp-rest);
            float u=smooth(t),roll=ss(.015f,.857f,t);
            auto q=simd_slerp(r,s,roll);
            V bow=flat?V{79,26,-12}:V{43,24,5};
            Frame frame{mix(a.o,b.o,u)+bow*(4*u*(1-u)),simd_act(q,X),simd_act(q,Y),simd_act(q,Z)};
            Gesture hand(take.frames[i].actor[FELIX],0);
            hand.elbow.o=mix(free.bone[ELBOW_L].o,close.bone[ELBOW_L].o,u)+V{28,6,27}*(4*u*(1-u));
            hand.wrist=frame;
            for(int j=0;j<5;j++)for(int k=0;k<4;k++){
                V p=a.local(free.finger[0][j][k].xyz),d=b.local(close.finger[0][j][k].xyz);
                float closeAt=ss(.1f+.069f*k,.862f+.038f*k,t);
                if(j==4)closeAt=ss(.013f,.894f,t);
                V f=mix(p,d,closeAt);
                f.y+=float(k)*(j==4?-2.4f:3.65f)*4*closeAt*(1-closeAt);
                hand.finger[j][k].xyz=frame.at(f);
            }
        }
    };
    if(take.id=="01"){arc(2759,2779,true);arc(2934,2912,false);}
    else{arc(1820,1840,false);arc(2026,2007,true);}
}
// Once it clears the table, the glass carries the pads with it. These
// are grip points along the tapered wall (33.5 mm at the foot, 38.5
// at the rim). The middle finger reaches further than the ring finger.
// Keep the wrist free to roll above them as the elbow comes up.
inline void seatTumbler(Action& a,const string& id,int frame){
    float w=id=="01"?bump(2772,2779,2912,2920,frame):
            id=="13"?bump(1833,1840,2007,2015,frame):0;
    if(!w||!a.prop[TUMBLER].visible)return;
    Grip fingers(a.actor[FELIX],a.prop[TUMBLER].model,0,{});
    fingers.amount=w;
    fingers.bend(0,{52,78,1},{33,82,35},{12,86,44},{-5,90,43.4f});
    fingers.bend(1,{52,61,1},{30,62,36},{6,64,44},{-12,65,41});
    fingers.bend(2,{51,43,1},{32,42,33},{11,41,41.6f},{-5,40,41.4f});
    fingers.bend(3,{50,26,1},{35,22,27},{21,19,36},{8,15,39});
    fingers.bend(4,{60,75,-57},{33,84,-45},{8,91,-48.5f},{-13,92,-46});
    if(w<1){
        // The pads must take an arc as they leave the rim, otherwise
        // the chord between the two poses can pass through the glass.
        float arc=4*w*(1-w);
        for(int k=0;k<5;k++)for(int j=0;j<4;j++){
            auto& pt=fingers.finger[k][j];
            V p=fingers.object.local(pt.xyz);
            V side=unit(V{p.x,0,p.z},X);
            float s=k==4?5.8f:4.1f;
            float change=s*arc*(.15f+.85f*ss(0,2,j));
            float radius=33.5f+5*p.y/115+pt.w;
            float lift=radius+1.93f-hypotf(p.x,p.z);
            float air=bump(0,.083f,.52f,.93f,w);
            pt.xyz+=fingers.object.dir(side)*mix(change,std::max(change,lift),air);
        }
    }
}
// A presenter can turn a palm over without moving its centre. Ease the
// fast roll separately from arm translation and grip. Follow the same
// quaternion hemisphere from frame to frame, before filtering, to avoid
// the singularity at the halfway point of a palm-up to palm-down beat.
inline void easePalms(Take& take){
    int n=int(take.frames.size());
    vector<Q> rot(n);
    vector<float> strength(n);
    for(auto role:{JUNE,FELIX})for(int h:{0,1}){
        std::fill(strength.begin(),strength.end(),0);
        auto pose=[&](int k)->Pose&{return take.frames[k].actor[role];};
        for(int i=0;i<n;i++){
            if(!pose(i).visible)continue;
            auto b=pose(i).bone[h?WRIST_R:WRIST_L];
            rot[i]=simd_quaternion(simd_matrix(b.x,b.y,b.z)).vector;
            if(i==0||!pose(i-1).visible)continue;
            float d=simd_dot(rot[i-1],rot[i]);
            if(d<0)rot[i]=-rot[i];
            float severity=ss(cosf(14.f*deg*.5f),cosf(27.f*deg*.5f),fabsf(d));
            if(!severity)continue;
            for(int k=std::max(i-12,0);k<std::min(i+12,n);k++)
                strength[k]=std::max(strength[k],severity*ss(12,3,fabsf(k-i+.5f)));
        }
        for(int i=0;i<n;i++)if(strength[i]>0&&pose(i).visible){
            Q sum={};float weight=0;
            for(int j=std::max(0,i-11);j<=std::min(n-1,i+11);j++)if(pose(j).visible){
                float w=bell((j-i)*.19f);
                weight+=w;sum+=w*rot[j];
            }
            Q value=mix(rot[i],sum/weight,strength[i]);
            if(simd_length_squared(value)<.05f)continue;
            auto q=simd_quaternion(simd_normalize(value));
            Gesture hand(pose(i),h);
            hand.move(Frame{hand.wrist.o,simd_act(q,X),simd_act(q,Y),simd_act(q,Z)});
        }
    }
}
inline void settleHands(Action& a){
    for(int j=0;j<4;j++){
        auto& p=a.actor[j];if(!p.visible)continue;
        float scale=j==ADA?.68f:j==OKAFOR?1.02f:j==JUNE?1:1.06f;
        for(int i=0;i<2;i++){
            elbowArc(p,i,scale);
            if(j==JUNE&&a.prop[BOX].visible)clearCrate(p,i,a.prop[BOX].model);
            wristArc(p,i);
            elbowArc(p,i,scale);
        }
    }
    for(int it=0;it<7;it++){
        for(auto& p:a.actor)if(p.visible)for(int i=0;i<2;i++)projectHand(p,i);
        pinchContacts(a);
        crateRim(a);
        contact(a);
    }
}
} // namespace jf
