#pragma once
// Standing up and sitting down. The recorded guide springs off a chair in half a second with an upright
// back. A person tips forward until the weight is over the feet, then rises, and takes a little longer.
// Every sit and stand is found by the travel of the hips; nothing here needs a list.
//
//   SLOWER  frames added to each rise or descent, taken from the quiet moment beside it
//   BOW     how much further the back tips forward, most just after the hips leave the chair
//   check: out/figure/smooth FILM, out/figure/furniture FILM (head and hands over the table)
#include "intent.hpp"

namespace jf::chairs {
constexpr float SLOWER=8,BOW=17*deg,NECK_BACK=.6f;
struct Move {int from,to;bool stand;};

inline vector<Move> moves(const Take& take,Role who){
    vector<Move> out;const int n=int(take.frames.size());
    auto h=[&](int i){auto& p=take.frames[i].actor[who];return p.visible?p.bone[HIPS].o.y:NAN;};
    for(int i=1;i<n;i++)if(fabsf(h(i)-h(i-1))>4){
        const int a=i-1;
        while(i<n&&fabsf(h(i)-h(i-1))>1.2f)i++;
        const float travel=h(i-1)-h(a);
        if(fabsf(travel)>150)out.push_back({a,i-1,travel>0});
    }
    return out;
}
// The body between two frames. The face, the voice and the look stay on their own clock.
inline Pose between(const Pose& a,const Pose& b,float u,const Pose& now){
    Pose p=now;
    for(int j=0;j<JOINTS;j++)p.bone[j]=shortTurn(a.bone[j],b.bone[j],u);
    for(int h=0;h<2;h++){
        for(int k=0;k<5;k++)for(int i=0;i<4;i++)p.finger[h][k][i]=mix(a.finger[h][k][i],b.finger[h][k][i],u);
        p.anchor[h]=mix(a.anchor[h],b.anchor[h],u);
        p.step[h]=a.step[h]<0||b.step[h]<0?(u<.5f?a:b).step[h]:mix(a.step[h],b.step[h],u);
    }
    p.stride=mix(a.stride,b.stride,u);
    return p;
}
inline void upAndDown(Take& take){
    const int n=int(take.frames.size());
    for(Role who:{JUNE,FELIX}){
        const auto list=moves(take,who);
        if(list.empty())continue;
        // How many frames away each moment takes its body from.
        vector<float> away(n),offset(n),bow(n);
        for(size_t k=0;k<list.size();k++){
            const auto m=list[k];
            const int first=k?list[k-1].to+4:0,last=k+1<list.size()?list[k+1].from-4:n-1;
            if(m.stand){
                const int quiet=std::max(first,m.from-26);
                const float s=fminf(SLOWER,.45f*(m.from-quiet)),start=m.from-s;
                for(int i=quiet;i<=m.to;i++)away[i]+=i<start?s*(i-quiet)/fmaxf(1,start-quiet):s*(m.to-i)/(m.to-start);
                for(int i=0;i<n;i++)bow[i]+=ss(start-15,start+2,i)*(1-ss(start+4,m.to+5,i));
            }else{
                const int quiet=std::min(last,m.to+26);
                const float s=fminf(SLOWER,.45f*(quiet-m.to)),end=m.to+s;
                for(int i=m.from;i<=quiet;i++)away[i]-=i<end?s*(i-m.from)/(end-m.from):s*(quiet-i)/fmaxf(1,quiet-end);
                for(int i=0;i<n;i++)bow[i]+=ss(m.from-3,end-7,i)*(1-ss(end-4,end+17,i));
            }
        }
        for(int i=0;i<n;i++){
            float w=0;
            for(int k=-7;k<=7;k++){float f=bell(k/2.6f);w+=f;offset[i]+=f*away[std::clamp(i+k,0,n-1)];}
            offset[i]/=w;
        }
        take.chairClock[who]=offset;
        const auto old=take.frames;
        vector<intent::Rest> held(n);
        for(int i=0;i<n;i++)if(old[i].actor[who].visible)held[i]=intent::rest(old[i],who);
        for(int i=0;i<n;i++){
            auto& a=take.frames[i];
            if(!old[i].actor[who].visible)continue;
            const float at=std::clamp(i+offset[i],0.f,float(n-1));
            const int lo=int(at),hi=std::min(n-1,lo+1);const float u=at-lo;
            if(fabsf(offset[i])>.01f&&old[lo].actor[who].visible&&old[hi].actor[who].visible){
                a.actor[who]=between(old[lo].actor[who],old[hi].actor[who],u,old[i].actor[who]);
                a.chair[who]=mix(old[lo].chair[who],old[hi].chair[who],u);
                // what is in their hands comes along
                for(int k=0;k<COUNT;k++){
                    if(!old[lo].prop[k].visible||!old[hi].prop[k].visible||!old[i].prop[k].visible)continue;
                    const V o=old[i].prop[k].model.o;float near=1e9f;
                    for(int h=0;h<2;h++)near=fminf(near,len(o-old[i].actor[who].bone[h?WRIST_R:WRIST_L].o));
                    if(near<230&&len(old[std::min(n-1,i+4)].prop[k].model.o-old[std::max(0,i-4)].prop[k].model.o)>6)
                        a.prop[k].model=shortTurn(old[lo].prop[k].model,old[hi].prop[k].model,u);
                }
            }
            if(bow[i]<.002f)continue;
            Pose& p=a.actor[who];const Pose was=p;
            const V hip=p.bone[HIPS].o,over=unit(V{p.bone[CHEST].z.x,0,p.bone[CHEST].z.z},Z),right=unit(cross(Y,over));
            const float angle=BOW*fminf(1,bow[i]);
            auto bend=[&](int from,V o,float share){
                for(int b=from;b<=UPPER_R;b++)if(b!=ELBOW_L&&b!=WRIST_L)intent::spin(p.bone[b],o,right,share*angle);
            };
            bend(SPINE,hip,.7f);
            bend(CHEST,p.bone[SPINE].o,.3f);
            // With the head turned to someone, a bow of the trunk would tip it sideways: the neck takes all of that back.
            const V face=p.bone[HEAD].z,ahead=unit(V{face.x,0,face.z},over);
            const V back=right*NECK_BACK+ahead*((1-NECK_BACK)*dot(right,ahead));
            intent::spin(p.bone[HEAD],p.bone[NECK].o,unit(back,right),-len(back)*angle);
            for(int h=0;h<2;h++){
                float hold=0,face=0,w=0;
                for(int k=-10;k<=10;k++){
                    const int j=std::clamp(int(at)+k,0,n-1);if(!old[j].actor[who].visible)continue;
                    const float f=bell(k/5.f);w+=f;hold+=f*held[j].hold[h];face+=f*held[j].face[h];
                }
                const int U=h?UPPER_R:UPPER_L;
                intent::arm(p,was,h,(.8f*(1-hold/w))*(p.bone[U].o-was.bone[U].o),face/w);
            }
        }
    }
}
}
