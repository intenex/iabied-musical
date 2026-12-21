#pragma once
#include "movement.hpp"

namespace jf::curtain {
// Carry the elbow outside the rib cage on the way down from
// June's wave. Ease the palm over the table before turning back.
inline void afterWave(Pose& p,float i){
    float weight=bump(161,182,319,334,i)+bump(434,445,453,460,i);
    float lift=16.f*bump(160,167,174,183,i);
    float sweep=bump(105,114,117,126,i)+bump(152,162,165,174,i);
    lift+=18*bump(448,452,454,457,i);
    if(!weight&&!lift&&!sweep)return;
    auto& b=p.bone;
    Gesture g(p,0);
    auto& w=g.wrist.o;
    auto& e=g.elbow.o;
    V base=b[UPPER_L].o;
    float a=len(e-base),l=len(e-w);
    g.shift(Y*lift+V{-88,65,4}*sweep,.53f);
    Frame chest=b[CHEST];
    V forward=chest.local(w);
    float folded=ss(194,279,forward.z)*ss(176,86,forward.x);
    if(folded)g.shift(chest.x*(46*folded*weight),.5f);
    float clear=bump(438,446,450,457,i);
    if(clear)g.shift(chest.dir({24,0,61})*clear,.53f);
    V line=unit(w-base);
    float d=len(w-base);
    float along=(sq(d)+sq(a)-sq(l))/(2*d);
    V centre=base+line*along;
    V pole=chest.dir({.67f,-1,-.25f});
    V goal=unit(pole-line*dot(line,pole),chest.x);
    V start=e-centre;
    V arc=unit(start-line*dot(line,start),goal);
    e=centre+unit(mix(arc,goal,weight),goal)*root(sq(a)-sq(along));
}

// June puts both hands back on the closed computer. Sample the
// actual skinned pads in lid coordinates. The thumb can be below
// the other four fingers as it passes the edge of the oak top.
inline void atDesk(Take& take){
    constexpr int frames=483;
    Mesh skin;
    for(int side:{0,1}){
        vector<float> contact(frames);
        for(int i=0;i<frames;i++){
            auto& a=take.frames[i];
            const auto& computer=a.prop[LAPTOP];
            auto& p=a.actor[JUNE];
            if(!p.visible||!computer.visible||a.screen>0)continue;
            if(p.bone[side?WRIST_R:WRIST_L].o.y>823)continue;
            skin.reset();
            float scale=len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334;
            Hand hand(skin,p,Head(JUNE,p.e),scale,side);
            hand.sweep();hand.web();
            for(int j=0;j<5;j++)hand.finger(j);
            Frame lid=computer.model*Frame{{0,21,-108}}.turn(X,1.57f);
            auto& lift=contact[i];
            for(auto& v:skin.v){
                V point=v.p.xyz;
                if(point.y>660)continue;
                V q=lid.local(point);
                if(fabsf(q.x)<165&&fabsf(q.y-107)<115){
                    float logo=.81f*ss(23,18,hypotf(q.x,q.y-109));
                    lift=fmaxf(lift,(q.z+4.56f+logo)/(-lid.z.y));
                }
                if(point.y<631){
                    float x=fmaxf(fabsf(point.x)-489,0),z=fmaxf(fabsf(point.z)-329,0);
                    if(sq(x)+sq(z)<sq(67))lift=fmaxf(lift,630.52f-point.y);
                }
            }
        }
        for(int i=0;i<frames;i++){
            float rise=0;
            for(int j=std::max(0,i-7);j<=std::min(frames-1,i+7);j++)
                rise=fmaxf(rise,contact[j]*ss(8,.6f,abs(i-j)));
            if(rise<=0)continue;
            auto& p=take.frames[i].actor[JUNE];
            Gesture(p,side).shift(Y*rise,.52f);
            elbowArc(p,side,1);
        }
    }
}

// Put the recoveries of a wave or a release in the forearm first.
// Rotate the fingers with the palm. The opening of the fingers has a
// shorter follow-through, and a planted grip must retain its timing.
inline void carryArm(Take& take,Role who,int side,int lo,int hi,int fade,float radius){
    int joint=side?WRIST_R:WRIST_L;
    auto pose=[&](int i)->Pose&{return take.frames[i].actor[who];};
    auto start=std::max(0,lo-10),end=std::min(int(take.frames.size())-1,hi+10);
    vector<Pose> sample;
    vector<HandShape> shape(end-start+1);
    for(int i=start;i<=end;i++){
        sample.push_back(pose(i));
        if(pose(i).visible)shape[i-start].read(pose(i).finger[side],pose(i).bone[joint]);
    }
    auto quaternion=[](Frame f){return simd_quaternion(simd_matrix(f.x,f.y,f.z)).vector;};
    for(int i=lo+1;i<hi;i++){
        auto& p=pose(i);
        if(!p.visible)continue;
        auto& b=p.bone;
        float ease=bump(lo,lo+fade,hi-fade,hi,i);
        Gesture hand(p,side);
        Q at=quaternion(hand.wrist),sum{};
        V wrist{},elbow{},shoulder{};
        HandShape mean;
        float total=0;
        for(int j=std::max(start,i-10);j<=std::min(end,i+10);j++){
            auto& q=sample[j-start];
            if(!q.visible)continue;
            auto& f=q.bone[joint];
            float g=bell((j-i)/radius);
            Q next=quaternion(f);
            sum+=next*(simd_dot(at,next)<0?-g:g);
            wrist+=f.o*g;
            elbow+=q.bone[joint-1].o*g;
            shoulder+=q.bone[joint-2].o*g;
            total+=g;
            float h=bell((j-i)*.541f);
            mean.add(shape[j-start],h);
        }
        auto q=simd_quaternion(simd_normalize(sum));
        Frame goal={wrist/total,simd_act(q,X),simd_act(q,Y),simd_act(q,Z)};
        float weight=.938f*ease;
        hand.move(shortTurn(hand.wrist,goal,weight),0);
        shape[i-start].ease(mean,weight,hand.finger,hand.wrist);
        auto& top=b[joint-2].o;
        top=mix(top,shoulder/total,.522f*ease);
        hand.elbow.o=mix(hand.elbow.o,elbow/total,weight);
    }
}

inline void settleArms(Take& take){
    carryArm(take,FELIX,0,18,67,5,3.18f);
    carryArm(take,FELIX,0,72,103,6,3.84f);
    carryArm(take,FELIX,0,135,165,5,2.72f);
    carryArm(take,FELIX,0,231,270,6,3.01f);
    carryArm(take,FELIX,1,147,188,7,4.11f);
    carryArm(take,FELIX,1,190,225,8,3.35f);
    carryArm(take,JUNE,0,101,126,6,2.57f);
    carryArm(take,JUNE,1,99,128,6,2.90f);
    carryArm(take,JUNE,1,476,501,6,2.93f);
    carryArm(take,FELIX,1,83,112,6,2.8f);
    carryArm(take,JUNE,0,438,468,8,2.87f);
    for(int side:{0,1}){
        for(Role who:{JUNE,FELIX})carryArm(take,who,side,536,616,12,2.76f);
        carryArm(take,ADA,side,3,107,8,2.62f);
        carryArm(take,ADA,side,114,206,9,2.64f);
    }
    carryArm(take,ADA,1,656,698,8,6.96f);
    carryArm(take,ADA,1,743,778,7,4.67f);
    carryArm(take,ADA,1,1344,1396,8,5.24f);
    carryArm(take,ADA,1,1401,1449,8,4.73f);
    carryArm(take,ADA,1,1697,1747,8,6.07f);
    // Wrist offsets in room space, fitted at 240 Hz against both
    // levers, the door edge and the lock. Frames 67–72 stay on the bar.
    static const V lever[]={
        {0.358f,1.309f,-0.865f},{0.912f,3.958f,-2.308f},{1.443f,7.088f,-3.672f},
        {1.678f,10.222f,-4.291f},{1.497f,13.019f,-3.735f},{1.083f,15.100f,-1.973f},
        {0.877f,16.066f,0.638f},{1.309f,15.578f,3.527f},{2.538f,13.493f,6.039f},
        {4.247f,9.948f,7.641f},{5.741f,5.298f,8.061f},{5.994f,0.153f,7.331f},
        {4.281f,-4.629f,5.727f},{1.422f,-7.864f,3.693f},{-3.349f,-9.183f,2.058f},
        {-7.702f,-6.375f,0.972f},{-6.636f,-1.032f,0.322f},{-2.721f,1.776f,0.037f},
        {4.826f,0.189f,-2.631f},{14.135f,2.050f,-7.673f},{17.062f,5.458f,-23.143f},
        {15.868f,16.187f,-34.688f},{5.321f,31.354f,-35.433f},{-11.136f,41.396f,-28.898f},
        {-25.996f,44.673f,-20.244f},{-37.941f,43.671f,-11.371f},{-45.453f,40.053f,-3.668f},
        {-47.600f,35.299f,1.760f},{-45.279f,30.161f,4.464f},{-40.219f,24.940f,4.492f},
        {-34.229f,19.800f,2.546f},{-28.646f,14.936f,-0.209f},{-24.557f,10.606f,-3.205f},
        {-21.237f,6.774f,-5.261f},{-18.389f,3.470f,-6.510f},{-15.442f,0.957f,-7.129f},
        {-12.286f,-0.686f,-7.697f},{-9.093f,-1.555f,-8.378f},{-6.038f,-1.799f,-8.929f},
        {-3.219f,-1.625f,-8.918f},{-0.724f,-1.267f,-8.080f},{1.174f,-0.940f,-6.349f},
        {2.302f,-0.748f,-3.957f},{2.498f,-0.491f,-2.455f},{1.529f,-0.203f,-1.343f}
    };
    static_assert(sizeof(lever)/sizeof(*lever)==45);
    for(int i=49;i<100;i++){
        if(i>=67&&i<73)continue;
        auto& p=take.frames[i].actor[FELIX];
        V arc=lever[i<67?i-49:i-55];
        arc+=V{.11f,.54f,-.28f}*bell((i-75.15f)/1.42f);
        arc-=X*(.89f*bell((i-79.37f)/1.72f));
        Gesture(p,0).shift(arc,.49f);
        elbowArc(p,0,1.06f);
    }
    // Once the last finger clears the door edge, take a little
    // longer to turn the palm back into its walking orientation.
    Frame arc[21];
    for(int i=0;i<=20;i++)arc[i]=take.frames[79+i].actor[FELIX].bone[WRIST_L];
    for(int i=1;i<20;i++){
        float phase=i-1.81f*bump(0,11,11,20,i);
        int left=int(phase);
        Frame target=shortTurn(arc[left],arc[left+1],phase-left);
        Gesture hand(take.frames[79+i].actor[FELIX],0);
        target.o=hand.wrist.o;
        hand.move(target,0);
    }
    // Let the shoulder and forearm absorb the load on release,
    // without loosening the hand on the lever.
    for(auto joint:{UPPER_L,UPPER_R,ELBOW_L,ELBOW_R}){
        auto mark=[&](int i)->V&{return take.frames[i].actor[FELIX].bone[joint].o;};
        V path[46];
        for(int i=51;i<=96;i++)path[i-51]=mark(i);
        for(int i=62;i<=85;i++){
            V at{};
            float sum=0;
            for(int j=-7;j<=7;j++){
                float g=bell(j/2.73f);
                sum+=g;
                at+=g*path[i+j-51];
            }
            mark(i)=mix(mark(i),at/sum,.836f*bump(61,68,79,86,i));
        }
    }
}


// Carry the trailing hand around the advancing knee. Measure the
// knuckles as well as the fingertips, and let the wrist turn out
// before it passes the widest part of the coat.
inline void passageArms(Take& take){
    constexpr int end=674; // the last arm arc into the bay window
    for(Role who:{FELIX,JUNE,ADA})for(int side:{0,1}){
        const bool man=who==FELIX,kid=who==ADA;
        float scale=man?1.06f:kid?.68f:1;
        const float sign=side?-1:1;
        auto pose=[&](int i)->Pose&{return take.frames[i].actor[who];};
        struct Key {
            float weight=0,drift=0;
            Frame wrist;
        };
        vector<Key> keys(end);
        for(int i=0;i<end;i++){
            auto& p=pose(i);
            if(!p.visible)continue;
            auto h=p.bone[HIPS];
            if(!side&&!kid&&!man)afterWave(p,i);
            if(!man&&!kid&&i>=452&&i<=478){
                // Unload each hand in turn as she stands up.
                float lift=side?37.f*bump(454,461,462,470,i):9.7f*bump(457,465,470,475,i);
                Gesture(p,side).shift(Y*lift,.454f);
                elbowArc(p,side,1);
            }
            if(kid&&i>=112&&i<=211&&!side){
                for(int s=0;s<2;s++){
                    int j=s?THIGH_R:THIGH_L;
                    V leg=unit(p.bone[j+1].o-p.bone[j].o);
                    float raise=ss(.24f,.85f,dot(h.z,leg))*bump(112,126,195,211,i);
                    p.tail[1-s]+=V{s?-5.f:5.f,131,81}*raise;
                }
            }
            float step=kid?ss(232,213,i):man?ss(667,630,i):bump(471,493,635,667,i);
            if(!step)continue;
            p.stride=step;
            if(man&&!side)step*=1-bump(50,61,82,90,i)-bump(148,155,239,252,i);
            if(man&&side)step*=(1-bump(157,166,211,219,i))*ss(639,621,i);
            if(!kid&&!man&&!side)step*=ss(638,620,i);
            if(!step)continue;
            Gesture g(p,side);
            Frame w=g.wrist;
            V e=h.local(w.o)/scale;
            float low=ss(210,93,e.y)*ss(296,173,fabsf(e.z));
            float weight=step*low;
            if(!weight)continue;
            float turn=weight*(kid?ss(82,21,e.y):1)*sign*ss(287,177,sign*e.x);
            auto rotate=[&](V a){return rot(rot(a,h.y,.241f*turn),h.z,.148f*turn);};
            int j=side?THIGH_R:THIGH_L;
            V hip=h.local(p.bone[j].o)/scale,v=h.local(p.bone[j+1].o)/scale-hip;
            float goal=sign*e.x;
            auto check=[&](V point,float r){
                V a=h.local(w.o+rotate(point-w.o))/scale;
                float u=sat(dot(a-hip,v)/dot(v,v));
                V mid=hip+v*u;
                float rad=79-24*ss(0,1,u)+r+11;
                float edge=sign*mid.x+root(sq(rad)-sq(a.z-mid.z)-sq(a.y-mid.y));
                float width=man?204:kid?199:214;
                float depth=man?147:167;
                float hem=man?82:kid?143:165;
                float cloth=(width+r)*root(1-sq(a.z/(depth+r)))*ss(-hem-r-23,-hem+r,a.y);
                goal=fmaxf(goal,fmaxf(cloth,edge)+sign*(e.x-a.x));
            };
            check(w.o,25);
            check(mix(w.o,g.finger[1][0].xyz,.56f),28);
            for(auto& digit:g.finger)for(auto& q:digit)check(q.xyz,q.w/scale+2);
            keys[i]={weight,goal-sign*e.x,{w.o,rotate(w.x),rotate(w.y),rotate(w.z)}};
        }
        for(int i=0;i<end;i++){
            auto& key=keys[i];
            if(!key.weight)continue;
            float lead=0;
            for(int j=std::max(0,i-8);j<=std::min(end-1,i+8);j++)
                lead=fmaxf(lead,keys[j].drift*keys[j].weight*ss(9,1,abs(i-j)));
            auto& p=pose(i);
            Gesture g(p,side);
            auto h=p.bone[HIPS];
            V out=h.x*sign;
            V w=g.wrist.o+out*(scale*fmaxf(lead,key.drift)*key.weight);
            V root=p.bone[side?UPPER_R:UPPER_L].o;
            V ray=w-root;
            float d=len(ray)-scale*369.6f;
            key.wrist.o=w-unit(ray)*(.5f*(d+sqrtf(d*d+49.f))*key.weight);
            g.move(key.wrist,.55f);
            V& elbow=g.elbow.o;
            float widen=fmaxf(0,196*scale-dot(elbow-h.o,out));
            elbow+=out*(widen*key.weight);
            elbowArc(p,side,scale);
        }
    }
    settleArms(take);
    atDesk(take);
    // As his right hand takes the sill, the walking arc gives way to a
    // long lean. Keep the weight of the free arm just outside the shirt.
    // Rotate at the shoulder so the elbow and wrist stay the same length.
    for(int i=631;i<int(take.frames.size());i++){
        auto& felix=take.frames[i].actor[FELIX];
        if(felix.visible)tableActing::trailHem(felix,0,1.55f*ss(631,666,i),false);
    }
    // Lead the handle release from the elbow and round the two
    // recoveries of June's free hands once the crossing is settled.
    for(int i=51;i<102&&i<int(take.frames.size());i++){
        auto& f=take.frames[i].actor[FELIX];
        if(f.visible)tableActing::swing(f,0,58*bump(51,72,81,102,i));
    }
    wrist::easeHand(take,JUNE,0,540,620);
    wrist::easeHand(take,JUNE,1,140,200);
}
} // namespace jf::curtain
