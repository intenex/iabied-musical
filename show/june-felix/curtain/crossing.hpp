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
    atDesk(take);
}
} // namespace jf::curtain
