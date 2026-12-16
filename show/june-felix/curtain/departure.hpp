#pragma once
#include "movement.hpp"
#include "../footwear.hpp"

namespace jf::curtain {
// The west hallway, parquet, both rugs and common landing are at
// different heights. Sample the actual soles, including the inside
// edge on the turn through the door and both sides of the heel.
struct Threshold {
    vector<V> sole[2];
    explicit Threshold(Role role){
        for(int j=0;j<2;j++){
            Mesh local;
            Footwear{local,role,j?-1:1}.build();
            for(auto& v:local.v)if(v.p.y< -ankleHeight(role)+18)sole[j].push_back(v.p.xyz);
        }
    }
    static float elevation(V p){
        if(p.x>2583.5f)return -8;
        if(p.x< -2583.5f)return -7;
        if(fabsf(p.x-1887)<236.39f&&fabsf(p.z+608)<457.89f)return 12.5f;
        V q=rot(p-Z*23,Y,-.02f);
        if(fabsf(q.x)<1107.42f&&fabsf(q.z)<894.31f)return 3.5f;
        return -2.5f;
    }
    float gap(Frame foot,int side)const{
        float low=1e5f;
        for(V p:sole[side]){
            V w=foot.at(p);
            low=std::min(low,w.y-elevation(w));
        }
        return low;
    }
    static void place(Pose& p,int j,Frame target,V pole){
        int k=j?THIGH_R:THIGH_L;
        V& hip=p.bone[k].o;
        V& knee=p.bone[k+1].o;
        Frame& foot=p.bone[k+2];
        float upper=len(knee-hip),lower=len(foot.o-knee);
        foot=target;
        V ray=unit(foot.o-hip);
        float d=len(foot.o-hip);
        float pull=std::max(0.f,d-(upper+lower-.573f));
        if(pull>0){hip+=ray*pull;d-=pull;}
        float y=(sq(upper)-sq(lower)+sq(d))/(2*d);
        V normal=unit(pole-ray*dot(pole,ray),foot.z);
        knee=hip+ray*y+normal*root(sq(upper)-sq(y));
    }
    void seat(Pose& p)const{
        for(int j:{0,1}){
            int k=j?THIGH_R:THIGH_L;
            Frame foot=p.bone[k+2];
            float g=gap(foot,j);
            if(g>=-.04f)continue;
            foot.o.y-=g+.039f;
            place(p,j,foot,p.bone[k+1].o-p.bone[k].o);
        }
    }
};

// Ada takes a few quick strides across the room. The contact marks
// span the turn, so her run into the passage has one arc. Measure
// speed from the recorded route to shorten stance and increase the
// heel lift where she accelerates past the end of the table.
struct Dash : Threshold {
    static constexpr int beats[]={114,124,132,139,146,153,160,167,174,181,188,195,204,213};
    static constexpr int count=sizeof(beats)/sizeof(beats[0]);
    struct Landing {Frame mark;float tick,radius,speed;};
    Landing points[count];
    explicit Dash(const Take& take):Threshold(ADA){
        for(int i=0;i<count;i++){
            int f=beats[i];
            const Pose& p=take.frames.at(f).actor[ADA];
            auto at=[&](int k){return take.frames[f+k].actor[ADA].bone[HIPS].o;};
            V v=at(2)-at(-2);v.y=0;
            V z=unit(v,p.bone[HIPS].z);
            float speed=ss(32,86,len(v)*.25f);
            V side=unit(cross(Y,z));
            V toe=at(0)+side*(i%2?-1.f:1.f)*(54-9*speed)+z*9;
            toe.y=56;
            Frame base=Frame::look(toe,z);
            base.o.y-=gap(base,i%2);
            points[i]={base,float(f),3.12f-1.16f*speed,speed};
        }
    }
    Frame step(int j,float f)const{
        int k=j;
        while(k+4<count&&f>points[k+2].tick)k+=2;
        const auto& a=points[k];const auto& b=points[k+2];
        float start=a.tick+a.radius,finish=b.tick-b.radius;
        float u=ramp(start,finish,f),v=smooth(u);
        float speed=mix(a.speed,b.speed,v);
        Frame shoe=orient(a.mark,b.mark,v);
        float up=sinf(pi*u);
        float kick=up*(1+.417f*cosf(pi*u));
        // As the foot comes forward the knee leads and the heel lowers.
        float lift=kick*(49+speed*81)*(1-.375f*ss(.14f,.5f,u)*ss(.954f,.667f,u));
        float turn=.51f*ss(0,.27f,u)*ss(.846f,.39f,u)-.139f*ss(.62f,.86f,u)*ss(1,.892f,u);
        turn*=.393f+speed;
        shoe=shoe.turn(X,turn);
        shoe.o=mix(a.mark.o,b.mark.o,v);
        // The inside foot follows the curve of the hall instead of
        // cutting the chord across the planted ankle.
        auto& other=points[k+1];
        float side=j?-1.f:1.f;
        V normal=other.mark.x*side;
        float arc=dot(other.mark.o-(a.mark.o+b.mark.o)*.5f,normal)
                 +2*(54-9*other.speed);
        shoe.o+=normal*arc*(4*v*(1-v));
        V outside=shoe.x*side;
        shoe.o+=outside*((11+7*speed)*up*up);
        shoe.o.y+=std::max(lift,-gap(shoe,j));
        return shoe;
    }
    static void swing(Pose& p,int j,float weight,float run,float phase){
        auto& arm=p.bone[j?UPPER_R:UPPER_L];
        Gesture g(p,j);
        V z=unit(p.bone[HIPS].z*V{1,0,1});
        V across=unit(cross(Y,z)),out=across*(j?-1.f:1.f);
        float push=sinf(phase+.083f)*(j?-1.f:1.f);
        float up=-.276f+(.157f+.204f*run)*push;
        float bend=.691f+.348f*run+.063f*cosf(phase);
        V upper=g.elbow.o-arm.o,lower=g.wrist.o-g.elbow.o;
        V axis=unit(mix(unit(upper),unit(-Y*cosf(up)+z*sinf(up)+out*.149f),weight));
        V elbow=arm.o+axis*len(upper);
        V dest=unit(-Y*cosf(up+bend)+z*sinf(up+bend)+out*.038f);
        V aim=unit(mix(unit(lower),dest,weight));
        V turn=unit(cross(lower,aim),across);
        float theta=acosf(std::clamp(dot(unit(lower),aim),-1.f,1.f));
        auto frame=g.wrist;
        frame.o=elbow+aim*len(lower);
        frame.x=rot(frame.x,turn,theta);
        frame.y=rot(frame.y,turn,theta);
        frame.z=rot(frame.z,turn,theta);
        g.move(frame,0);
        g.elbow.o=elbow;
    }
    void crossRoom(Pose& p,float f)const{
        float active=bump(118,130,192,208,f);
        if(active<=0)return;
        int k=0;
        while(k+2<count&&f>points[k+1].tick)++k;
        auto& a=points[k];auto& b=points[k+1];
        float u=ramp(a.tick,b.tick,f);
        float phase=(k+u)*pi;
        float speed=mix(a.speed,b.speed,smooth(u));
        V root=p.bone[HIPS].o;
        V lateral=p.bone[HIPS].x;
        float level=474.5f-(9+8*speed)*cosf(2*phase);
        V shift=Y*(level-root.y)+lateral*(5*cosf(phase));
        studio::carry(p,Frame{shift*active},HIPS,FOOT_R);
        Frame lean=Frame{}.turn(lateral,.081f*speed*active).turn(Y,.105f*active*cosf(phase-.38f));
        studio::carry(p,studio::about(p.bone[HIPS].o,lean),SPINE,WRIST_R);
        p.lagY=mix(p.lagY,7.9f*sinf(2*phase-1.71f),active);
        p.lagX=mix(p.lagX,2.69f*cosf(phase-.738f),active);
        for(int j=0;j<2;j++){
            int l=j?THIGH_R:THIGH_L;
            auto foot=p.bone[l+2];
            auto mark=step(j,f);
            auto shoe=orient(foot,mark,active);
            shoe.o=mix(foot.o,mark.o,active);
            shoe.o.y+=std::max(0.f,-.038f-gap(shoe,j));
            V line=unit(foot.o-p.bone[l].o);
            V v=p.bone[l+1].o-p.bone[l].o;
            V old=unit(v-dot(v,line)*line,foot.z);
            V pole=unit(.633f*p.bone[HIPS].z+.367f*shoe.z+(j?-.132f:.132f)*lateral);
            place(p,j,shoe,mix(old,pole,active));
            swing(p,j,active,speed,phase);
        }
    }
};
// Keep one foot down through Felix's three changes of direction.
// The waiting foot holds the end of one step until the other toe
// lands. During the wave there is weight transfer but no travelling.
inline void brace(Take& take,const Threshold& floor){
    auto fix=[&](int side,int reference,int first,int start,int stop,int end){
        int k=side?THIGH_R:THIGH_L;
        Frame mark=take.frames.at(reference).actor[FELIX].bone[k+2];
        mark.o.y-=floor.gap(mark,side)+.021f;
        for(int i=first;i<=end;i++){
            auto& p=take.frames.at(i).actor[FELIX];
            auto foot=p.bone[k+2];
            float w=bump(first,start,stop,end,i);
            auto target=orient(foot,mark,w);
            target.o=mix(foot.o,mark.o,w);
            if(w<=0)continue;
            V ray=unit(foot.o-p.bone[k].o);
            V knee=p.bone[k+1].o-p.bone[k].o;
            V pole=unit(knee-ray*dot(knee,ray),mark.z);
            Threshold::place(p,side,target,pole);
        }
    };
    for(int i:{69,129,147,165}){
        fix(1,i-2,i-3,i-1,i,i+3);
        fix(0,i+2,i-2,i+1,i+2,i+4);
    }
    fix(0,252,249,251,252,254);
    fix(0,176,184,193,224,230);
    fix(1,176,184,193,221,226);
}
// Cut a slightly wider arc past the latch so the sleeve goes around
// the end of the door. Each shoe takes its part of the offset while
// the toe is lifted. Keep the plant and the swing on the same plane.
inline void roundDoor(Take& take){
    constexpr V room={-105,0,0};
    for(int i=88;i<289;i++){
        auto& p=take.frames[i].actor[FELIX];
        float body=1.63f*ss(88,116,i)-.63f*ss(123,150,i)
                   -.49f*ss(221,255,i)-.51f*ss(260,288,i);
        float left=1.51f*ss(101,108,i)+.03f*ss(124,130,i)-.54f*ss(139,148,i)
                   -.12f*ss(225,230,i)-.15f*ss(234,239,i)-.15f*ss(247,251,i)-.58f*ss(260,276,i);
        float right=.86f*ss(95,102,i)+.77f*ss(108,116,i)-.38f*ss(129,135,i)-.25f*ss(147,153,i)
                    -.07f*ss(221,225,i)-.17f*ss(229,234,i)-.15f*ss(238,243,i)
                    -.12f*ss(250,254,i)-.49f*ss(275,288,i);
        studio::carry(p,Frame{room*body},HIPS,WRIST_R);
        for(int j:{0,1}){
            auto k=j?THIGH_R:THIGH_L;
            V v=p.bone[k+1].o-p.bone[k].o;
            Frame foot=p.bone[k+2];
            for(int b=k;b<=k+2;b++)p.bone[b].o+=room*body;
            foot.o+=room*(j?right:left);
            Threshold::place(p,j,foot,v);
        }
    }
}
inline void departure(Take& take){
    roundDoor(take);
    // Carry the satchel and both puffs wide of the resting hand.
    // Apply the bend to the route before laying down contact marks.
    for(int i=141;i<=175;++i){
        auto& p=take.frames.at(i).actor[ADA];
        float bend=bump(141,159,161,175,i);
        studio::carry(p,Frame{Z*(102*bend)},HIPS,FOOT_R);
    }
    Dash child(take);
    Threshold adult(FELIX);
    brace(take,adult);
    for(auto& a:take.frames){
        if(a.time>9.5f)break;
        auto& ada=a.actor[ADA];
        auto& felix=a.actor[FELIX];
        if(ada.visible){
            child.seat(ada);
            child.crossRoom(ada,30*a.time);
        }
        if(felix.visible)adult.seat(felix);
    }
}
} // namespace jf::curtain
