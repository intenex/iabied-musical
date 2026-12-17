#pragma once
#include "gesture.hpp"
#include "hands.hpp"
#include "settle.hpp"
#include "messages.hpp"

namespace jf {
// A turn in the palm's frame is ambiguous near a half turn. A turn in
// the forearm is not: the thumb must pass through the *inside* of the
// elbow. Resolve the path of the radius first, then the wrist hinges.
namespace wrist {
struct Mark {
    Frame palm,goal;
    V fore{},zero{},elbow{};
    float elbowAngle=0,twist=0,drift=0;
    float lock=0,weight=0;
    Q q{};
};
inline float soften(float x,float knee,float stop){
    float q=fabsf(x);
    if(q<knee)return x;
    return copysignf(knee+(stop-knee)*tanhf((q-knee)/(stop-knee)),x);
}
inline float protectedPose(const Take& take,int i,Role who,int h,V palm,bool chin=false){
    auto& a=take.at(i);
    auto& p=a.actor[who];
    const auto& id=take.id;
    if(!p.visible)return 1;
    if(id=="00"||(id=="01"&&a.time<(who==JUNE?28.886f:28.412f)))return 1;
    if(who==JUNE&&h&&id=="01"&&a.velvet>0)return ss(0,.24f,a.velvet);
    float glass=0;
    if(who==FELIX){
        if(h&&a.prop[PHONE].visible&&(id=="02"||id=="11"||id=="12")&&
           (a.handset>0||phoneTime(id,a.time)>-.764f))return 1;
        if(id=="17"&&a.time>(h?34.138f:36.291f))return 1;
        if(id=="19"&&a.prop[LETTER].visible&&h&&a.time<37.56f)return 1;
        if(id.starts_with("05")&&h&&a.prop[CARTON].visible)return 1;
        if((id=="01"||id=="13")&&!h&&a.prop[TUMBLER].visible)
            glass=ss(218,116,len(a.prop[TUMBLER].model.local(palm)-V{0,54,0}));
        if(id.starts_with("16")&&a.prop[MUG].visible&&len(palm-a.prop[MUG].model.o)<163)return 1;
        if((id=="16"&&fabsf(a.time-45.38f)<1.36f)||(id=="17"&&a.time<2.13f))return 1;
    }
    if(who==JUNE&&h&&((id=="10"&&fabsf(a.time-44.75f)<.68f)||
                      (id=="13"&&fabsf(a.time-4.12f)<.71f)))return 1;
    float face=len(p.bone[HEAD].o-palm);
    float lock=fmaxf(glass,ss(.002f,.211f,p.anchor[h]));
    if(chin)return lock;
    float cushion=who==FELIX&&h?ss(274,208,face):ss(199,145,face);
    return fmaxf(cushion,lock);
}
// A hinge swing has no twist. Parallel transport the dorsal direction
// back along that swing before measuring pronation.
inline V transport(V a,V b,V n){
    V v=cross(a,b);
    return n+cross(v,n)+cross(v,cross(v,n))/fmaxf(.001f,1+dot(a,b));
}
// Lead with the wrist as the hand passes the rounded edge. Correcting
// the five pads separately lets a fingertip jump from the top surface
// to the vertical edge in one frame. Fit a continuous lift first, with
// a separate clearance for cups above the oak.
inline void overEdge(Take& take,Role who,int side,const vector<Mark>& marks){
    int k=side?WRIST_R:WRIST_L;
    int n=int(marks.size());
    vector<float> need(n),rise(n);
    auto pose=[&](int i)->Pose&{return take.frames[i].actor[who];};
    for(int i=0;i<n;i++)if(pose(i).visible&&marks[i].lock<1){
        auto& a=take.frames[i];
        auto& p=pose(i);
        float high=ss(593,664,p.bone[k].o.y);
        if(high==0)continue;
        auto probe=[&](V v,float r){
            float x=fabsf(v.x)-489,z=fabsf(v.z)-329;
            float d=fminf(fmaxf(x,z),0.f)+hypotf(fmaxf(0,x),fmaxf(0,z))-61-r;
            float top=ss(21,-.3f,d)*ss(515,584,v.y)*(631.62f+r-v.y);
            need[i]=fmaxf(need[i],top);
            for(auto item:{TUMBLER,MUG,MUG2}){
                auto& cup=a.prop[item];
                if(!cup.visible||fabsf(cup.model.o.y-630)>6)continue;
                V q=cup.model.local(v);
                float height=item==TUMBLER?115:100;
                if(q.y>height+r+3||q.y<30)continue;
                float d=hypotf(q.x,q.z)-(item==TUMBLER?36.5f:40.f)-r;
                float lid=ss(23,-1,d)*ss(30,78,q.y)*(height+r+2-q.y);
                need[i]=fmaxf(need[i],lid);
            }
        };
        for(auto& digit:p.finger[side])for(int j=0;j<4;j++){
            auto q=digit[j];
            probe(q.xyz,q.w);
            if(j>0){
                q=(q+digit[j-1])*.5f;
                probe(q.xyz,q.w);
            }
        }
        need[i]*=high*(1-marks[i].lock);
    }
    for(int i=0;i<n;i++)if(need[i]>.05f){
        float width=5+sqrtf(need[i])*1.14f;
        for(int j=std::max(0,i-19);j<=std::min(n-1,i+19);j++){
            float w=ss(width,0,abs(i-j));
            rise[j]=fmaxf(rise[j],need[i]*w);
        }
    }
    for(int i=0;i<n;i++)if(pose(i).visible&&marks[i].lock<1){
        float w=0,amount=0;
        for(int j=std::max(0,i-6);j<=std::min(n-1,i+6);j++){
            float c=bell(.424f*(i-j));
            w+=c;amount+=c*rise[j];
        }
        float lift=fmaxf(need[i],amount/w)*(1-marks[i].lock);
        if(lift>.01f)Gesture(pose(i),side).shift(Y*lift,.49f);
    }
}
inline void path(Take& take,Role who,int side){
    const int n=int(take.frames.size()),k=side?UPPER_R:UPPER_L;
    const float sign=side?-1.f:1.f;
    auto pose=[&](int i)->Pose&{return take.frames[i].actor[who];};
    vector<Mark> marks(n);
    auto range=[&](int i,int radius,auto fn){
        for(int j=std::max(0,i-radius);j<=std::min(n-1,i+radius);j++)if(pose(j).visible)
            fn(marks[j],j,float(j-i));
    };
    for(int i=0;i<n;i++)if(pose(i).visible){
        auto& p=pose(i);
        auto& m=marks[i];
        auto& b=p.bone;
        m.palm=Hand::plane(p,side);
        m.elbow=b[k+1].o;
        m.fore=unit(m.palm.o-m.elbow);
        V arm=unit(m.elbow-b[k].o);
        m.elbowAngle=acosf(std::clamp(dot(m.fore,arm),-1.f,1.f))/deg;
        m.zero=sign*unit(cross(m.fore,arm),b[CHEST].x);
        V flat=transport(m.palm.z,m.fore,m.palm.y);
        m.twist=atan2f(dot(m.fore,cross(m.zero,flat))*sign,dot(m.zero,flat))/deg;
        V center=(p.finger[side][1][0].xyz+p.finger[side][2][0].xyz)*.5f;
        float protect=protectedPose(take,i,who,side,center);
        if(protect>0)range(i,9,[&](Mark& g,int,float d){
            g.lock=fmaxf(g.lock,protect*ss(10,2,fabsf(d)));
        });
        float force=ss(65,109,fabsf(m.twist))*ss(20,44,m.elbowAngle);
        if(force>0)range(i,18,[&](Mark& g,int,float d){
            g.drift=fmaxf(g.drift,force*ss(19,7,fabsf(d)));
        });
    }
    for(int i=0;i<n;i++)if(pose(i).visible){
        auto& m=marks[i];
        auto& palm=m.palm;
        V f=m.fore;
        float roll=soften(m.twist,64,89);
        // An inverted in-between has very low confidence. Read the
        // gestures on either side in anatomical coordinates, never
        // taking a circular mean through the back of the forearm.
        if(m.drift>0){
            float turn=0,w=0;
            range(i,19,[&](Mark& j,int,float d){
                float c=ss(175,158,fabsf(j.twist))*ss(13,39,j.elbowAngle);
                float g=bell(.123f*d);
                turn+=g*(c*soften(j.twist,65,88)+.038f*68*j.palm.y.y);
                w+=g*(c+.038f);
            });
            roll=mix(roll,turn/w,m.drift*ss(17,39,m.elbowAngle));
        }
        V y=rot(m.zero,f,sign*roll*deg);
        V x=unit(cross(y,f));
        // Use separate ranges for flexion and radial deviation. Aim the
        // palm through the same arc even when the thumb changes sides.
        V swing=cross(f,palm.z);
        float theta=atan2f(len(swing),dot(f,palm.z));
        V spin=unit(swing)*(theta/deg);
        float flex=soften(dot(spin,x),24,45);
        float dev=soften(dot(spin,y),13,24);
        V hinge=x*flex+y*dev;
        V axis=unit(hinge);
        float amount=len(hinge)*deg;
        Frame goal=Frame::look(palm.o,rot(f,axis,amount),rot(y,axis,amount));
        // A straight arm does not define a roll plane.
        float hinged=ss(11,33,m.elbowAngle);
        m.goal=shortTurn(palm,goal,hinged*(1-m.lock));
        m.q=simd_quaternion(simd_matrix(m.goal.x,m.goal.y,m.goal.z)).vector;
        if(i&&pose(i-1).visible&&simd_dot(m.q,marks[i-1].q)<0)m.q=-m.q;
    }
    // Filter the full frame and the finger offsets separately. A palm
    // roll should never shrink the knuckles or exchange the fingers.
    for(int i=1;i<n;i++)if(pose(i).visible&&pose(i-1).visible){
        auto& m=marks[i];
        auto& prev=marks[i-1];
        float speed=simd_length(m.q-prev.q)*2/deg;
        float weight=ss(3.18f,10.42f,speed);
        if(i+1<n&&pose(i+1).visible){
            auto& next=marks[i+1];
            weight=fmaxf(weight,ss(2.41f,8.95f,len(m.palm.o*2-prev.palm.o-next.palm.o)));
            weight=fmaxf(weight,ss(2,9,simd_length(m.q*2-prev.q-next.q)*2/deg));
        }
        if(weight>0)range(i,17,[&](Mark& g,int,float d){
            g.weight=fmaxf(g.weight,weight*ss(18,4,fabsf(d+.5f)));
        });
    }
    struct Key { V fingers[5][4]; };
    vector<Key> local(n);
    for(int i=0;i<n;i++)if(pose(i).visible)
        for(int d=0;d<5;d++)for(int j=0;j<4;j++)
            local[i].fingers[d][j]=marks[i].palm.local(pose(i).finger[side][d][j].xyz);
    for(int i=0;i<n;i++)if(pose(i).visible){
        auto& m=marks[i];
        if(m.lock>=1)continue;
        V w{},pole{};
        Q rotation{};
        float total=0;
        Key shape{};
        float fade=(1-m.lock)*m.weight;
        if(fade>0)range(i,16,[&](Mark& g,int j,float d){
            float r=bell(d*.146f);
            rotation+=r*g.q;
            float c=bell(d*.289f);
            w+=c*g.goal.o;pole+=c*g.elbow;
            for(int f=0;f<5;f++)for(int k=0;k<4;k++)
                shape.fingers[f][k]+=c*local[j].fingers[f][k];
            total+=c;
        });
        auto& p=pose(i);
        auto& b=p.bone;
        Frame result=m.goal;
        if(fade>0&&simd_length_squared(rotation)>.01f){
            auto q=simd_quaternion(simd_normalize(rotation));
            Frame smooth{w/total,simd_act(q,X),simd_act(q,Y),simd_act(q,Z)};
            result=shortTurn(m.goal,smooth,fade);
            b[k+1].o=mix(b[k+1].o,pole/total,.818f*fade);
        }
        Frame& wrist=b[k+2];
        auto to=[&](V v){return result.dir({dot(v,m.palm.x),dot(v,m.palm.y),dot(v,m.palm.z)});};
        wrist={result.o,to(wrist.x),to(wrist.y),to(wrist.z)};
        for(int d=0;d<5;d++)for(int j=0;j<4;j++){
            auto& a=p.finger[side][d][j];
            V l=local[i].fingers[d][j];
            if(fade>0)l=mix(l,shape.fingers[d][j]/total,.832f*fade);
            a.xyz=result.at(l);
        }
    }
    overEdge(take,who,side,marks);
}
// The effort of moving the door and kettle falls away over several
// frames. Leave the grip intact until the curled fingertips have cleared
// the handle, then absorb its momentum into the whole arm. Work in the
// same frame for the arm and its five finger chains.
inline float release(const Take& t,int i,Role r,int h){
    auto& a=t.at(i);
    if(!a.actor[r].visible)return 0;
    float v=a.time;
    if(r==FELIX&&h==0&&t.id=="10"&&v>31&&v<33.9f)return ss(32.473f,32.746f,v);
    if(r==JUNE&&h==0&&t.id=="14"&&v<2.23f)return ss(1.125f,1.37f,v);
    if(r==JUNE&&h==1&&t.id=="16"&&v<4.19f)return ss(2.984f,3.228f,v);
    if(r==FELIX&&h==1&&t.id=="15"&&v<4.88f)return ss(2.389f,2.094f,v)+ss(3.153f,3.425f,v);
    if(t.id=="17"&&r==FELIX&&!h&&v>35.9f)return ss(36.727f,36.469f,v);
    auto& p=a.actor[r];
    V m=(p.finger[h][1][0].xyz+p.finger[h][2][0].xyz)*.5f;
    return 1-protectedPose(t,i,r,h,m);
}
inline void decelerate(Take& take,Role role,int side,bool tools,Mesh* chin=nullptr){
    int n=int(take.frames.size());
    auto pose=[&](int i)->Pose&{return take.frames[i].actor[role];};
    int k=side?WRIST_R:WRIST_L;
    struct Step {
        V w{},e{},tip[5]{},offset[5][4]{};
        Q q{};
        float freedom=0,weight=0;
    };
    vector<Step> a(n);
    for(int i=0;i<n;i++)if(pose(i).visible){
        auto& m=a[i];
        auto& p=pose(i);
        auto& w=p.bone[k];
        m.freedom=release(take,i,role,side);
        if(role==FELIX&&side&&p.bone[HIPS].o.y<550&&
           len(p.finger[1][1][1].xyz-p.bone[HEAD].o)<239)m.freedom=0;
        if(role==FELIX&&take.id.starts_with("16")&&len(w.o-take.at(i).prop[MUG].model.o)<254)m.freedom=0;
        if(chin&&p.bone[HIPS].o.y<550){
            // Absorb the swing on the way in and out of a chin rest.
            // Keep ordinary grips, including phone and eyelid contacts.
            V center=(p.finger[side][1][0].xyz+p.finger[side][2][0].xyz)*.5f;
            m.freedom=1-protectedPose(take,i,role,side,center,true);
        }
        m.w=w.o;
        m.e=p.bone[k-1].o;
        m.q=simd_quaternion(simd_matrix(w.x,w.y,w.z)).vector;
        if(i&&simd_dot(m.q,a[i-1].q)<0)m.q=-m.q;
        for(int j=0;j<5;j++){
            m.tip[j]=p.finger[side][j][3].xyz;
            for(int b=0;b<4;b++)m.offset[j][b]=w.local(p.finger[side][j][b].xyz);
        }
    }
    vector<float> freedom(n);
    for(int i=0;i<n;i++){
        float min=a[i].freedom;
        for(int j=std::max(0,i-9);j<=std::min(n-1,i+9);j++)
            min=fminf(min,1-(1-a[j].freedom)*ss(10,0,abs(i-j)));
        freedom[i]=min;
    }
    for(int i=1;i<n-1;i++){
        if(!pose(i).visible||!pose(i-1).visible||!pose(i+1).visible)continue;
        auto& m=a[i];auto& l=a[i-1];auto& r=a[i+1];
        float move=ss(25,51,len(m.w-l.w));
        float turn=ss(6,12,simd_length(m.q-l.q)*2/deg);
        float impulse=0;
        for(int d=0;d<5;d++)impulse=fmaxf(impulse,len(l.tip[d]+r.tip[d]-m.tip[d]*2));
        float strength=std::max({move,turn,ss(4.1f,11.2f,impulse)});
        if(chin)strength=fmaxf(ss(7.6f,12,impulse),ss(7.5f,11.7f,simd_length(m.q-l.q)*2/deg));
        if(!strength)continue;
        for(int j=std::max(0,i-15);j<=std::min(n-1,i+15);j++)
            a[j].weight=fmaxf(a[j].weight,strength*ss(15,4,abs(i-j)));
    }
    for(int i=0;i<n;i++){
        auto& m=a[i];
        bool timed=role==JUNE?(side?take.id=="16"&&i<129:take.id=="14"&&i<92):
                     (side?take.id=="15"&&i<130:take.id=="10"&&i>941&&i<1019);
        float reach=0;
        if(role==JUNE&&side&&take.id=="16")reach=ss(125,109,i);
        if(role==JUNE&&!side&&take.id=="14")reach=ss(92,65,i);
        if(role==FELIX&&side&&take.id=="15")reach=ss(133,118,i);
        if(role==FELIX&&!side&&take.id=="10")reach=ss(930,953,i)*ss(1029,1008,i);
        if(role==FELIX&&!side&&take.id=="17")reach=ss(1057,1079,i);
        float w=(timed?m.freedom:freedom[i])*m.weight*(tools?reach:1-reach);
        if(chin)w=freedom[i]*m.weight*(1-reach)*ss(616,549,pose(i).bone[HIPS].o.y);
        if(w<.0001f||!pose(i).visible)continue;
        Step sm{};
        float mass=0;
        for(int j=std::max(0,i-12);j<=std::min(n-1,i+12);j++)if(pose(j).visible){
            float t=bell((chin?.198f:.199f)*(i-j));
            mass+=t;
            auto& s=a[j];
            sm.w+=s.w*t;sm.e+=s.e*t;
            sm.q+=s.q*t;
            for(int d=0;d<5;d++)for(int b=0;b<4;b++)sm.offset[d][b]+=s.offset[d][b]*t;
        }
        if(simd_length_squared(sm.q)<.01f)continue;
        auto q=simd_quaternion(simd_normalize(sm.q));
        Gesture hand(pose(i),side);
        Frame dest{sm.w/mass,simd_act(q,X),simd_act(q,Y),simd_act(q,Z)};
        hand.wrist=shortTurn(hand.wrist,dest,w*.958f);
        hand.elbow.o=mix(m.e,sm.e/mass,.897f*w);
        for(int d=0;d<5;d++)for(int b=0;b<4;b++){
            V offset=mix(m.offset[d][b],sm.offset[d][b]/mass,w*.86f);
            hand.finger[d][b].xyz=hand.wrist.at(offset);
        }
        // Give the ring finger enough room to clear the kettle's
        // handle as the hand passes it on its way to the cup.
        if(tools&&take.id=="16"&&role==JUNE&&side){
            float t=take.at(i).time;
            hand.shift(Y*(33.f*bell((t-3.227f)/.113f)*ss(2.94f,3.118f,t)));
        }
        if(chin){
            auto& p=pose(i);
            Frame h=p.skull(FELIX);
            V v=h.local(p.finger[1][1][1].xyz)/dot(h.x,h.x);
            if(len(v-V{0,-112,50})<79&&h.local(hand.wrist.o).y<-91){
                float gap=chinGap(p,*chin);
                if(gap<-.19f)hand.shift(unit(h.y)*(gap+.19f));
            }
        }
        elbowArc(pose(i),side,role==JUNE?1.f:1.06f);
    }
}

// A contact correction at an individual finger can still leave a kink
// after the wrist and elbow have settled. Ease the free hand in its own
// moving frame. Do not drag the fingers along a handle or across his eye.
inline void follow(Take& take,Role role,int side){
    int n=int(take.frames.size());
    int k=side?WRIST_R:WRIST_L;
    struct Key{
        V local[5][4]{},swing{};
        Q q{};
        float flex=0,ease=0,turn=0,lock=0,soft=0,travel=0;
        V wrist{},elbow{};
    };
    vector<Key> keys(n);
    auto pose=[&](int i)->Pose&{return take.frames[i].actor[role];};
    auto& id=take.id;
    auto spread=[&](int i,int radius,float amount,float Key::*value){
        if(amount<=0)return;
        for(int j=std::max(0,i-radius);j<=std::min(n-1,i+radius);++j)
            keys[j].*value=fmaxf(keys[j].*value,amount*ss(radius+1,.18f*radius,abs(j-i)));
    };
    for(int i=0;i<n;i++){
        auto& a=take.frames[i];
        auto& p=pose(i);
        if(!p.visible){spread(i,5,1,&Key::lock);continue;}
        auto& key=keys[i];
        Frame h=p.bone[k];
        key.wrist=h.o;key.elbow=p.bone[k-1].o;
        key.q=simd_quaternion(simd_matrix(h.x,h.y,h.z)).vector;
        if(i&&simd_dot(key.q,keys[i-1].q)<0)key.q=-key.q;
        for(int d=0;d<5;d++)for(int j=0;j<4;j++)key.local[d][j]=h.local(p.finger[side][d][j].xyz);
        V center=(p.finger[side][1][0].xyz+p.finger[side][2][0].xyz)*.5f;
        float lock=protectedPose(take,i,role,side,center);
        if(role==FELIX&&!side&&id=="01"&&i>=2289&&i<2324)lock=ss(2293,2289,i);
        if(role==FELIX&&!side&&id=="16"&&i>=1368&&i<1408)lock=ss(1372,1368,i);
        if(role==FELIX&&side&&id=="15"&&i<131)lock=1;
        if(role==JUNE&&(!side&&id=="14"&&i<49))lock=1;
        if(role==JUNE&&side&&id=="16"&&i<123)lock=1;
        if(role==JUNE&&side&&(id=="10"||id=="13")){
            float since=a.time-(id=="10"?44.75f:4.12f);
            if(since>0&&since<.72f)lock=ss(.218f,.093f,since);
        }
        if(role==FELIX&&id.starts_with("16")&&len(center-a.prop[MUG].model.o)<142)lock=1;
        if(role==FELIX&&h.o.y>676&&!side&&id=="16"&&i>1461&&i<1600){
            key.soft=ss(94,143,len(center-a.prop[MUG].model.o));
        }
        if(role==FELIX&&!side&&(id=="01"||id=="13")&&a.prop[TUMBLER].visible){
            float near=len(a.prop[TUMBLER].model.local(center)-V{0,54,0});
            key.soft=ss(111,161,near);
            if((id=="13"&&i>1804&&i<2038)||(id=="01"&&i>2744&&i<2947)){
                lock=ss(254,161,near);
                key.soft=ss(97,138,near);
            }
            if(id=="01"&&i>=2290&&i<2323)key.soft=1;
        }
        spread(i,5,lock,&Key::lock);
        // Roll flexion into the forearm on a wide gesture.
        Frame palm=Hand::plane(p,side);
        V f=unit(h.o-p.bone[k-1].o);
        float v=asinf(std::clamp(dot(f,palm.x),-1.f,1.f))/deg;
        float u=asinf(std::clamp(dot(f,palm.y),-1.f,1.f))/deg;
        key.swing=deg*(palm.y*(v-soften(v,23,34))-palm.x*(u-soften(u,42,55)));
        float room=ss(141,219,len(center-p.bone[HEAD].o));
        key.flex=room*ss(657,794,h.o.y);
        if(id=="14"&&role==JUNE&&!side&&i<69)key.flex=0;
    }
    for(int i=1;i<n-1;i++){
        auto& p=pose(i);
        if(!p.visible||!pose(i-1).visible||!pose(i+1).visible)continue;
        float impulse=0;
        for(int d=0;d<5;d++){
            auto tip=[&](int j){return pose(j).finger[side][d][3].xyz;};
            impulse=fmaxf(impulse,len(tip(i-1)-2*tip(i)+tip(i+1)));
        }
        float roll=2*simd_length(keys[i].q-keys[i-1].q)/deg;
        spread(i,8,ss(5.2f,12,impulse),&Key::ease);
        spread(i,11,ss(6.4f,11.5f,roll),&Key::turn);
        V change=keys[i-1].wrist+keys[i+1].wrist-2*keys[i].wrist;
        float walk=ss(432,553,p.bone[HIPS].o.y);
        float stop=ss(5.79f,10.6f,len(change));
        spread(i,12,stop*walk,&Key::travel);
    }
    for(int i=0;i<n;i++)if(pose(i).visible){
        auto& key=keys[i];
        float free=1-key.lock;
        if(free<.001f&&key.soft==0)continue;
        if(key.ease==0&&key.turn==0&&key.travel==0&&!key.flex)continue;
        V swing{};
        Q rotation{};
        float weight=0;
        for(int j=std::max(0,i-9);j<=std::min(n-1,i+9);j++)if(pose(j).visible){
            float g=bell((i-j)*.364f);
            swing+=g*keys[j].swing*keys[j].flex;
            rotation+=bell((i-j)*.263f)*keys[j].q;
            weight+=g;
        }
        auto& p=pose(i);
        Gesture hand(p,side);
        Frame h=hand.wrist;
        float ease=key.ease*fmaxf(free,key.soft);
        float turn=fmaxf(key.turn,.62f*key.ease);
        if(turn>.001f&&simd_length_squared(rotation)>.01f){
            auto q=simd_quaternion(simd_normalize(rotation));
            h=shortTurn(h,{h.o,simd_act(q,X),simd_act(q,Y),simd_act(q,Z)},.867f*turn*free);
        }
        V axis=unit(swing);
        float amount=.694f*len(swing)/weight*free;
        if(amount>.0001f)h={h.o,rot(h.x,axis,amount),rot(h.y,axis,amount),rot(h.z,axis,amount)};
        if(role==FELIX&&!side&&id=="16"){
            // The left hand travels across the near rim as it drops
            // from his chest. Clear the top before uncurling the fingers.
            float arc=bell((i-1570.44f)/5.47f);
            h.o+=V{0,45,12}*arc;
            hand.elbow.o+=V{0,22,6}*arc;
        }
        if(key.travel>0&&free>0){
            // Let the arm trail a fast change of direction, including
            // the last step before sitting down. A short arc to the
            // outside keeps the palm clear of the moving leg.
            auto hip=p.bone[HIPS];
            V sum{},post{};
            float weight=0;
            for(int j=std::max(0,i-9);j<=std::min(n-1,i+9);j++)if(pose(j).visible){
                float g=bell((i-j)*.301f);
                sum+=g*keys[j].wrist;post+=g*keys[j].elbow;
                weight+=g;
            }
            V out=hip.x*(side?-1.f:1.f);
            float room=dot(key.wrist-hip.o,out);
            float wide=ss(111,192,room)*ss(697,806,hip.o.y);
            float limit=7+30*ss(176,263,room)+58*wide;
            auto change=[&](V v){
                float a=dot(v,out);
                if(a<0)v+=out*(limit*tanhf(a/limit)-a);
                return v*(.884f*free*key.travel);
            };
            h.o+=change(sum/weight-h.o);
            hand.elbow.o+=change(post/weight-hand.elbow.o);
        }
        hand.wrist=h;
        for(int d=0;d<5;d++)for(int j=0;j<4;j++){
            V x=key.local[d][j];
            if(ease>0){
                float mass=0;
                V mean{};
                for(int t=std::max(0,i-4);t<=std::min(n-1,i+4);t++)if(pose(t).visible){
                    float g=bell((t-i)*.559f);
                    mean+=g*keys[t].local[d][j];mass+=g;
                }
                x=mix(x,mean/mass,.91f*ease);
            }
            hand.finger[d][j].xyz=h.at(x);
        }
    }
}
// The fast turn on the way into a grip finishes in the air. Smooth
// the endpoints in world space too, so the curled fingers don't hitch
// as the palm changes from a free swing to a frame fixed on the glass.
inline void releaseGlass(Take& take){
    if(take.id!="01"&&take.id!="13")return;
    auto soften=[&](int rest,int grip){
        if(std::max(rest,grip)>=int(take.frames.size()))return;
        int d=grip>rest?1:-1;
        int n=abs(grip-rest);
        auto frame=[&](int i)->Pose&{return take.frames[rest+i*d].actor[FELIX];};
        vector<Pose> keys;
        for(int i=0;i<=n;i++)keys.push_back(frame(i));
        for(int i=2;i<n-1;i++){
            float ease=bump(2,6,n-5,n-1,i);
            auto& p=frame(i);
            auto blend=[&](auto read){
                V mean{};
                float mass=0;
                for(int j=-2;j<=2;j++){
                    float w=bell(.658f*j);
                    mean+=read(keys[i+j])*w;mass+=w;
                }
                return mix(read(p),mean/mass,.906f*ease);
            };
            const Frame& glass=take.frames[rest+i*d].prop[TUMBLER].model;
            float fly=grip==2007?6.79f:grip==2779?3.76f:2.1f;
            float curl=fly*bell((i-n+5.11f)*.467f)*ease;
            for(int j=0;j<5;j++)for(int k=0;k<4;k++){
                V x=blend([&](const Pose& b){return b.finger[0][j][k].xyz;});
                auto q=glass.local(x);
                q.y=0;
                p.finger[0][j][k].xyz=x+glass.dir(unit(q))*curl*ss(0,3,k);
            }
            for(auto k:{WRIST_L,ELBOW_L})
                p.bone[k].o=blend([&](const Pose& b){return b.bone[k].o;});
        }
    };
    if(take.id=="01"){soften(2759,2779);soften(2934,2912);}
    else{soften(1820,1840);soften(2026,2007);}
}
// As the offer lands the last supporting finger slides under the
// corner. Following the sheet all the way to the desk flexed the wrist
// twice, once on release and again as the hand cleared the phone.
inline void releasePaper(Take& take){
    if(take.id!="01"||take.frames.size()<868)return;
    auto pose=[&](int i)->Pose&{return take.frames[i].actor[FELIX];};
    std::array<V,11> pad;
    for(int i=845;i<=855;i++)pad[i-845]=pose(i).finger[1][1][3].xyz;
    // Rotate about the supporting pad first. Carry the rotation back
    // to the wrist as the page falls away. The forearm at extension
    // gives a stable swing axis through the change in elbow direction.
    Frame peak=Hand::plane(pose(851),1);
    V arc=unit(cross(peak.z,peak.o-pose(851).bone[ELBOW_R].o));
    for(int i=845;i<865;i++){
        auto& p=pose(i);
        Gesture hand(p,1);
        Frame palm=Hand::plane(p,1),w=hand.wrist;
        V fore=unit(w.o-hand.elbow.o);
        V axis=unit(mix(unit(cross(palm.z,fore)),arc,.72f));
        auto q=simd_quaternion(.484f*bump(844,851.7f,854,865,i),axis);
        auto turn=[&](V v){return simd_act(q,v);};
        V pivot=mix(w.o,p.finger[1][1][3].xyz,.9f*ss(856.5f,848,i));
        V origin=pivot+turn(w.o-pivot);
        hand.move({origin,turn(w.x),turn(w.y),turn(w.z)},.682f);
    }
    // Filter the translation and the shortest turn together. Leave the
    // fingers in wrist space to retain their length and the open pinch.
    std::array<Frame,27> path;
    for(int i=841;i<=867;i++)path[i-841]=pose(i).bone[WRIST_R];
    auto quat=[](Frame f){return simd_quaternion(simd_matrix(f.x,f.y,f.z)).vector;};
    for(int i=846;i<=862;i++){
        Gesture hand(pose(i),1);
        Q center=quat(hand.wrist),sum{};
        V origin{};
        float weight=0;
        for(int j=-5;j<=5;j++){
            auto& sample=path[i+j-841];
            float g=bell(j/2.19f);
            weight+=g;
            origin+=sample.o*g;
            Q r=quat(sample);
            sum+=r*(simd_dot(center,r)<0?-g:g);
        }
        auto q=simd_quaternion(simd_normalize(sum));
        Frame goal{origin/weight,simd_act(q,X),simd_act(q,Y),simd_act(q,Z)};
        hand.move(shortTurn(hand.wrist,goal,bump(845,849,856,863,i)),.42f);
    }
    // Keep the pad behind the moving paper until it clears the edge.
    // Relax the thumb on the printed side instead of dragging it across.
    for(int i=845;i<=855;i++){
        Gesture hand(pose(i),1);
        V normal=take.at(i).prop[LETTER].model.z;
        float drift=dot(hand.finger[1][3].xyz-pad[i-845],normal);
        float gap=4.4f*bump(844,848.5f,850,853,i);
        hand.shift(-normal*((drift+gap)*ss(853,849,i)),.56f);
        float lift=5.4f*bump(844,848,851,856,i);
        for(int j=1;j<4;j++)hand.finger[4][j].xyz+=normal*(ss(0,2.65f,j)*lift);
    }
}
// As a handle slips free, slow the palm and fingertips together.
// Keep this easing outside the loaded part of the grip.
inline void guideRelease(Take& take){
    releasePaper(take);
    auto glide=[&](int side,int lo,int hi,float strength){
        if(hi+2>=int(take.frames.size()))return;
        auto pose=[&](int i)->Pose&{return take.frames[i].actor[FELIX];};
        auto wrist=[&](int i){return pose(i).bone[side?WRIST_R:WRIST_L].o;};
        vector<Pose> source;
        for(int i=lo-2;i<=hi+2;i++)source.push_back(pose(i));
        for(int i=lo;i<=hi;i++){
            auto read=[&](auto value){
                V total{};
                float amount=0;
                for(int j=-2;j<=2;j++){
                    float w=bell(.794f*j);
                    total+=value(source[i-lo+2+j])*w;amount+=w;
                }
                return total/amount;
            };
            float w=bump(lo,lo+3,hi-3,hi,i)*strength;
            auto& p=pose(i);
            Gesture hand(p,side);
            hand.wrist.o=mix(wrist(i),read([&](const Pose& q){return q.bone[side?WRIST_R:WRIST_L].o;}),w);
            for(int d=0;d<5;d++)for(int k=0;k<4;k++){
                auto& x=p.finger[side][d][k];
                x.xyz=mix(x.xyz,read([&](const Pose& q){return q.finger[side][d][k].xyz;}),w);
            }
        }
    };
    // Felix turns his palm back toward his chest as he leaves the
    // cup. Take some of the roll earlier, after the last loaded pad.
    if(take.id=="01"||take.id=="16"){
        const int pivot=take.id=="01"?2039:1532;
        auto pose=[&](int i)->Pose&{return take.frames.at(pivot+i).actor[FELIX];};
        Frame path[37];
        for(int k=-18;k<=18;k++)path[k+18]=pose(k).bone[WRIST_L];
        for(int i=-10;i<=10;i++){
            Gesture h(pose(i),0);
            auto quat=[](Frame f){return simd_quaternion(simd_matrix(f.x,f.y,f.z)).vector;};
            Q center=quat(h.wrist),total{};
            for(int k=-8;k<=8;k++){
                Q q=quat(path[i+k+18]);
                total+=q*bell(k/4.44f)*(simd_dot(q,center)<0?-1.f:1.f);
            }
            auto q=simd_quaternion(simd_normalize(total));
            float weight=bump(-10,-3,3,10,i)*(take.id=="01"?.935f:.954f);
            if(weight>0)h.move(shortTurn(h.wrist,{h.wrist.o,simd_act(q,X),simd_act(q,Y),simd_act(q,Z)},weight),0);
            if(take.id=="16"){
                const auto& mug=take.frames.at(pivot+i).prop[MUG].model;
                float arc=bell((i-0.16f)/4.95f)*bump(-10,-5,5,10,i);
                h.shift((mug.z*16+Y*13)*arc,.54f);
            }
        }
    }
    if(take.id=="10")glide(0,972,982,.91f);
    if(take.id=="15")glide(1,95,107,.78f);
}
} // namespace wrist
inline void wristPerformance(Take& take){
    for(auto who:{JUNE,FELIX})for(int side=0;side<2;side++)wrist::path(take,who,side);
}
} // namespace jf
