#pragma once
#include "footwear.hpp"
#include <optional>

namespace jf {
// Floor marks in the kitchen set. The guide feet are well placed for
// a freestanding chair, but the corner post and apron run through the
// outside knee when Felix pulls up to the table. Thread both pairs of
// feet between the posts, with room for the other person's shoes.
struct ChairSteps {
    vector<std::optional<Frame>> mark;

    ChairSteps(const Take& take,const vector<Action>& raw,const vector<Frame>& pins,Role who,int side){
        int n=int(raw.size());
        mark.resize(n);
        bool june=who==JUNE;
        float h=ankleHeight(who);
        auto shoe=[&](float x,float z,float yaw){return Frame{{x,h,z}}.turn(Y,yaw*deg);};
        Frame rest=june?(side?shoe(-246,193,74):shoe(-193,11,83)):
                        (side?shoe(81,-110,-94):shoe(172,199,-76));
        bool window=june&&take.id.rfind("18",0)==0;
        if(window)rest=side?shoe(-216,12,91):shoe(-229,-132,98);
        for(int i=0;i<n;i++){
            const auto& p=raw[i].actor[who];
            V hip=p.bone[HIPS].o;
            if(p.visible&&hip.y<528&&fabsf(hip.x)<840)mark[i]=rest;
        }
        auto arc=[](Frame a,Frame b,float t,float rise,V bow=V{},float pace=0.f){
            float u=smooth(t)+pace*sq(t*(1-t))*(1-2*t);
            V point=mix(a.o,b.o,u)+(bow+Y*rise)*sq(sinf(pi*t));
            return Frame::look(point,mix(a.z,b.z,u));
        };
        // Two little pulls, one foot following the other. The second
        // knee has less headroom. Let the shoe travel earlier in its
        // swing, and still come to rest at each mark. Play the same
        // steps in reverse when pushing away. Two shots open mid-step.
        // The frames below are the recording's. chairs.hpp slows the sit or the stand beside a pull,
        // and the shoes keep time with the hips.
        auto recorded=[&](int i)->float{
            const auto& away=take.chairClock[june?0:1];
            return away.empty()?float(i):i+away[i];
        };
        auto played=[&](int frame){
            int i=std::clamp(frame,0,n-1);
            while(i>0&&recorded(i)>frame)i--;
            while(i<n-1&&recorded(i)<frame)i++;
            return i;
        };
        auto pull=[&](int outside,int inside){
            if(outside>=n)return;
            bool far=abs(outside-inside)>30;
            Frame start=pins[played(outside)];
            // First lift, first plant, second lift and final plant in
            // frames on the 34-frame long or 25-frame short chair pull.
            // Reach for a different patch of rug on the way in. Stay
            // on it while the other foot takes the next step.
            struct Marks {float first,plant,second,last,x,z;};
            constexpr Marks steps[2][2][2]={
                {{{0,8,14,21,-420,-37},{7.5f,15,19,25,-347,143}},
                 {{0,13,21,28,-499,-68},{11.5f,21,26,34,-410,112}}},
                {{{0,8,13,19,393,150},{7,14,15,22,208,-54}},
                 {{0,13,20,27,496,119},{12,21,22,31,241,-85}}}
            };
            auto cue=steps[!june][far][side];
            Frame mid=Frame::look({cue.x,h,cue.z},start.z+rest.z);
            float lift=!june&&side?7:9;
            int a=played(std::min(outside,inside)),b=played(std::max(outside,inside));
            for(int i=a;i<=b;i++){
                float t=ramp(outside,inside,recorded(i))*(far?34:25);
                mark[i]=t<=cue.plant?arc(start,mid,ramp(cue.first,cue.plant,t),lift,{},1.31f)
                                    :arc(mid,rest,ramp(cue.second,cue.last,t),lift,{},1.31f);
            }
        };
        if(june){
            if(take.id=="01")pull(1170,1204);
            if(take.id=="10"){pull(1253,1228);pull(1430,1454);}
            if(take.id=="13"){pull(11,-18);pull(240,264);}
            if(take.id=="14")pull(525,558);
            if(take.id=="16")pull(266,291);
        }else{
            if(take.id=="04"||take.id=="09")pull(99,133);
            if(take.id=="10")pull(1460,1484);
            if(take.id=="13"){pull(29,3);pull(1584,1608);}
            if(take.id=="15"){pull(11,-18);pull(399,423);}
        }
        if(!june&&take.id=="14"){
            // Finish opening toward June before drawing the heel back.
            Frame from=side?shoe(117,-136,-108):shoe(98,84,-83);
            for(int i=0;i<std::min(n,436);i++)
                mark[i]=side?arc(from,rest,ramp(423,435,i),7)
                            :arc(from,rest,ramp(402,423,i),7,-14*X);
        }
        if(june&&take.id=="19"&&n>1811){
            // She hears Ada. Withdraw the right foot first, turn the
            // toe into the gap, then take the long way round the front
            // leg of the chair. The other shoe follows through the gap.
            Frame end=raw[1811].actor[JUNE].bone[side?FOOT_R:FOOT_L];
            end.o.y=h;
            end.o.z+=side?48:46;
            Frame around=side?shoe(-648,134,6):shoe(-553,47,37);
            float first=side?1766:1771,plant=side?1776:1781;
            float second=side?1780:1791,last=side?1793:1808;
            V bow=side?V{16,0,120}:V{-3,0,123};
            for(int i=1752;i<n;i++){
                mark[i]=i<=plant?arc(rest,around,ramp(first,plant,i),9,side?Z*6:V{})
                                :arc(around,end,ramp(second,last,i),23,bow);
            }
        }
    }
};

// The knee still has one degree of freedom once both segment lengths
// and the ankle are fixed. Choose a place on that circle that lets the
// thigh pass under the apron. Release the constraint as the chair moves
// away. The turn at the knock opens the knees over two planted feet.
inline V seatedBend(const Take& take,int i,Role who,int side,V hip,V line,V mid,float radius,V bend){
    bool june=who==JUNE;
    float t=take.at(i).time;
    float weight=ss(1060,826,fabsf(hip.x))*ss(639,530,hip.y);
    if(take.id=="19"&&june)weight*=ss(59.5f,58.9f,t);
    if(weight==0)return bend;
    float z=hip.z+(june?(side?54:41):(side?-18:50));
    if(!june&&take.id=="09b")z+=(side?44:37)*bump(2.423f,3.438f,3.838f,4.811f,t);
    if(!june&&take.id=="14")z-=(side?82:101)*ss(14.25f,13.22f,t);
    if(june&&take.id.rfind("18",0)==0)z-=128;
    V axis=Z-line*line.z;
    V along=unit(axis);
    V front=unit(cross(along,line))*(june?1.f:-1.f);
    float roll=std::clamp((z-mid.z)/std::max(1.f,radius*len(axis)),-.92f,.92f);
    return unit(mix(bend,front*root(1-sq(roll))+along*roll,weight));
}
} // namespace jf
